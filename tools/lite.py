"""Quarter-size copies of the 3D book's materials in art/lite.

On the web the book opens on these and replaces them with the full scans once
its first opening is on screen (book3d.js, imageTexture). A material without a
copy simply waits for its full scan. Run after changing any of them:

    python tools/lite.py
"""
from pathlib import Path

from PIL import Image

NAMES = ['table', 'binding', 'table-grain', 'table-finish', 'binding-finish', 'vellum-verso', 'vellum-recto', 'grain']
art = Path(__file__).resolve().parent.parent / 'art'
(art / 'lite').mkdir(exist_ok=True)
for name in NAMES:
    image = Image.open(art / f'{name}.webp')
    small = image.resize((max(1, image.width // 4), max(1, image.height // 4)), Image.LANCZOS)
    small.save(art / 'lite' / f'{name}.webp', 'WEBP', quality=82, method=6)
    print(f'{name}: {image.size} -> {small.size}, {(art / "lite" / f"{name}.webp").stat().st_size // 1024} KB')
