"""Builds pixel-glyphs.woff2: the characters used in place of Pixelify Sans's own hard-to-read ones
(its 5 reads as S or 8, its B as G and its C as O).

Drawn from scratch on Pixelify's 5x7 grid, with its pixel size, widths and line metrics at every weight, so text
keeps its size and position. To change or add one, edit GLYPHS (and the unicode-range in layout.tsx) and run (needs `pip install fonttools brotli`):
    python build_pixel_glyphs.py pixel-glyphs.woff2
"""
import sys

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib.tables._g_l_y_f import flagOverlapSimple
from fontTools.ttLib.tables.TupleVariation import TupleVariation

GLYPHS = {
    "zero":  [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
    "one":   [".#.", "##.", ".#.", ".#.", ".#.", ".#.", "###"],
    "two":   [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
    "three": [".###.", "#...#", "....#", "..##.", "....#", "#...#", ".###."],
    "four":  ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
    "five":  ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
    "six":   [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
    "seven": ["#####", "....#", "...#.", "..#..", "..#..", "..#..", "..#.."],
    "eight": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
    "nine":  [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
    "B":     ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
    "C":     [".###.", "#...#", "#....", "#....", "#....", "#...#", ".###."],
}

# Measured from Pixelify Sans: left/bottom edge of each column/row, pixel size, and advance by glyph width.
LIGHT = {"x": [60, 151, 241, 333, 423], "y": [-12, 78, 169, 260, 350, 440, 530], "w": 101, "h": 101, "adv": {5: 586, 3: 404}}
BOLD = {"x": [61, 149, 237, 326, 414], "y": [-11, 74, 160, 246, 331, 416, 501], "w": 128, "h": 137, "adv": {5: 603, 3: 426}}


def boxes(rows, m):
    """One box per horizontal run; neighbouring rows overlap, as in Pixelify."""
    out = []
    for r, row in enumerate(reversed(rows)):
        c = 0
        while c < len(row):
            if row[c] == "#":
                end = c
                while end + 1 < len(row) and row[end + 1] == "#":
                    end += 1
                x0, x1, y0, y1 = m["x"][c], m["x"][end] + m["w"], m["y"][r], m["y"][r] + m["h"]
                out.append([(x0, y0), (x0, y1), (x1, y1), (x1, y0)])
                c = end
            c += 1
    return out


def build(path):
    empty = TTGlyphPen(None).glyph()
    glyphs, metrics, variations = {".notdef": empty}, {".notdef": (586, 0)}, {".notdef": []}
    for name, rows in GLYPHS.items():
        light, bold, width = boxes(rows, LIGHT), boxes(rows, BOLD), len(rows[0])
        pen = TTGlyphPen(None)
        for box in light:
            pen.moveTo(box[0])
            for point in box[1:]:
                pen.lineTo(point)
            pen.closePath()
        glyphs[name] = pen.glyph()
        glyphs[name].flags[0] |= flagOverlapSimple
        metrics[name] = (LIGHT["adv"][width], min(x for box in light for x, _ in box))
        deltas = [(b[0] - a[0], b[1] - a[1]) for lb, bb in zip(light, bold) for a, b in zip(lb, bb)]
        phantom = [(0, 0), (BOLD["adv"][width] - LIGHT["adv"][width], 0), (0, 0), (0, 0)]
        variations[name] = [TupleVariation({"wght": (0, 1, 1)}, deltas + phantom)]

    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(list(glyphs))
    fb.setupCharacterMap({ord(char): name for char, name in zip("0123456789BC", GLYPHS)})
    fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics(metrics)
    fb.setupHorizontalHeader(ascent=920, descent=-280)
    fb.setupNameTable({"familyName": "Relumma Pixel Glyphs", "styleName": "Regular"})
    fb.setupOS2(sTypoAscender=920, sTypoDescender=-280, sTypoLineGap=0, usWinAscent=920, usWinDescent=280, sCapHeight=700)
    fb.setupPost()
    fb.setupFvar([("wght", 400, 400, 700, "Weight")], [])
    fb.setupGvar(variations)
    fb.font.flavor = "woff2"
    fb.save(path)


if __name__ == "__main__":
    build(sys.argv[1])
