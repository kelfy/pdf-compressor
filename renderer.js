
/**
 * Renderer Process
 * 
 * This script handles all UI interactions and PDF manipulations:
 * - PDF Rendering via PDF.js (Main Viewer & Thumbnails)
 * - Page Preview Column (Click-to-jump navigation)
 * - Seamless Smooth Zooming (CSS Scaling + Stable In-Place Re-rendering)
 * - Text Annotations (Resizable, Movable, Editable, Removable, Colored, Duplicatable)
 * - Symbol Annotations (Tick/Cross, Resizable, Movable, Removable, Colored, Duplicatable)
 * - Signature Management & Persistence (Transparency Processing, Resizing, Duplicatable)
 * - PDF Flattening & Saving via pdf-lib
 */

const { ipcRenderer, webUtils } = require('electron');
const path = require('path');
const fs = require('fs');

// PDF.js & pdf-lib setup
const pdfjsLib = window['pdfjs-dist/build/pdf'];
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
const { PDFDocument, rgb, StandardFonts } = PDFLib;

// UI Elements
const landingState = document.getElementById('landing-state');
const viewerState = document.getElementById('viewer-state');
const pdfContainer = document.getElementById('pdf-container');
const thumbnailList = document.getElementById('thumbnail-list');
const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
const openFileBtn = document.getElementById('open-file-btn');
const statusMsg = document.getElementById('status-message-overlay');
const viewerMain = document.querySelector('.viewer-main');

// Sidebar / Tools
const textTool = document.getElementById('text-tool');
const tickTool = document.getElementById('tick-tool');
const crossTool = document.getElementById('cross-tool');
const signTool = document.getElementById('sign-tool');
const sigDropdown = document.getElementById('signature-dropdown');
const sigList = document.getElementById('signature-list');
const addSigBtn = document.getElementById('add-signature-btn');
const sigUploadInput = document.getElementById('signature-upload-input');
const colorSwatches = document.querySelectorAll('.color-swatch');

// State
let selectedFile = null;
let pdfDoc = null;
let currentScale = 1.2;
let visualScale = 1.0; // Current CSS zoom multiplier
let zoomDebounceTimer = null;
let isRendering = false;
let currentMode = 'NONE'; // 'NONE', 'TEXT', 'SIGN', 'TICK', 'CROSS'
let signatures = []; // Array of { p: path, id: string }
let selectedSignature = null;
let selectedColor = '#000000';
let ghostIcon = null;
let annotations = []; // Array of { type: 'text'|'sign'|'symbol', page: num, x: %, y: %, width: px, height: px, fontSize: px, value: text|imgPath|'✓'|'✕', color: HEX, id: string }

// Dragging / Resizing state
let dragTarget = null;
let resizeTarget = null;
let dragStartX = 0;
let dragStartY = 0;
let dragStartLeft = 0;
let dragStartTop = 0;
let dragStartWidth = 0;
let dragStartHeight = 0;
let dragStartFontSize = 0;

// --- Initialization ---

async function init() {
    const sigDir = await ipcRenderer.invoke('get-user-data-path');
    loadSignatures(sigDir);

    document.addEventListener('click', (e) => {
        if (!signTool.contains(e.target) && !sigDropdown.contains(e.target)) {
            sigDropdown.classList.remove('show');
        }
    });

    // Color swatches
    colorSwatches.forEach(swatch => {
        swatch.addEventListener('click', () => {
            colorSwatches.forEach(s => s.classList.remove('active'));
            swatch.classList.add('active');
            selectedColor = swatch.dataset.color;
            if (ghostIcon && !ghostIcon.src) {
                ghostIcon.style.color = selectedColor;
            }
        });
    });

    document.addEventListener('mousemove', handleGlobalMouseMove);
    document.addEventListener('mouseup', handleGlobalMouseUp);
}

init();

// --- Signature Management ---

function loadSignatures(sigDir) {
    if (fs.existsSync(sigDir)) {
        const files = fs.readdirSync(sigDir);
        signatures = files
            .filter(f => /\.(jpg|jpeg|png)$/i.test(f))
            .map(f => ({ p: path.join(sigDir, f), id: f }));
        renderSignatureList();
    }
}

