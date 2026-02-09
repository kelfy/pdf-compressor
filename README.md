# 📄 PDF Compressor

[![License: ISC](https://img.shields.io/badge/License-ISC-blue.svg)](https://opensource.org/licenses/ISC)
[![Platform: macOS](https://img.shields.io/badge/Platform-macOS-lightgrey.svg)](https://apple.com/macos)
[![Built with: Electron](https://img.shields.io/badge/Built%20with-Electron-9FEAF9.svg)](https://electronjs.org)

**A high-performance, privacy-first macOS utility to compress PDF files using native Quartz filters.**

PDF Compressor provides a simple, drag-and-drop interface for reducing the file size of your PDF documents without compromising security. Unlike online compressors, your files never leave your machine.

---

## ✨ Features

- 🖱️ **Drag & Drop**: Effortlessly compress files by dragging them into the app.
- 📉 **Adjustable Compression**: Choose from **Low**, **Medium**, or **High** compression levels to suit your needs.
- ⚡ **Native Performance**: Leverages macOS's built-in **Quartz filters** for blazing-fast, high-quality results.
- 🔒 **Privacy-First**: No cloud processing. All compression happens locally on your Mac.
- 📊 **Visual Feedback**: See exactly how much space you've saved with real-time stats.

## 🚀 Quick Start

### Prerequisites

- **macOS**: Since it uses native Quartz filters, this app is exclusive to macOS.
- **Node.js**: Required for building and running the Electron wrapper.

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

This utility bridges the gap between Electron's ease of use and the power of macOS:
1. **Frontend**: An Electron-based UI captures file inputs.
2. **Backend**: A custom Swift CLI (`compress.swift`) handles the heavy lifting.
3. **Core**: Uses macOS `Quartz` and `PDFKit` to apply `.qfilter` profiles, ensuring optimal compression with native rendering.

## 🤝 Contributing

Contributions are welcome! If you have ideas for new features or find a bug:
1. Fork the project.
2. Create your feature branch (`git checkout -b feature/AmazingFeature`).
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`).
4. Push to the branch (`git push origin feature/AmazingFeature`).
5. Open a Pull Request.

## 📄 License

Distributed under the **ISC License**. See `LICENSE` for more information.

---
*Created with ❤️ by [Kelvin Lai](https://github.com/yourusername)*
