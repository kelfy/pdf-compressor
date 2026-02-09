
/**
 * Renderer Process
 * 
 * This script runs in the browser context of the Electron window.
 * It handles UI interactions:
 * - Drag & Drop functionality
 * - File selection
 * - Sending compression requests to the main process
 * - Displaying progress and results
 */

const { ipcRenderer, webUtils } = require('electron');

const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
const compressBtn = document.getElementById('compress-btn');
const statusMsg = document.getElementById('status-message');

let selectedFile = null;

// Prevent default drag behaviors
['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, preventDefaults, false);
    document.body.addEventListener(eventName, preventDefaults, false);
});

function preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
}

// Highlight drop zone when item is dragged over it
['dragenter', 'dragover'].forEach(eventName => {
    dropZone.addEventListener(eventName, highlight, false);
});

['dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, unhighlight, false);
});

function highlight(e) {
    dropZone.classList.add('drag-over');
}

function unhighlight(e) {
    dropZone.classList.remove('drag-over');
}

// Handle dropped files

/**
 * Handle dropped files
 * 
 * Extracts file information from the DataTransfer object
 * and passes it to the processing function.
 */
dropZone.addEventListener('drop', handleDrop, false);

function handleDrop(e) {
    const dt = e.dataTransfer;
    const files = dt.files;
    handleFiles(files);
}

// Handle selected files via click
dropZone.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', (e) => handleFiles(e.target.files));


/**
 * Process selected files
 * 
 * Validates that the file is a PDF and retrieves its full system path.
 * Updates the UI to show the selected filename and enable the compress button.
 */
function handleFiles(files) {
    if (files.length > 0) {
        const file = files[0];
        if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
            try {
                // Try modern webUtils first, fall back to .path
                if (webUtils && webUtils.getPathForFile) {
                    selectedFile = webUtils.getPathForFile(file);
                } else {
                    selectedFile = file.path;
                }
            } catch (err) {
                console.error(`Error getting path: ${err.message}`);
                selectedFile = file.path; // Fallback
            }

            dropZone.querySelector('p').textContent = `Selected: ${file.name}`;
            compressBtn.disabled = false;
            statusMsg.textContent = '';
        } else {
            statusMsg.textContent = 'Please select a PDF file.';
            statusMsg.classList.add('error');
        }
    }
}


/**
 * Trigger Compression
 * 
 * Sends the selected file path and desired compression level to the main process via IPC.
 * Updates UI to "Compressing..." state.
 */
compressBtn.addEventListener('click', () => {
    if (!selectedFile) return;

    try {
        const level = document.querySelector('input[name="compression-level"]:checked').value;

        statusMsg.textContent = 'Compressing...';
        statusMsg.classList.remove('error');
        compressBtn.disabled = true;

        if (ipcRenderer) {
            ipcRenderer.send('compress-pdf', { filePath: selectedFile, level });
        }
    } catch (e) {
        statusMsg.textContent = `Error: ${e.message}`;
        statusMsg.classList.add('error');
    }
});


/**
 * Handle Compression Results
 * 
 * Receives the 'compression-complete' event from the main process.
 * Displays success message with stats or error message.
 */
ipcRenderer.on('compression-complete', (event, result) => {
    compressBtn.disabled = false;
    if (result.success) {
        const savedSpace = result.originalSize - result.newSize;
        const percent = Math.round((savedSpace / result.originalSize) * 100);
        statusMsg.textContent = `Success! Saved ${percent}% (${(savedSpace / 1024).toFixed(0)} KB).`;
    } else {
        statusMsg.textContent = `Error: ${result.error}`;
        statusMsg.classList.add('error');
    }
});