function renderSignatureList() {
    sigList.innerHTML = '';
    signatures.forEach(sig => {
        const item = document.createElement('div');
        item.className = 'signature-item';
        item.innerHTML = `
            <img src="file://${sig.p}" draggable="false">
            <button class="remove-sig" data-id="${sig.id}">✕</button>
        `;
        item.addEventListener('click', (e) => {
            if (e.target.classList.contains('remove-sig')) {
                removeSignature(sig.id);
            } else {
                pickSignature(sig.p);
            }
        });
        sigList.appendChild(item);
    });
}

async function removeSignature(id) {
    const sigDir = await ipcRenderer.invoke('get-user-data-path');
    const fullPath = path.join(sigDir, id);
    if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
    signatures = signatures.filter(s => s.id !== id);
    renderSignatureList();
}

function pickSignature(path) {
    selectedSignature = path;
    setMode('SIGN');
    createGhostIcon(`file://${path}`, true);
}

function makeWhiteTransparent(img) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = img.width;
    canvas.height = img.height;
    ctx.drawImage(img, 0, 0);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;
    const threshold = 240;
    for (let i = 0; i < data.length; i += 4) {
        if (data[i] > threshold && data[i + 1] > threshold && data[i + 2] > threshold) data[i + 3] = 0;
    }
    ctx.putImageData(imageData, 0, 0);
    return canvas.toDataURL('image/png');
}

// --- Tool Handlers ---

function setMode(mode) {
    currentMode = mode;
    [textTool, tickTool, crossTool, signTool].forEach(btn => btn.classList.remove('active'));
    document.body.classList.remove('t-mode-active');
    removeGhost();
    if (mode === 'TEXT') {
        textTool.classList.add('active');
        document.body.classList.add('t-mode-active');
    } else if (mode === 'TICK') {
        tickTool.classList.add('active');
        createGhostIcon('✓');
    } else if (mode === 'CROSS') {
        crossTool.classList.add('active');
        createGhostIcon('✕');
    } else if (mode === 'SIGN') signTool.classList.add('active');
}

function createGhostIcon(content, isImage = false) {
    if (ghostIcon) ghostIcon.remove();
    if (isImage) {
        ghostIcon = document.createElement('img');
        ghostIcon.src = content;
        ghostIcon.style.maxWidth = '100px';
    } else {
        ghostIcon = document.createElement('div');
        ghostIcon.innerText = content;
        ghostIcon.style.fontSize = '32px';
        ghostIcon.style.color = selectedColor;
    }
    ghostIcon.className = 'sign-cursor-ghost';
    document.body.appendChild(ghostIcon);
}

function moveGhost(e) {
    if (ghostIcon) {
        ghostIcon.style.left = (e.clientX - 20) + 'px';
        ghostIcon.style.top = (e.clientY - 20) + 'px';
    }
}

function removeGhost() {
    if (ghostIcon) ghostIcon.remove();
    ghostIcon = null;
}

textTool.addEventListener('click', () => setMode(currentMode === 'TEXT' ? 'NONE' : 'TEXT'));
tickTool.addEventListener('click', () => setMode(currentMode === 'TICK' ? 'NONE' : 'TICK'));
crossTool.addEventListener('click', () => setMode(currentMode === 'CROSS' ? 'NONE' : 'CROSS'));
signTool.addEventListener('click', () => sigDropdown.classList.toggle('show'));

addSigBtn.addEventListener('click', () => {
    if (signatures.length >= 6) {
        showStatus('Limit reached: Max 6 signatures.', true);
        return;
    }
    sigUploadInput.click();
});

sigUploadInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (file) {
        const filePath = webUtils.getPathForFile(file);
        const img = new Image();
        img.onload = async () => {
            const transparentDataUrl = makeWhiteTransparent(img);
            const base64Data = transparentDataUrl.replace(/^data:image\/png;base64,/, "");
            const fileName = `${Date.now()}_sig.png`;
            const sigDir = await ipcRenderer.invoke('get-user-data-path');
            const dest = path.join(sigDir, fileName);
            fs.writeFileSync(dest, base64Data, 'base64');
            signatures.push({ p: dest, id: fileName });
            renderSignatureList();
            pickSignature(dest);
        };
        img.src = `file://${filePath}`;
    }
});

// --- PDF Rendering ---

