
"""
Icon Generator for PDF Compressor

This script uses the Pillow library (PIL) to programmatically generate an application icon.
It draws a rounded rectangle with "PDF" and "Compressor" text to create a simple,
clean icon without needing external image assets.
"""
from PIL import Image, ImageDraw, ImageFont
import os

def create_icon(size=1024):
    # Create image with transparent background
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Draw rounded rectangle (Blue gradient simulation)
    # Simple solid color for reliability without complex libraries
    blue_color = (41, 128, 185, 255)
    
    # Draw a circle/rounded square
    padding = size // 10
    shape_box = [padding, padding, size - padding, size - padding]
    draw.rounded_rectangle(shape_box, radius=size//5, fill=blue_color)

    # Draw Text "PDF"
    try:
        # Try to load a system font
        font = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", size // 3)
    except:
        font = ImageFont.load_default()

    text = "PDF"
    
    # textbbox is available in newer Pillow, or use textsize
    try:
        left, top, right, bottom = draw.textbbox((0, 0), text, font=font)
        w = right - left
        h = bottom - top
    except:
        w, h = draw.textsize(text, font=font)
    
    x = (size - w) / 2
    y = (size - h) / 2 - (size // 20) # Slight adjustment up
    
    draw.text((x, y), text, fill="white", font=font)
    
    # Draw "Compressor" smaller below
    try:
        font_small = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", size // 8)
    except:
        font_small = ImageFont.load_default()
        
    text_small = "Compressor"
    try:
        left, top, right, bottom = draw.textbbox((0, 0), text_small, font=font_small)
        ws = right - left
        hs = bottom - top
    except:
        ws, hs = draw.textsize(text_small, font=font_small)
        
    xs = (size - ws) / 2
    ys = y + h + (size // 20)
    
    draw.text((xs, ys), text_small, fill="white", font=font_small)

    img.save('build/icon.png')
    print("Icon created at build/icon.png")


if __name__ == "__main__":
    # Ensure build directory exists
    if not os.path.exists('build'):
        os.makedirs('build')
    create_icon()
