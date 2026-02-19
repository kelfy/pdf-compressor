# 📄 PDF Compressor & Annotator

[![License: ISC](https://img.shields.io/badge/License-ISC-blue.svg)](https://opensource.org/licenses/ISC)
[![Platform: macOS](https://img.shields.io/badge/Platform-macOS-lightgrey.svg)](https://apple.com/macos)
[![Built with: Electron](https://img.shields.io/badge/Built%20with-Electron-9FEAF9.svg)](https://electronjs.org)

**A high-performance, privacy-first macOS utility to compress, view, and annotate PDF files.**

PDF Compressor & Annotator provides a seamless desktop experience for managing your documents. Whether you need to reduce file sizes using native macOS filters or sign and mark up a contract, everything happens locally on your machine for maximum privacy.

---

## ✨ Features

### � Native Compression
- **Adjustable Levels**: Choose from **Low**, **Medium**, or **High** compression.
- **Quartz Performance**: Leverages macOS's native rendering engine for blazing-fast, high-quality results.

### 🖋️ Advanced Annotations
- **Text Markup**: Add resizable, editable text blocks. Customize font size and choose from multiple colors (Black, Red, Green, Blue).
- **Symbol Tools**: Quickly place **Tick (✓)** and **Cross (✕)** marks.
- **Signature Management**: Upload custom signatures with automatic transparency processing. Signatures are stored persistently for future use.
- **Full Interaction**: Drag, resize, delete, or **duplicate** any annotation with intuitive handles.

### 🔍 Pro Viewer Experience
- **Page Previews**: A thumbnail sidebar for rapid navigation through long documents.
- **Smooth Zooming**: Hardware-accelerated CSS scaling for instant feedback, combined with seamless, flicker-free high-resolution re-rendering.
- **Focal Preservation**: Your view stays locked on the same content even after zooming in or out.

### 🔒 Privacy & Exporting
- **Privacy-First**: No cloud processing. All compression and annotation happen offline.
- **Embedded Export**: "Save As..." flattens all annotations, embedding your signatures and marks directly into the PDF.

## 🚀 Quick Start

### Prerequisites
- **macOS**: Exclusive to macOS to leverage native Quartz filters.
- **Node.js**: Required for building and running the Electron application.

### Installation
1. **Clone the repo:**
   ```bash
   git clone https://github.com/yourusername/pdf-compressor.git
   cd pdf-compressor
   ```
2. **Install dependencies:**
   ```bash
   npm install
   ```
3. **Run the app:**
   ```bash
   npm start
   ```

## 📦 Building for Production
To generate a polished `.dmg` installer:
```bash
npm run dist
```
The distributable will be located in the `dist/` directory.

## 🛠️ How It Works
1. **Frontend**: Electron-based UI using **PDF.js** for high-precision document rendering.
2. **Annotation Engine**: Custom interactive layer for real-time manipulation of text and images.
3. **Merging**: Uses **pdf-lib** to flatten and embed annotations into the final document.
4. **Compression**: A custom Swift CLI (`compress.swift`) interfaces with macOS **Quartz** and **PDFKit** for native-level optimization.

## 🤝 Contributing
Contributions are welcome! If you have ideas or find a bug, please open a PR or issue.

## 📄 License
Distributed under the **ISC License**.

---
*Created with ❤️ by [Kelvin Lai](https://github.com/yourusername)*