async function renderPDF(filePath) {
    if (isRendering) return;
    isRendering = true;
    selectedFile = filePath;
    annotations = [];
    try {
        pdfDoc = await pdfjsLib.getDocument(`file://${filePath}`).promise;
        landingState.style.display = 'none';
        viewerState.style.display = 'flex';
        pdfContainer.innerHTML = '';
        thumbnailList.innerHTML = '';

        await renderAllPages();
        await renderThumbnails();

        ipcRenderer.send('report-active-file', filePath);
    } catch (err) {
        console.error(err);
        showStatus(`Error loading PDF: ${err.message}`, true);
    } finally {
        isRendering = false;
    }
}

async function renderAllPages() {
    for (let i = 1; i <= pdfDoc.numPages; i++) {
        const existingPage = document.getElementById(`page-${i}`);
        if (existingPage) {
            await updatePage(i, existingPage);
        } else {
            await renderPage(i);
        }
    }
}

async function renderPage(pageNum) {
    const page = await pdfDoc.getPage(pageNum);
    const viewport = page.getViewport({ scale: currentScale });
    const pageContainer = document.createElement('div');
    pageContainer.className = 'pdf-page-container';
    pageContainer.id = `page-${pageNum}`;
    pageContainer.dataset.page = pageNum;
    pageContainer.style.width = viewport.width + 'px';
    pageContainer.style.height = viewport.height + 'px';
    const canvas = document.createElement('canvas');
    canvas.height = viewport.height;
    canvas.width = viewport.width;
    pageContainer.appendChild(canvas);
    pdfContainer.appendChild(pageContainer);
    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
    pageContainer.addEventListener('click', (e) => {
        if (e.target !== pageContainer && e.target !== canvas) return;
        handlePageClick(e, pageNum, pageContainer);
    });
}

async function updatePage(pageNum, container) {
    const page = await pdfDoc.getPage(pageNum);
    const viewport = page.getViewport({ scale: currentScale });
    container.style.width = viewport.width + 'px';
    container.style.height = viewport.height + 'px';
    let canvas = container.querySelector('canvas');
    canvas.height = viewport.height;
    canvas.width = viewport.width;
    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
}

// --- Thumbnail Rendering ---

async function renderThumbnails() {
    for (let i = 1; i <= pdfDoc.numPages; i++) {
        const page = await pdfDoc.getPage(i);
        const viewport = page.getViewport({ scale: 0.2 }); // Small scale for thumbnails

        const item = document.createElement('div');
        item.className = 'thumbnail-item';
        item.dataset.page = i;
        if (i === 1) item.classList.add('active');

        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        item.appendChild(canvas);

        const label = document.createElement('div');
        label.className = 'page-number';
        label.innerText = i;
        item.appendChild(label);

        thumbnailList.appendChild(item);

        // Render thumbnail
        await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;

        // Navigation click
        item.addEventListener('click', () => {
            const mainPage = document.getElementById(`page-${i}`);
            if (mainPage) {
                mainPage.scrollIntoView({ behavior: 'smooth' });
                updateActiveThumbnail(i);
            }
        });
    }
}

function updateActiveThumbnail(pageNum) {
    const items = document.querySelectorAll('.thumbnail-item');
    items.forEach(item => {
        item.classList.toggle('active', parseInt(item.dataset.page) === pageNum);
    });
}

// --- Sync Selection on Scroll ---
viewerMain.addEventListener('scroll', () => {
    const pages = document.querySelectorAll('.pdf-page-container');
    let activePage = 1;
    const threshold = viewerMain.clientHeight / 3;

    pages.forEach(page => {
        const rect = page.getBoundingClientRect();
        if (rect.top < threshold && rect.bottom > threshold) {
            activePage = parseInt(page.dataset.page);
        }
    });

    updateActiveThumbnail(activePage);
}, { passive: true });

function handlePageClick(e, pageNum, container) {
    const rect = container.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    if (currentMode === 'TEXT') addTextAnnotation(container, pageNum, x, y);
    else if (currentMode === 'TICK') addSymbolAnnotation(container, pageNum, x, y, '✓');
    else if (currentMode === 'CROSS') addSymbolAnnotation(container, pageNum, x, y, '✕');
    else if (currentMode === 'SIGN' && selectedSignature) addSignAnnotation(container, pageNum, x, y, selectedSignature);
}

