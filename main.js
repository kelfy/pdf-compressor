
/**
 * Main Process for Flux PDF App
 * 
 * This file handles the lifecycle of the Electron application, creates the browser window,
 * and manages the IPC (Inter-Process Communication) for PDF compression tasks.
 * It interacts with the filesystem and executes external commands (Ghostscript/Quartz) 
 * for compressing PDF files.
 */

const { app, BrowserWindow, ipcMain, dialog, Notification, shell, Menu } = require('electron');
app.setName('Flux PDF');
app.name = 'Flux PDF';
process.title = 'Flux PDF';

const path = require('path');

app.setAboutPanelOptions({
    applicationName: 'Flux PDF',
    applicationVersion: '1.0.0',
    copyright: 'Copyright © 2026 Kelvin Lai',
    authors: ['Kelvin Lai'],
    iconPath: path.join(__dirname, 'build', 'icon.png')
});

const { spawn } = require('child_process');
const fs = require('fs');

let mainWindow;
let currentActiveFilePath = null;

// Create custom menu
const template = [
    {
        label: 'Flux PDF',
        submenu: [
            { role: 'about' },
            { type: 'separator' },
            { role: 'services' },
            { type: 'separator' },
            { role: 'hide' },
            { role: 'hideOthers' },
            { role: 'unhide' },
            { type: 'separator' },
            { role: 'quit' }
        ]
    },
    {
        label: 'File',
        submenu: [
            {
                label: 'Open...',
                accelerator: 'CmdOrCtrl+O',
                click: () => {
                    openFileDialog();
                }
            },
            {
                label: 'Save As...',
                accelerator: 'CmdOrCtrl+Shift+S',
                click: () => {
                    mainWindow.webContents.send('trigger-save-as');
                }
            },
            { type: 'separator' },
            { role: 'close' }
        ]
    },
    {
        label: 'Edit',
        submenu: [
            { role: 'undo' },
            { role: 'redo' },
            { type: 'separator' },
            { role: 'cut' },
            { role: 'copy' },
            { role: 'paste' },
            { role: 'selectAll' }
        ]
    },
    {
        label: 'Compress PDF',
        submenu: [
            {
                label: 'Low Compression (Quality)',
                click: () => {
                    handleCompressMenu('Low');
                }
            },
            {
                label: 'Medium Compression (Balanced)',
                click: () => {
                    handleCompressMenu('Medium');
                }
            },
            {
                label: 'High Compression (Smallest)',
                click: () => {
                    handleCompressMenu('High');
                }
            }
        ]
    },
    {
        label: 'View',
        submenu: [
            { role: 'reload' },
            { role: 'forceReload' },
            { role: 'toggleDevTools' }, // Keep for now in case
            { type: 'separator' },
            { role: 'resetZoom' },
            { role: 'zoomIn' },
            { role: 'zoomOut' },
            { type: 'separator' },
            { role: 'togglefullscreen' }
        ]
    },
    {
        label: 'Window',
        submenu: [
            { role: 'minimize' },
            { role: 'zoom' },
            { type: 'separator' },
            { role: 'front' }
        ]
    }
];

const menu = Menu.buildFromTemplate(template);
Menu.setApplicationMenu(menu);

// Basic logging to console
const log = (msg) => {
    console.log(`[${new Date().toISOString()}] ${msg}`);
};

function createWindow() {
    log('Creating Window...');
    mainWindow = new BrowserWindow({
        width: 1000,
        height: 800,
        resizable: true,
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false,
            plugins: true // Enable PDF viewer
        },
        titleBarStyle: 'hiddenInset',
        vibrancy: 'under-window',
        visualEffectState: 'active'
    });

    mainWindow.loadFile('index.html');
}

function openFileDialog() {
    dialog.showOpenDialog(mainWindow, {
        properties: ['openFile'],
        filters: [{ name: 'PDFs', extensions: ['pdf'] }]
    }).then(result => {
        if (!result.canceled && result.filePaths.length > 0) {
            mainWindow.webContents.send('file-opened', result.filePaths[0]);
        }
    }).catch(err => {
        log(`Dialog Error: ${err.message}`);
    });
}

// IPC handler to trigger open file dialog from renderer
ipcMain.on('trigger-open-file', () => {
    openFileDialog();
});

// IPC handler to track the currently viewed file
ipcMain.on('report-active-file', (event, filePath) => {
    currentActiveFilePath = filePath;
    log(`Active file updated: ${filePath}`);
});

// IPC handler to get userData path for persistent signatures
ipcMain.handle('get-user-data-path', () => {
    const signaturePath = path.join(app.getPath('userData'), 'signatures');
    if (!fs.existsSync(signaturePath)) {
        fs.mkdirSync(signaturePath, { recursive: true });
    }
    return signaturePath;
});

// IPC handler to save signature file to persistence
ipcMain.handle('save-signature-file', async (event, { filePath, fileName }) => {
    const signatureDir = path.join(app.getPath('userData'), 'signatures');
    if (!fs.existsSync(signatureDir)) {
        fs.mkdirSync(signatureDir, { recursive: true });
    }
    const destPath = path.join(signatureDir, fileName);
    fs.copyFileSync(filePath, destPath);
    return destPath;
});

