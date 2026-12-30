"""Monogram logos for teams with no real logo file: the team's code on a circle in its colors.

Usage: python3 scripts/make_monograms.py <repo> <team id>...
Reads names, codes and colors from js/data/venues-cfb.js and writes img/logos/<id>.png (96px).
"""
import json, re, sys
from PIL import Image, ImageDraw, ImageFont

root, ids = sys.argv[1], sys.argv[2:]
src = open(f'{root}/js/data/venues-cfb.js').read()
teams = {t[0]: t for t in json.loads(re.search(r'export const CFB_TEAMS = (\[.*?\]);\n', src, re.S).group(1))}
FONT = '/usr/share/fonts/opentype/inter/InterDisplay-Bold.otf'
S = 4 * 96  # draw big, then shrink for smooth edges

def rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))

for tid in ids:
    _, name, short, c1, c2 = teams[tid]
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    pad = 8
    d.ellipse([pad, pad, S - pad, S - pad], fill=rgb(c1), outline=rgb(c2), width=22)
    d.ellipse([46, 46, S - 46, S - 46], outline=rgb(c2), width=6)
    # Largest size that fits inside the inner ring
    size = 160
    while True:
        font = ImageFont.truetype(FONT, size)
        box = d.textbbox((0, 0), short, font=font)
        w, h = box[2] - box[0], box[3] - box[1]
        if w <= S * 0.56 or size <= 40:
            break
        size -= 4
    # Second color for the letters when it stands out on the first, otherwise white or black
    def lum(c):
        r, g, b = (x / 255 for x in c)
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
    def contrast(a, b):
        la, lb = sorted((lum(a), lum(b)), reverse=True)
        return (la + .05) / (lb + .05)
    ink = rgb(c2)
    if contrast(rgb(c1), ink) < 3:
        ink = (255, 255, 255) if contrast(rgb(c1), (255, 255, 255)) >= contrast(rgb(c1), (0, 0, 0)) else (0, 0, 0)
    d.text(((S - w) / 2 - box[0], (S - h) / 2 - box[1]), short, font=font, fill=ink)
    img.resize((96, 96), Image.LANCZOS).save(f'{root}/img/logos/{tid}.png')
    print('wrote', tid, short)