// --- Annotation Placement ---

function addTextAnnotation(container, page, x, y, value = '', fontSize = 16, color = selectedColor) {
    const id = Date.now().toString();
    const ann = { type: 'text', page, x, y, value, fontSize, color, id };
    ann.el = createAnnotationEl(ann, container);
    annotations.push(ann);
    if (!value) ann.el.querySelector('.text-content').focus();
}

function addSymbolAnnotation(container, page, x, y, symbol, color = selectedColor, width = 40, height = 40) {
    const id = Date.now().toString();
    const ann = { type: 'symbol', page, x: x - 2, y: y - 2, value: symbol, width, height, color, id };
    ann.el = createAnnotationEl(ann, container);
    annotations.push(ann);
    setMode('NONE');
}

function addSignAnnotation(container, page, x, y, imgPath, width = 150, height = 75) {
    const id = Date.now().toString();
    const ann = { type: 'sign', page, x: x - 5, y: y - 5, value: imgPath, width, height, id };
    ann.el = createAnnotationEl(ann, container);
    annotations.push(ann);
    setMode('NONE');
}

function createAnnotationEl(ann, container) {
    const el = document.createElement('div');
    el.style.left = ann.x + '%';
    el.style.top = ann.y + '%';

    if (ann.type === 'text') {
        el.className = 'annotation-text';
        el.style.fontSize = ann.fontSize + 'px';
        el.style.color = ann.color;
        const content = document.createElement('div');
        content.className = 'text-content';
        content.contentEditable = true;
        content.innerText = ann.value;
        content.style.color = ann.color;
        content.addEventListener('input', () => { ann.value = content.innerText; });
        content.addEventListener('blur', () => { if (!content.innerText.trim()) removeAnnotation(ann); });
        el.appendChild(content);
    } else if (ann.type === 'symbol') {
        el.className = 'annotation-symbol';
        el.style.width = ann.width + 'px';
        el.style.height = ann.height + 'px';
        const content = document.createElement('div');
        content.className = 'symbol-content';
        content.innerText = ann.value;
        content.style.fontSize = Math.min(ann.width, ann.height) + 'px';
        content.style.color = ann.color;
        el.appendChild(content);
    } else {
        el.className = 'annotation-signature';
        el.style.width = ann.width + 'px';
        el.style.height = ann.height + 'px';
        el.innerHTML = `<img src="file://${ann.value}" draggable="false">`;
    }

    // Resize handle
    const resizer = document.createElement('div');
    resizer.className = 'annotation-resize';
    resizer.addEventListener('mousedown', (e) => { e.stopPropagation(); startResizing(e, ann); });
    el.appendChild(resizer);

    // Duplicate button
    const dupBtn = document.createElement('button');
    dupBtn.className = 'annotation-duplicate';
    dupBtn.innerHTML = '❐';
    dupBtn.title = 'Duplicate';
    dupBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        duplicateAnnotation(ann);
    });
    el.appendChild(dupBtn);

    // Delete button
    const delBtn = document.createElement('button');
    delBtn.className = 'annotation-delete';
    delBtn.innerText = '✕';
    delBtn.addEventListener('click', (e) => { e.stopPropagation(); removeAnnotation(ann); });
    el.appendChild(delBtn);

    el.addEventListener('mousedown', (e) => {
        if (e.target === delBtn || e.target === resizer || e.target === dupBtn || (ann.type === 'text' && e.target.classList.contains('text-content'))) return;
        startDragging(e, ann);
    });

    container.appendChild(el);
    return el;
}

function removeAnnotation(ann) {
    if (ann.el) ann.el.remove();
    annotations = annotations.filter(a => a.id !== ann.id);
}

function duplicateAnnotation(ann) {
    const container = ann.el.parentElement;
    const offset = 2; // offset in percentage
    if (ann.type === 'text') {
        addTextAnnotation(container, ann.page, ann.x + offset, ann.y + offset, ann.value, ann.fontSize, ann.color);
    } else if (ann.type === 'symbol') {
        addSymbolAnnotation(container, ann.page, ann.x + offset, ann.y + offset, ann.value, ann.color, ann.width, ann.height);
    } else {
        addSignAnnotation(container, ann.page, ann.x + offset, ann.y + offset, ann.value, ann.width, ann.height);
    }
}