// IPC handler to trigger Save As dialog
ipcMain.on('save-pdf-as', async (event, { data, fileName }) => {
    const { filePath } = await dialog.showSaveDialog(mainWindow, {
        defaultPath: fileName,
        filters: [{ name: 'PDFs', extensions: ['pdf'] }]
    });

    if (filePath) {
        fs.writeFileSync(filePath, Buffer.from(data));
        shell.showItemInFolder(filePath);
        new Notification({
            title: 'File Saved',
            body: `Successfully saved to ${path.basename(filePath)}`
        }).show();
    }
});

function handleCompressMenu(level) {
    if (!currentActiveFilePath) {
        dialog.showMessageBox(mainWindow, {
            type: 'info',
            message: 'No PDF is currently open for compression.'
        });
        return;
    }
    // Reuse the existing compression logic by sending the event back to ipcMain as if it came from renderer
    // or simply calling a refactored version. For now, we'll emit to ourselves.
    ipcMain.emit('compress-pdf', { reply: (c, r) => mainWindow.webContents.send(c, r) }, { filePath: currentActiveFilePath, level });
}

app.whenReady().then(() => {
    log('App Ready');
    createWindow();

    app.on('activate', function () {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

app.on('window-all-closed', function () {
    if (process.platform !== 'darwin') app.quit();
});


/**
 * IPC Handler: 'compress-pdf'
 * 
 * Becomes active when the renderer process sends a 'compress-pdf' event.
 * It determines input/output paths, locates the CLI tool and filter resources,
 * and spawns a child process to perform the actual PDF compression.
 */
ipcMain.on('compress-pdf', (event, { filePath, level }) => {
    const inputPath = filePath;
    const dir = path.dirname(inputPath);
    const ext = path.extname(inputPath);
    const name = path.basename(inputPath, ext);
    // Add compression level to the filename
    const outputPath = path.join(dir, `${name}_${level}${ext}`);

    // Map level to filter file
    // In production, resources are in resources/filters/
    // In dev, they are in filters/

    let resourcesPath;
    let executablePath;

    if (app.isPackaged) {
        resourcesPath = path.join(process.resourcesPath, 'filters');
        executablePath = path.join(process.resourcesPath, 'flux-pdf-cli');
    } else {
        resourcesPath = path.join(__dirname, 'filters');
        executablePath = path.join(__dirname, 'flux-pdf-cli');
    }

    const filterPath = path.join(resourcesPath, `${level}.qfilter`);

    log(`Starting compression...`);
    log(`Input: ${inputPath}`);
    log(`Output: ${outputPath}`);
    log(`Filter: ${filterPath}`);
    log(`Executable: ${executablePath}`);

    // Ensure executable permissions
    try {
        if (fs.existsSync(executablePath)) {
            fs.chmodSync(executablePath, '755');
            log(`Set permissions 755 on ${executablePath}`);
        } else {
            log(`ERROR: Executable not found at ${executablePath}`);
            event.reply('compression-complete', { success: false, error: "Internal Error: Compressor not found." });
            return;
        }
    } catch (e) {
        log(`Error setting permissions: ${e.message}`);
    }

    // Execute the binary directly
    log(`Spawning subprocess...`);
    const processInstance = spawn(executablePath, [inputPath, outputPath, filterPath]);

    let stdoutData = '';
    let stderrData = '';

    processInstance.stdout.on('data', (data) => {
        const msg = data.toString();
        log(`STDOUT: ${msg}`);
        console.log(`stdout: ${data}`);
        stdoutData += msg;
    });

    processInstance.stderr.on('data', (data) => {
        const msg = data.toString();
        log(`STDERR: ${msg}`);
        console.error(`stderr: ${data}`);
        stderrData += msg;
    });

    processInstance.on('error', (err) => {
        log(`SPAWN ERROR: ${err.message}`);
        console.error('Failed to start subprocess.', err);
        event.reply('compression-complete', { success: false, error: `Launch Error: ${err.message}` });
    });

    processInstance.on('close', (code) => {
        log(`Process exited with code ${code}`);
        if (code === 0) {
            // Get original and new size
            try {
                const originalSize = fs.statSync(inputPath).size;
                const newSize = fs.statSync(outputPath).size;

                // Show notification
                new Notification({
                    title: 'Compression Complete',
                    body: `Saved ${path.basename(outputPath)}`
                }).show();

                // Reveal in Finder
                shell.showItemInFolder(outputPath);

                event.reply('compression-complete', { success: true, originalSize, newSize, outputPath });
            } catch (err) {
                event.reply('compression-complete', { success: true, warning: "Could not read file sizes", outputPath });
            }
        } else {
            console.error(`Process exited with code ${code}`);
            event.reply('compression-complete', {
                success: false,
                error: `Process Failed (Code ${code}). Stderr: ${stderrData} Stdout: ${stdoutData}`
            });
        }
    });
});
