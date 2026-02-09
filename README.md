# PDF Compressor

A simple, efficient macOS utility to compress PDF files using native Quartz filters. Built with Electron and Swift.

## Features

*   **Drag & Drop Interface**: Easily drag and drop PDF files to compress them.
*   **Compression Levels**: Choose between different compression levels (Low, Medium, High) to balance quality and file size.
*   **Native Performance**: Uses macOS's built-in Quartz filters for high-quality compression.
*   **Visual Feedback**: Real-time status updates and success notifications with file size savings.

## Prerequisites

*   **macOS**: This application relies on macOS Quartz filters and PDFKit, so it only works on macOS.
*   **Node.js**: Required for development and building.

## Installation & Development

1.  **Clone the repository**:
    ```bash
    git clone https://github.com/yourusername/pdf-compressor.git
    cd pdf-compressor
    ```

2.  **Install dependencies**:
    ```bash
    npm install
    ```

3.  **Run locally**:
    ```bash
    npm start
    ```

## Building for Production

To create a distributable `.dmg` file:

```bash
npm run dist
```

The output will be in the `dist/` directory.

## Project Structure

*   **`main.js`**: The Electron main process. Handles window creation, native menus, and spawns the compression process.
*   **`renderer.js`**: Handles the UI logic, including drag-and-drop interactions and IPC communication.
*   **`compress.swift`**: Logic for the compression utility. It uses `Quartz` and `PDFKit` to apply filters.
*   **`pdf-compressor-cli`**: The compiled executable from `compress.swift`.
*   **`filters/`**: Contains Quartz Filter configuration files (`.qfilter`) used to control compression settings.

## How it Works

1.  The Electron app receives a file path from the UI.
2.  It spawns the bundled `pdf-compressor-cli` executable.
3.   The CLI uses macOS Quartz filters to re-render the PDF with reduced quality/resolution settings defined in the `.qfilter` files.
4.  The compressed PDF is saved with a suffix (e.g., `_medium.pdf`) in the same directory.

## License

ISC