// --- Drag & Resize Logic ---

function startDragging(e, ann) {
    dragTarget = ann;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    const rect = ann.el.getBoundingClientRect();
    const containerRect = ann.el.parentElement.getBoundingClientRect();
    dragStartLeft = ((rect.left - containerRect.left) / containerRect.width) * 100;
    dragStartTop = ((rect.top - containerRect.top) / containerRect.height) * 100;
    e.preventDefault();
}

function startResizing(e, ann) {
    resizeTarget = ann;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    if (ann.type === 'text') {
        dragStartFontSize = ann.fontSize;
    } else {
        dragStartWidth = ann.width;
        dragStartHeight = ann.height;
    }
    e.preventDefault();
}

function handleGlobalMouseMove(e) {
    moveGhost(e);
    if (dragTarget) {
        const container = dragTarget.el.parentElement;
        const containerRect = container.getBoundingClientRect();
        const dx = ((e.clientX - dragStartX) / containerRect.width) * 100;
        const dy = ((e.clientY - dragStartY) / containerRect.height) * 100;
        dragTarget.x = Math.max(0, Math.min(95, dragStartLeft + dx));
        dragTarget.y = Math.max(0, Math.min(98, dragStartTop + dy));
        dragTarget.el.style.left = dragTarget.x + '%';
        dragTarget.el.style.top = dragTarget.y + '%';
    } else if (resizeTarget) {
        const dx = e.clientX - dragStartX;
        if (resizeTarget.type === 'text') {
            const newFontSize = Math.max(8, dragStartFontSize + (dx / 5));
            resizeTarget.fontSize = newFontSize;
            resizeTarget.el.style.fontSize = newFontSize + 'px';
        } else if (resizeTarget.type === 'symbol') {
            const newSize = Math.max(20, dragStartWidth + dx);
            resizeTarget.width = newSize;
            resizeTarget.height = newSize;
            resizeTarget.el.style.width = newSize + 'px';
            resizeTarget.el.style.height = newSize + 'px';
            resizeTarget.el.querySelector('.symbol-content').style.fontSize = newSize + 'px';
        } else {
            const aspectRatio = dragStartWidth / dragStartHeight;
            let newWidth = Math.max(40, dragStartWidth + dx);
            resizeTarget.width = newWidth;
            resizeTarget.height = newWidth / aspectRatio;
            resizeTarget.el.style.width = resizeTarget.width + 'px';
            resizeTarget.el.style.height = resizeTarget.height + 'px';
        }
    }
}

function handleGlobalMouseUp() {
    dragTarget = null;
    resizeTarget = null;
}

function redrawAllAnnotations() {
    const containers = document.querySelectorAll('.pdf-page-container');
    containers.forEach(container => {
        const pageNum = parseInt(container.dataset.page);
        const pageAnns = annotations.filter(a => a.page === pageNum);
        // Clear all existing annotation elements from the container first
        const currentElements = container.querySelectorAll('.annotation-text, .annotation-signature, .annotation-symbol');
        currentElements.forEach(el => el.remove());

        pageAnns.forEach(ann => {
            ann.el = createAnnotationEl(ann, container);
        });
    });
}

// --- Save Logic ---

function hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
        r: parseInt(result[1], 16) / 255,
        g: parseInt(result[2], 16) / 255,
        b: parseInt(result[3], 16) / 255
    } : { r: 0, g: 0, b: 0 };
}

