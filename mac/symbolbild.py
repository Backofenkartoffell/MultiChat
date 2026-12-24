"""Zeichnet das Programmsymbol in allen Groessen, die macOS braucht: python symbolbild.py <Ordner.iconset>"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw

S = 2048
# macOS erwartet um das Symbol etwas Rand
SCALE, EDGE = S * 0.82 / 1081, S * 0.09


def at(*v):
    return [EDGE + x * SCALE for x in v]


big = Image.new("RGBA", (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(big)
d.rounded_rectangle(at(0, 0, 1081, 1081), 190 * SCALE, fill="#000000")
for y, width, color in ((242, 571, "#53fc18"), (469, 757, "#a970ff"), (697, 671, "#fe0032")):
    d.rounded_rectangle(at(162, y, 162 + width, y + 142), 71 * SCALE, fill="#ffffff")
    d.rounded_rectangle(at(162, y, 342, y + 142), 71 * SCALE, fill=color)
    d.rectangle(at(260, y, 342, y + 142), fill=color)
out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
for n in (16, 32, 128, 256, 512):
    for k in (1, 2):
        big.resize((n * k, n * k), Image.LANCZOS).save(out / f"icon_{n}x{n}{'@2x' if k == 2 else ''}.png")
