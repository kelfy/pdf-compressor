
/**
 * PDF Compression Utility (Swift)
 * 
 * This script uses the native macOS PDFKit and Quartz frameworks to compress PDF files.
 * It applies a Quartz Filter (.qfilter) to rewrite the PDF with reduced file size.
 * This approach avoids external dependencies like Ghostscript and uses built-in macOS capabilities.
 */

import Foundation
import Quartz

// Argument parsing
let args = CommandLine.arguments
if args.count != 4 {
    print("Usage: compress.swift <input_pdf> <output_pdf> <filter_path>")
    exit(1)
}

let inputPath = args[1]
let outputPath = args[2]
let filterPath = args[3]

// Load the PDF
let inputURL = URL(fileURLWithPath: inputPath)
guard let pdfDoc = PDFDocument(url: inputURL) else {
    print("Error: Could not load PDF at \(inputPath)")
    exit(1)
}

// Load the Filter
let filterURL = URL(fileURLWithPath: filterPath)
guard let filter = QuartzFilter(url: filterURL) else {
    print("Error: Could not load filter at \(filterPath)")
    exit(1)
}


// Apply the filter
// The "QuartzFilter" option tells PDFDocument to apply the loaded filter during the write operation.
let options: [PDFDocumentWriteOption: Any] = [
    PDFDocumentWriteOption(rawValue: "QuartzFilter"): filter
]

// Save the PDF
if pdfDoc.write(to: URL(fileURLWithPath: outputPath), withOptions: options) {
    print("Successfully compressed PDF to \(outputPath)")
    exit(0)
} else {
    print("Error: Failed to write PDF")
    exit(1)
}