async function saveAsMergedPDF() {
    if (!selectedFile) return;
    showStatus('Merging annotations...');
    try {
        const existingPdfBytes = fs.readFileSync(selectedFile);
        const pdfDoc = await PDFDocument.load(existingPdfBytes);
        const pages = pdfDoc.getPages();
        for (const ann of annotations) {
            const page = pages[ann.page - 1];
            const { width, height } = page.getSize();
            const pdfX = (ann.x / 100) * width;
            const pdfY = height - ((ann.y / 100) * height);

            if (ann.type === 'text' && ann.value) {
                const actualFontSize = ann.fontSize * (width / (parseFloat(ann.el.parentElement.style.width) || width));
                const c = hexToRgb(ann.color);
                page.drawText(ann.value, { x: pdfX, y: pdfY - actualFontSize, size: actualFontSize, color: rgb(c.r, c.g, c.b) });
            } else if (ann.type === 'symbol') {
                const actualSize = ann.width * (width / (parseFloat(ann.el.parentElement.style.width) || width));
                const c = hexToRgb(ann.color);
                page.drawText(ann.value, { x: pdfX, y: pdfY - actualSize, size: actualSize, color: rgb(c.r, c.g, c.b) });
            } else if (ann.type === 'sign') {
                const imgBytes = fs.readFileSync(ann.value);
                const img = ann.value.toLowerCase().endsWith('.png') ? await pdfDoc.embedPng(imgBytes) : await pdfDoc.embedJpg(imgBytes);
                const sigWidth = ann.width * (width / (parseFloat(ann.el.parentElement.style.width) || width));
                const sigHeight = sigWidth / (ann.width / ann.height);
                page.drawImage(img, { x: pdfX, y: pdfY - sigHeight, width: sigWidth, height: sigHeight });
            }
        }
        const mergedPdfBytes = await pdfDoc.save();
        ipcRenderer.send('save-pdf-as', { data: mergedPdfBytes, fileName: path.basename(selectedFile).replace('.pdf', '_signed.pdf') });
    } catch (err) {
        showStatus('Error saving: ' + err.message, true);
    }
}

ipcRenderer.on('trigger-save-as', saveAsMergedPDF);

// --- Smooth Zoom Logic ---

window.addEventListener('wheel', (e) => {
    if (e.metaKey || e.ctrlKey) {
        e.preventDefault();

        const delta = e.deltaY;
        const zoomStep = 0.05;

        const oldVisualScale = visualScale;
        if (delta > 0) visualScale = Math.max(0.3, visualScale - zoomStep);
        else visualScale = Math.min(3.0, visualScale + zoomStep);

        // Instant CSS scaling
        pdfContainer.style.transform = `scale(${visualScale})`;

        // Debounce the high-res re-render
        if (zoomDebounceTimer) clearTimeout(zoomDebounceTimer);

        zoomDebounceTimer = setTimeout(() => {
            performSeamlessSharpening();
        }, 300);
    }
}, { passive: false });

async function performSeamlessSharpening() {
    if (!pdfDoc || isRendering) return;
    isRendering = true;

    // 1. Record Focal Point (Relative scroll position)
    const oldScrollTop = viewerMain.scrollTop;
    const oldScrollHeight = viewerMain.scrollHeight;
    const scrollRatio = (oldScrollTop + (viewerMain.clientHeight / 2)) / oldScrollHeight;

    // 2. Update Scales
    currentScale = currentScale * visualScale;
    currentScale = Math.max(0.4, Math.min(4.0, currentScale));
    visualScale = 1.0;

    // 3. Render Pages In-Place
    // We don't clear the container. We just update existing canvases.
    await renderAllPages();

    // 4. Reset CSS Transform immediately after DOM update
    pdfContainer.style.transition = 'none'; // Disable transition for snap
    pdfContainer.style.transform = 'none';

    // 5. Restore Focal Point
    const newScrollHeight = viewerMain.scrollHeight;
    viewerMain.scrollTop = (scrollRatio * newScrollHeight) - (viewerMain.clientHeight / 2);

    // 6. Refresh Annotations to match new container sizes
    redrawAllAnnotations();

    // Restore transition after a frame
    requestAnimationFrame(() => {
        pdfContainer.style.transition = 'transform 0.1s ease-out';
        isRendering = false;
    });
}


openFileBtn.addEventListener('click', () => ipcRenderer.send('trigger-open-file'));
dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('drag-over'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag-over'));
dropZone.addEventListener('drop', e => { e.preventDefault(); handleFiles(e.dataTransfer.files); });
ipcRenderer.on('file-opened', (event, filePath) => renderPDF(filePath));

function handleFiles(files) {
    if (files.length > 0 && (files[0].type === 'application/pdf' || files[0].name.endsWith('.pdf'))) {
        renderPDF(webUtils.getPathForFile(files[0]));
    }
}

function showStatus(text, isError = false) {
    statusMsg.textContent = text;
    statusMsg.classList.add('visible');
    statusMsg.classList.toggle('error', isError);
    setTimeout(() => statusMsg.classList.remove('visible'), 5000);
}
