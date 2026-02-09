

"""
Test PDF Generator

This utility script creates a large, multi-page PDF file for testing purposes.
It uses reportlab to generate pages with text and random colored rectangles
to simulate a complex document that would benefit from compression.
"""
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import letter
import random
import os

def create_large_pdf(filename, num_pages=5):
    c = canvas.Canvas(filename, pagesize=letter)
    width, height = letter

    print(f"Generating {filename} with {num_pages} pages...")

    for i in range(num_pages):
        c.drawString(100, 750, f"Page {i+1}")
        
        # Add some random colored rectangles to increase size/complexity
        for _ in range(50):
            r = random.random()
            g = random.random()
            b = random.random()
            x = random.randint(0, int(width))
            y = random.randint(0, int(height))
            w = random.randint(10, 200)
            h = random.randint(10, 200)
            
            c.setFillColorRGB(r, g, b)
            c.rect(x, y, w, h, fill=1)
        
        c.showPage()
    
    c.save()
    print(f"Created {filename} ({os.path.getsize(filename) / 1024:.2f} KB)")

if __name__ == "__main__":
    create_large_pdf("test_large.pdf", num_pages=10)
