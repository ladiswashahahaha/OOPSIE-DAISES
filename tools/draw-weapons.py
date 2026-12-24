"""Draws the swappable weapons into assets/guns.png, under the three hand-made ones.

Run `python3 tools/draw-weapons.py` (needs Pillow). Every gun gets a row of 77 by 32 pixels. The first
three rows are never touched. See-through-ish pixels (alpha 250) light up in the game.
Places matter: js/guns.js says where the hands go and js/gunmodels.js which pixels move.
"""
import math, random
from pathlib import Path
from PIL import Image, ImageDraw

W, H, GLOW = 77, 32, 250
SHEET = Path(__file__).resolve().parent.parent / 'assets' / 'guns.png'

def ramp(*colours): return [tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) for c in colours]
STEEL = ramp('#b9b7c8', '#8d8aa0', '#6a677c', '#4b485b', '#35323f')
DARK = ramp('#77748a', '#57546a', '#454255', '#343142', '#25222e')
WOOD = ramp('#cd7b56', '#a85e40', '#8a4a31', '#6e3a27', '#4c271b')
PALE = ramp('#f2eee4', '#d9d3c6', '#b9b2ab', '#918a92', '#6a6478')
ORANGE = ramp('#ffb45a', '#f28a2a', '#cf6a1c', '#a04a18', '#6b3014')
GREEN = ramp('#a9d86a', '#6fae3c', '#4d8a30', '#366a2a', '#234a20')
RED = ramp('#ff7a62', '#dc3a34', '#b3222a', '#861a26', '#58131f')
TEAL = ramp('#8df0dc', '#36c4b4', '#1f9a96', '#1a7278', '#154c57')
GOLD = ramp('#ffe58a', '#f0b833', '#c98d20', '#976418', '#643f14')
PURPLE = ramp('#b18be0', '#7d55b8', '#5c3a93', '#432a6e', '#2c1c4a')
PINK = ramp('#ffa3d2', '#f0609f', '#c63c80', '#932b64', '#5f1e47')
NAVY = ramp('#7f93cc', '#4d62a4', '#384a84', '#2a3766', '#1d2545')
PAPER = ramp('#efd9a4', '#d3b374', '#b08e55', '#86683f', '#5b452c')
INK = (11, 10, 16)

class Gun:
    def __init__(self, seed):
        self.im = Image.new('RGBA', (W, H)); self.rng = random.Random(seed)
    def fill(self, inside, r, box, tilt=0):
        x0, y0, x1, y1 = box
        for x in range(max(1, x0), min(W - 1, x1 + 1)):
            column = [y for y in range(max(1, y0), min(H - 1, y1 + 1)) if inside(x + .5, y + .5)]
            for y in column:
                k = (y - column[0]) / max(1, column[-1] - column[0]) if len(column) > 1 else .3
                n = min(4, max(0, int(k * 3.4 + .55 + self.rng.random() * .4) if y > column[0] else 0))
                self.im.putpixel((x, y), (*r[n], 255))
    def box(self, x0, y0, x1, y1, r): self.fill(lambda x, y: True, r, (x0, y0, x1, y1)); return self
    def poly(self, points, r):
        mask = Image.new('1', (W, H)); ImageDraw.Draw(mask).polygon(points, fill=1, outline=1)
        xs, ys = [p[0] for p in points], [p[1] for p in points]
        self.fill(lambda x, y: mask.getpixel((int(x), int(y))), r, (min(xs), min(ys), max(xs), max(ys))); return self
    def disc(self, cx, cy, rad, r, ry=None):
        ry = ry or rad
        self.fill(lambda x, y: ((x - cx - .5) / rad) ** 2 + ((y - cy - .5) / ry) ** 2 <= 1, r, (int(cx - rad), int(cy - ry), int(cx + rad + 1), int(cy + ry + 1))); return self
    def line(self, points, colour=INK, alpha=255):
        layer = Image.new('L', (W, H)); ImageDraw.Draw(layer).line(points, fill=255)
        for x in range(W):
            for y in range(H):
                if layer.getpixel((x, y)): self.im.putpixel((x, y), (*(ramp(colour)[0] if isinstance(colour, str) else colour), alpha))
        return self
    def glow(self, x0, y0, x1, y1, bright, deep):
        """A light with a dark frame round it."""
        a, b = ramp(bright, deep)
        for x in range(x0 - 1, x1 + 2):
            for y in range(y0 - 1, y1 + 2):
                if x < x0 or x > x1 or y < y0 or y > y1: self.im.putpixel((x, y), (*[int(v * .35) for v in b], 255))
                else: self.im.putpixel((x, y), (*(a if (y - y0) <= (y1 - y0) / 2 else b), GLOW))
        return self
    def dots(self, places, colour, alpha=255):
        for x, y in places: self.im.putpixel((x, y), (*ramp(colour)[0], alpha))
        return self
    def cells(self, bright, deep):
        """The three charge lights every gadget has, always in the same place."""
        self.box(17, 6, 32, 13, DARK)
        for i in range(3): self.glow(19 + i * 4, 8, 21 + i * 4, 11, bright, deep)
        return self
    def done(self):
        solid = lambda x, y: 0 <= x < W and 0 <= y < H and self.im.getpixel((x, y))[3] > 0
        edge = [(x, y) for x in range(W) for y in range(H) if not solid(x, y) and any(solid(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))]
        for p in edge: self.im.putpixel(p, (*INK, 255))
        return self.im

def grip(g, r, x=22, y=15):  # leans back like the rifle's
    return g.poly([(x, y), (x + 5, y), (x + 3, y + 9), (x - 2, y + 9)], r)
def trigger(g, x=28, y=15): return g.box(x, y, x + 5, y + 3, DARK).box(x + 1, y, x + 3, y + 1, [INK] * 5)
def wood_stock(g, r=WOOD): return g.poly([(2, 10), (16, 8), (28, 5), (28, 11), (21, 15), (14, 13), (4, 21), (2, 21)], r).box(2, 10, 3, 21, DARK)
def gadget_grip(g, r, dark=DARK): return g.poly([(17, 14), (25, 14), (20, 27), (12, 27), (11, 25)], r).poly([(21, 15), (25, 15), (20, 24), (17, 24)], dark).box(24, 14, 29, 17, DARK)
def gadget_stock(g, r): return g.poly([(2, 7), (8, 6), (13, 9), (13, 13), (7, 14), (5, 18), (2, 18)], r)

# ---------- Primaries: grip at 23,20, hand at 50,17, magazine from 34,17 ----------
def whacker():
    g = Gun(1); g.line([(3, 8), (20, 8)], '#8d8aa0').line([(3, 8), (3, 17), (6, 17), (20, 12)], '#6a677c')
    g.box(19, 6, 45, 14, ORANGE).box(24, 4, 36, 5, DARK).box(38, 8, 44, 10, DARK); grip(g, DARK); trigger(g)
    g.box(37, 17, 42, 29, GREEN); [g.line([(37, y), (42, y)], '#234a20') for y in (20, 23, 26)]
    g.box(46, 8, 57, 11, STEEL).box(47, 12, 52, 19, DARK)
    g.poly([(58, 3), (60, 3), (61, 10), (61, 17), (57, 17), (57, 10)], ORANGE)
    g.glow(63, 3, 64, 16, '#e2ff9a', '#7dff3a'); return g.box(62, 9, 62, 10, STEEL).line([(21, 12), (35, 12)], '#6b3014')
def thorn():
    g = Gun(2); g.poly([(2, 9), (14, 9), (21, 8), (21, 13), (12, 14), (6, 20), (2, 20)], WOOD).box(20, 7, 45, 14, DARK)
    g.box(26, 2, 43, 5, STEEL).box(24, 1, 26, 6, DARK).box(43, 1, 46, 6, DARK).glow(45, 3, 46, 4, '#ff9a8a', '#ff2e2e').box(33, 6, 36, 6, DARK)
    grip(g, WOOD); trigger(g); g.poly([(36, 17), (43, 17), (44, 24), (37, 24)], STEEL).box(44, 9, 60, 14, WOOD).line([(46, 12), (58, 12)], '#4c271b')
    g.box(60, 10, 70, 11, STEEL).poly([(66, 8), (75, 10), (75, 11), (66, 13)], PAPER)
    for x in (49, 55, 62): g.poly([(x, 8), (x + 3, 8), (x + 4, 4)], PAPER)
    return g
def sprinkler():
    g = Gun(3); g.box(3, 9, 18, 13, DARK).box(2, 7, 4, 18, TEAL).box(18, 5, 45, 15, TEAL).line([(22, 4), (24, 1), (38, 1), (40, 4)], '#57546a').box(24, 1, 38, 2, DARK)
    g.glow(24, 8, 35, 10, '#c4f6ff', '#2a9cf2'); grip(g, DARK); trigger(g); g.disc(40, 23, 6.6, NAVY).disc(40, 23, 2.4, GOLD)
    g.box(42, 4, 46, 17, DARK)
    for y in (5, 9, 13): g.box(47, y, 72, y + 2, STEEL)
    g.box(55, 4, 57, 16, GOLD).box(69, 4, 71, 16, GOLD)
    for y in (8, 12): g.line([(47, y), (54, y)], '#25222e').line([(58, y), (68, y)], '#25222e')
    return g.box(48, 17, 53, 21, DARK)
def sunlamp():
    g = Gun(4); g.poly([(2, 10), (9, 7), (19, 8), (19, 13), (9, 14), (6, 19), (2, 19)], PALE).box(18, 6, 46, 14, GOLD)
    for x in (24, 28, 32): g.glow(x, 8, x + 1, 11, '#fff3a0', '#ff9a1f')
    g.disc(30, 4, 5, STEEL, 2.6); grip(g, DARK); trigger(g); g.box(36, 17, 43, 18, DARK).glow(37, 20, 42, 26, '#fff3a0', '#ffb01f').box(36, 28, 43, 29, DARK)
    g.box(46, 8, 59, 12, PALE).box(46, 13, 55, 16, DARK)
    for x in (48, 52, 56): g.box(x, 7, x + 1, 13, GOLD)
    return g.poly([(59, 9), (68, 2), (70, 2), (70, 18), (68, 18), (59, 12)], GOLD).glow(70, 4, 71, 16, '#ffffff', '#ffd23f')
def wasps():
    g = Gun(5); g.poly([(2, 9), (18, 8), (18, 13), (8, 14), (5, 19), (2, 19)], DARK).box(18, 6, 47, 14, GOLD)
    for x in (22, 28, 34, 40): g.poly([(x, 6), (x + 2, 6), (x, 14), (x - 2, 14)], [INK] * 5)
    grip(g, DARK); trigger(g, 28); g.disc(40, 23, 6, PAPER, 7)
    for y in (19, 22, 25): g.line([(35, y), (45, y)], '#86683f')
    g.box(39, 26, 41, 27, [INK] * 5).box(47, 12, 56, 16, DARK).box(48, 4, 65, 14, PAPER).line([(48, 7), (65, 7)], '#86683f').line([(48, 11), (65, 11)], '#86683f')
    for y in (5, 9, 13): g.glow(66, y, 67, y, '#fff3a0', '#ffc21a')
    g.poly([(26, 5), (38, 2), (40, 5)], ramp('#eaffff', '#bfefff', '#8fc6d8', '#6a98ac', '#4b6e80')); return g
# ---------- Secondaries: grip at 22,13, hand at 55,13 ----------
def double():
    g = Gun(6); wood_stock(g); g.box(27, 4, 38, 12, GOLD).line([(29, 8), (36, 8)], '#976418').poly([(26, 4), (29, 0), (31, 1), (30, 4)], DARK); trigger(g, 27, 13)
    g.box(39, 4, 74, 7, STEEL).box(39, 8, 74, 11, STEEL).line([(39, 8), (74, 8)], '#25222e').box(70, 3, 74, 12, DARK).poly([(43, 12), (63, 12), (60, 16), (43, 15)], WOOD)
    return g.line([(46, 14), (58, 14)], '#4c271b')
def pumpkin():
    g = Gun(7); wood_stock(g, DARK); g.box(27, 4, 44, 12, GREEN); trigger(g, 27, 13); g.box(45, 2, 70, 12, GREEN).box(44, 1, 47, 13, DARK).box(67, 1, 72, 13, DARK)
    g.line([(50, 5), (64, 5)], '#a9d86a').box(47, 13, 63, 16, WOOD).line([(50, 15), (61, 15)], '#4c271b')
    g.disc(37, 18, 6.6, ORANGE, 5.6)
    for x in (33, 37, 41): g.line([(x, 14), (x, 22)], '#a04a18')
    return g.box(36, 11, 38, 13, GREEN).box(52, 0, 55, 1, DARK)
def lightning():
    g = Gun(8); wood_stock(g, NAVY); g.box(26, 4, 47, 12, NAVY); trigger(g, 27, 13); g.glow(30, 7, 41, 8, '#ffffff', '#b06aff')
    for x in (47, 51, 55): g.box(x, 3, x + 1, 13, ORANGE)
    g.box(48, 6, 60, 10, DARK).box(49, 14, 60, 17, DARK).glow(35, 16, 40, 21, '#e2c8ff', '#8a3cff').box(34, 14, 41, 14, DARK)
    g.poly([(60, 4), (66, 1), (75, 3), (75, 4), (66, 4), (60, 7)], ORANGE).poly([(60, 10), (66, 13), (75, 12), (75, 11), (66, 10), (60, 9)], ORANGE)
    return g.glow(63, 7, 67, 7, '#ffffff', '#b06aff').disc(75, 3, 1, GOLD).disc(75, 11, 1, GOLD)
def saw():
    g = Gun(9); wood_stock(g, RED); g.box(26, 3, 48, 12, RED); trigger(g, 27, 13)
    for x in range(30, 44, 4): g.poly([(x, 10), (x + 2, 10), (x, 12), (x - 2, 12)], GOLD)
    g.box(48, 8, 62, 12, DARK).box(46, 13, 60, 16, DARK).disc(37, 18, 5, STEEL, 4).disc(37, 18, 1.4, DARK)
    for i in range(12):
        a = i / 12 * math.tau; x, y = 65 + math.cos(a) * 8.4, 9 + math.sin(a) * 8.4
        g.poly([(round(x), round(y)), (round(65 + math.cos(a + .5) * 7), round(9 + math.sin(a + .5) * 7)), (round(65 + math.cos(a) * 6), round(9 + math.sin(a) * 6))], STEEL)
    g.disc(65, 9, 7.2, STEEL).disc(65, 9, 4.6, PALE).disc(65, 9, 2.2, RED); return g
def dragon():
    g = Gun(10); wood_stock(g, GREEN); g.box(26, 4, 48, 12, GREEN); trigger(g, 27, 13); g.glow(31, 6, 42, 8, '#ffe08a', '#ff6a1a')
    g.box(34, 14, 41, 15, DARK).box(33, 16, 42, 22, ORANGE).line([(33, 19), (42, 19)], '#6b3014').box(48, 6, 58, 11, GREEN).box(48, 13, 60, 16, DARK)
    g.poly([(56, 5), (62, 1), (72, 0), (75, 3), (70, 5), (62, 7)], PINK).poly([(56, 12), (62, 16), (70, 17), (73, 14), (68, 12), (62, 10)], PINK).poly([(54, 4), (57, 0), (60, 3), (58, 7)], PINK)
    g.glow(63, 8, 68, 9, '#fff3a0', '#ff7a1a').dots([(66, 6), (69, 5), (72, 4), (65, 11), (68, 12)], '#fff6e0'); return g.dots([(63, 3), (64, 3)], '#ffe14a', GLOW)
# ---------- Gadgets: grip at 18,22, hand at 49,21, charge lights at 19 to 30, front end from 57 ----------
def vine():
    g = Gun(11); gadget_stock(g, GREEN); g.box(13, 5, 40, 14, GREEN).cells('#d8ff8a', '#5fd21f'); gadget_grip(g, WOOD); g.box(40, 7, 56, 13, DARK)
    g.disc(45, 11, 8.4, GREEN)
    for r in (6.4, 4.2): g.line([(round(45 + math.cos(a / 9 * math.tau) * r), round(11 + math.sin(a / 9 * math.tau) * r)) for a in range(10)], '#234a20')
    g.disc(45, 11, 2, GOLD).box(43, 19, 53, 21, DARK).box(57, 8, 63, 12, STEEL)
    g.poly([(62, 8), (66, 3), (73, 4), (68, 6), (65, 10)], STEEL).poly([(62, 12), (66, 17), (73, 16), (68, 14), (65, 10)], STEEL); return g.box(63, 9, 74, 10, STEEL)
def hummingbird():
    g = Gun(12); g.poly([(2, 5), (14, 8), (14, 12), (2, 16), (6, 11)], PINK).poly([(12, 6), (34, 5), (48, 8), (50, 13), (36, 17), (14, 14)], TEAL).cells('#ffffff', '#ff5fb0'); gadget_grip(g, DARK)
    g.poly([(33, 7), (18, 1), (40, 1), (45, 8)], PINK).poly([(36, 15), (50, 15), (44, 21), (36, 20)], PINK)
    g.disc(52, 10, 6, TEAL).poly([(47, 14), (57, 14), (54, 17), (48, 17)], RED).glow(53, 8, 54, 9, '#ffffff', '#ffd23f'); return g.poly([(58, 9), (74, 10), (74, 11), (58, 12)], DARK)
def tulip():
    g = Gun(13); gadget_stock(g, PURPLE); g.box(13, 5, 42, 14, PURPLE).cells('#ffd0ff', '#c23cff'); gadget_grip(g, DARK); g.box(42, 7, 58, 13, GREEN).poly([(44, 14), (56, 14), (52, 21), (46, 20)], GREEN)
    g.poly([(56, 10), (59, 4), (66, 1), (72, 3), (67, 6), (72, 10), (67, 14), (72, 17), (66, 19), (59, 16)], ramp('#6f5a8c', '#463660', '#322648', '#241a36', '#171024'))
    return g.glow(65, 8, 68, 11, '#ffd0ff', '#c23cff').line([(59, 6), (66, 4)], '#7d55b8').line([(59, 14), (66, 16)], '#7d55b8')
def shroom():
    g = Gun(14); gadget_stock(g, PALE); g.box(13, 5, 42, 14, PALE).cells('#fff0a0', '#ff9a2a'); gadget_grip(g, WOOD); g.box(42, 5, 58, 15, DARK).box(44, 4, 46, 16, GOLD).box(53, 4, 55, 16, GOLD).box(44, 17, 54, 20, DARK)
    g.box(57, 7, 60, 13, PALE).poly([(60, 1), (66, 2), (70, 6), (71, 10), (70, 14), (66, 18), (60, 19)], RED)
    for x, y in ((63, 5), (67, 9), (63, 14)): g.disc(x, y, 1.4, [ramp('#fff6e0')[0]] * 5)
    return g
def molasses():
    g = Gun(15); gadget_stock(g, WOOD); g.box(13, 6, 44, 14, GOLD).cells('#ffe9a0', '#ff9a1f'); gadget_grip(g, WOOD)
    g.box(38, 1, 50, 3, STEEL).box(36, 4, 52, 17, PAPER).glow(38, 6, 50, 15, '#ffc24a', '#b85a0c').line([(39, 5), (39, 14)], '#fff0c0', GLOW).box(43, 18, 53, 21, DARK)
    return g.box(53, 8, 58, 13, DARK).poly([(58, 7), (66, 4), (70, 4), (70, 17), (66, 17), (58, 14)], GOLD).box(69, 6, 70, 15, [INK] * 5)
def nuke():
    g = Gun(16); gadget_stock(g, GREEN); g.box(13, 5, 42, 14, GREEN).cells('#fff3a0', '#ff5a1f'); gadget_grip(g, DARK)
    for x in (34, 38): g.poly([(x, 5), (x + 2, 5), (x, 14), (x - 2, 14)], GOLD)
    g.box(42, 3, 47, 16, DARK).box(43, 17, 53, 20, DARK).box(47, 5, 52, 14, STEEL)
    g.poly([(51, 9), (54, 3), (61, 1), (68, 3), (73, 8), (73, 11), (68, 16), (61, 18), (54, 16), (51, 10)], GREEN).box(60, 1, 62, 18, GOLD)
    for x, y in ((49, 1), (51, 17)): g.poly([(x, y), (x + 5, y - 1), (x + 7, y + 2), (x + 2, y + 3)], PALE)
    return g.glow(66, 7, 69, 11, '#fff3a0', '#ff3a1a')

# ---------- The second batch ----------
BANANA = ramp('#fff3a0', '#ffe14a', '#f0b92a', '#b9801c', '#6b4a14')
MELON = ramp('#8fd06a', '#4d9a3a', '#2f7a34', '#1f5a2c', '#143c20')
SKIN = ramp('#ffd9b8', '#f0b48a', '#cf8a66', '#a0644a', '#6e3f32')
def banana():
    g = Gun(17); g.poly([(2, 8), (16, 8), (20, 10), (18, 14), (8, 14), (5, 19), (2, 19)], WOOD).box(18, 7, 46, 14, DARK).line([(20, 9), (44, 9)], '#77748a'); grip(g, WOOD); trigger(g)
    g.box(36, 16, 42, 25, GOLD).line([(36, 19), (42, 19)], '#643f14').line([(36, 22), (42, 22)], '#643f14').box(44, 13, 62, 16, WOOD).box(45, 12, 47, 13, DARK)
    g.poly([(48, 9), (50, 5), (56, 2), (64, 1), (71, 3), (75, 8), (74, 10), (70, 7), (63, 6), (57, 7), (52, 11), (49, 11)], BANANA)
    return g.box(73, 8, 75, 10, ramp('#6b4a14', '#5b452c', '#4c271b', '#3a2014', '#25222e')).line([(54, 5), (62, 3), (69, 4)], '#fffbd0')
def bow():
    g = Gun(18); g.poly([(2, 9), (15, 8), (21, 8), (21, 13), (12, 14), (6, 20), (2, 20)], WOOD).box(20, 7, 43, 14, WOOD).box(24, 3, 34, 5, DARK).glow(33, 4, 34, 4, '#d8ff8a', '#7dff3a').box(28, 5, 30, 7, DARK); grip(g, WOOD); trigger(g)
    g.box(36, 16, 41, 25, GREEN).line([(36, 20), (41, 20)], '#234a20').box(43, 10, 62, 14, WOOD).line([(45, 12), (60, 12)], '#4c271b')
    g.poly([(58, 1), (61, 0), (65, 5), (66, 10), (65, 16), (60, 22), (57, 21), (61, 15), (62, 10), (61, 6)], GREEN).box(56, 9, 58, 11, GOLD)
    for x, y in ((63, 3), (64, 17)): g.poly([(x, y), (x + 4, y - 2), (x + 5, y + 1), (x + 1, y + 2)], GREEN)
    g.box(44, 8, 68, 8, PAPER).poly([(68, 7), (75, 8), (68, 9)], STEEL); return g.poly([(44, 7), (49, 7), (49, 9), (44, 9)], RED)
def burrs():
    g = Gun(19); g.poly([(2, 8), (18, 7), (18, 13), (8, 14), (5, 19), (2, 19)], GREEN).box(18, 6, 46, 14, GREEN).box(22, 8, 36, 10, DARK).line([(23, 9), (35, 9)], '#a9d86a'); grip(g, DARK); trigger(g)
    g.disc(39, 22, 6, WOOD, 6)
    for i in range(10):
        a = i / 10 * math.tau; g.line([(round(39 + math.cos(a) * 5), round(22 + math.sin(a) * 5)), (round(39 + math.cos(a) * 7), round(22 + math.sin(a) * 6.8))], '#cd7b56')
    g.box(46, 8, 64, 12, STEEL).box(47, 13, 56, 16, DARK)
    for x in (50, 55, 60): g.box(x, 7, x + 1, 13, DARK)
    g.poly([(64, 5), (71, 3), (71, 17), (64, 15)], WOOD); return g.glow(72, 7, 73, 13, '#e2ff9a', '#7dbf3a')
def melon():
    g = Gun(20); wood_stock(g, DARK); g.box(27, 3, 44, 12, RED); trigger(g, 27, 13); g.box(45, 1, 70, 13, MELON).box(44, 0, 47, 14, DARK).box(68, 0, 73, 14, DARK)
    for x in (51, 57, 63): g.line([(x, 2), (x - 1, 5), (x + 1, 9), (x, 12)], '#143c20')
    g.box(47, 14, 62, 17, WOOD).disc(37, 18, 6.6, MELON, 5.6)
    for x in (34, 38, 41): g.line([(x, 14), (x, 22)], '#143c20')
    return g.box(30, 6, 41, 8, PALE).dots([(32, 7), (35, 7), (38, 7)], '#17131d')
def gnome():
    g = Gun(21); wood_stock(g, RED); g.box(27, 4, 48, 12, NAVY).glow(31, 7, 41, 8, '#ffe58a', '#ff9a2a'); trigger(g, 27, 13); g.box(33, 14, 42, 21, NAVY).line([(33, 17), (42, 17)], '#1d2545').box(48, 5, 58, 12, DARK).box(48, 13, 60, 16, WOOD)
    g.poly([(57, 7), (62, 3), (68, 4), (68, 15), (62, 16), (57, 12)], PALE).box(62, 6, 66, 10, SKIN).dots([(64, 7), (64, 9)], '#17131d')
    return g.poly([(66, 2), (70, 4), (76, 9), (70, 15), (66, 16)], RED)
def scythe():  # a fist by now, see js/fists.js: a hand at 30,9 and no gun left
    g = Gun(22); g.box(3, 8, 62, 10, WOOD).box(2, 7, 5, 11, STEEL).box(24, 7, 37, 11, PURPLE)
    for x in (26, 29, 32, 35): g.line([(x, 7), (x, 11)], '#2c1c4a')
    g.box(56, 6, 64, 12, DARK).glow(59, 8, 61, 10, '#e2c8ff', '#8a3cff')
    g.poly([(61, 5), (66, 1), (73, 2), (76, 8), (75, 18), (70, 27), (62, 31), (66, 24), (69, 16), (68, 9), (65, 7)], STEEL)
    return g.line([(73, 4), (75, 9), (74, 17), (69, 26)], '#ffffff')
def swap():
    g = Gun(23); gadget_stock(g, PINK); g.box(13, 5, 42, 14, PINK).cells('#ffffff', '#36c4ff'); gadget_grip(g, DARK); g.box(42, 6, 58, 14, DARK).box(43, 17, 53, 20, DARK).box(45, 4, 55, 5, TEAL)
    g.poly([(57, 5), (66, 5), (66, 1), (75, 7), (66, 12), (66, 9), (57, 9)], PINK); return g.poly([(75, 12), (66, 12), (66, 10), (57, 15), (66, 19), (66, 16), (75, 16)], TEAL)
def sundial():
    g = Gun(24); gadget_stock(g, GOLD); g.box(13, 5, 42, 14, PALE).cells('#fff3a0', '#ff9a1f'); gadget_grip(g, WOOD); g.box(42, 7, 58, 13, GOLD).box(43, 17, 53, 20, DARK)
    g.disc(65, 10, 8.6, GOLD).disc(65, 10, 6.6, PALE)
    for i in range(8):
        a = i / 8 * math.tau; g.dots([(round(65 + math.cos(a) * 5.4), round(10 + math.sin(a) * 5.4))], '#643f14')
    return g.poly([(65, 10), (65, 5), (71, 10)], DARK).glow(64, 9, 65, 10, '#fff3a0', '#ff9a1f')
def bubble():
    g = Gun(25); gadget_stock(g, TEAL); g.box(13, 5, 42, 14, TEAL).cells('#ffffff', '#ff8adf'); gadget_grip(g, PINK); g.box(42, 8, 58, 12, PALE).box(43, 17, 53, 20, DARK).disc(48, 10, 4.6, PINK)
    g.disc(67, 10, 8.4, PINK).disc(67, 10, 6, ramp('#eaffff', '#cdf4ff', '#a8e0f4', '#8fc6e8', '#b9a8ec'))
    for x in range(61, 74):
        for y in range(4, 17):
            if ((x - 67) / 5.4) ** 2 + ((y - 10) / 5.4) ** 2 < 1: g.im.putpixel((x, y), (*g.im.getpixel((x, y))[:3], GLOW))
    return g

# ---------- Fists: the hand is at 20,14, knuckles to the right ----------
def cuff(g, r, x=8): return g.box(x, 7, x + 5, 21, r)
def fist():
    g = Gun(26); cuff(g, PALE, 9); g.box(14, 8, 27, 20, NAVY)
    for i in range(4): g.box(24, 7 + i * 4, 31, 9 + i * 4, NAVY).box(28, 7 + i * 4, 31, 8 + i * 4, PALE)
    return g.poly([(16, 6), (24, 5), (27, 8), (18, 10)], NAVY)
def thunder():
    g = Gun(27); cuff(g, GOLD, 5).box(11, 5, 16, 23, DARK); g.poly([(15, 4), (32, 3), (37, 7), (37, 21), (32, 25), (15, 24)], GOLD).box(33, 6, 38, 22, STEEL)
    for y in (9, 14, 19): g.line([(33, y), (38, y)], '#35323f')
    g.glow(20, 8, 27, 9, '#ffffff', '#5fd0ff'); g.poly([(24, 11), (29, 11), (26, 15), (30, 15), (22, 22), (24, 17), (20, 17)], ramp('#ffffff', '#dff6ff', '#8fe6ff', '#4ab8ee', '#2a7ab8'))
    return g
def patty():
    g = Gun(28); cuff(g, PALE, 7); g.poly([(12, 7), (24, 6), (28, 9), (28, 20), (22, 23), (12, 21)], PINK)
    for i in range(4): g.box(26, 6 + i * 4, 37 - abs(i - 1), 8 + i * 4, PINK)
    g.poly([(14, 7), (17, 1), (21, 1), (21, 8)], PINK)
    return g.disc(19, 14, 3.4, PALE).dots([(18, 13), (20, 13)], '#17131d').line([(17, 15), (19, 16), (21, 15)], '#c1121f')
def chomper():
    g = Gun(29); cuff(g, GREEN, 6); g.box(11, 10, 17, 18, GREEN)
    g.poly([(15, 9), (22, 2), (32, 1), (40, 6), (38, 10), (28, 10), (20, 14)], GREEN).poly([(15, 18), (20, 15), (28, 19), (37, 19), (39, 23), (31, 27), (22, 26)], GREEN)
    g.poly([(19, 14), (28, 10), (37, 10), (30, 13), (28, 16), (36, 19), (28, 19)], RED)
    for x in (27, 31, 35): g.poly([(x, 10), (x + 2, 10), (x + 1, 13)], PALE).poly([(x, 19), (x + 2, 19), (x + 1, 16)], PALE)
    return g.glow(26, 4, 28, 6, '#fff3a0', '#ff9a1f')
def beanstalk():
    g = Gun(30); cuff(g, WOOD, 7); g.box(12, 7, 28, 21, GREEN)
    for i in range(4): g.box(26, 6 + i * 4, 34, 8 + i * 4, ramp('#d8ff8a', '#a9d86a', '#6fae3c', '#4d8a30', '#366a2a'))
    g.line([(9, 22), (14, 6), (19, 22), (24, 6), (27, 20)], '#234a20')
    g.poly([(15, 6), (12, 0), (20, 2), (20, 7)], GREEN).poly([(23, 21), (30, 28), (21, 27)], GREEN)
    return g
def jack():
    g = Gun(31); g.box(6, 5, 20, 23, PURPLE).box(8, 7, 18, 9, GOLD).box(8, 19, 18, 21, GOLD).disc(13, 14, 3.4, GOLD).box(21, 6, 24, 22, GOLD).box(24, 12, 33, 16, STEEL)
    for x in (26, 29, 32): g.line([(x, 11), (x, 17)], '#35323f')
    g.poly([(34, 7), (40, 4), (49, 4), (54, 9), (54, 19), (49, 24), (40, 24), (34, 21)], RED).poly([(38, 5), (43, 1), (49, 3), (46, 8)], RED).box(34, 9, 36, 19, PALE)
    return g.line([(44, 7), (50, 8)], '#ffd0c8')
def pigeon():
    g = Gun(32); wood_stock(g, DARK); g.box(27, 4, 46, 12, TEAL).box(30, 6, 42, 8, PALE); trigger(g, 27, 13); g.box(33, 14, 42, 22, WOOD).line([(33, 17), (42, 17)], '#4c271b').line([(33, 20), (42, 20)], '#4c271b')
    g.box(46, 3, 56, 14, WOOD).line([(49, 3), (49, 14)], '#4c271b').line([(53, 3), (53, 14)], '#4c271b').box(46, 14, 62, 17, DARK)
    g.disc(62, 9, 7, STEEL, 5.6).poly([(52, 7), (60, 8), (56, 13), (50, 12)], DARK).disc(69, 5, 4.2, NAVY).poly([(72, 4), (76, 6), (72, 7)], ORANGE)
    return g.glow(70, 4, 70, 4, '#ffb45a', '#ff3a1a').line([(66, 8), (70, 9)], '#36c4b4')
def scooter():
    g = Gun(33); gadget_stock(g, GREEN); g.box(13, 5, 42, 14, DARK).cells('#d8ff8a', '#4d8a30'); gadget_grip(g, DARK); g.box(42, 8, 58, 12, GREEN).box(43, 17, 53, 20, DARK)
    g.box(56, 13, 72, 16, DARK).line([(58, 13), (70, 13)], '#f0b020').box(57, 3, 60, 14, GREEN).box(55, 1, 62, 4, DARK)
    return g.disc(60, 19, 4, DARK).disc(60, 19, 1.6, STEEL).disc(71, 19, 4, DARK).disc(71, 19, 1.6, STEEL).glow(61, 6, 62, 7, '#fff3c0', '#ff9a1f')
def wateringcan():
    g = Gun(34); g.poly([(8, 9), (26, 5), (26, 8), (12, 12), (12, 20), (26, 21), (26, 24), (9, 23)], STEEL)
    g.box(25, 7, 47, 26, NAVY).box(24, 5, 48, 8, PALE).box(24, 25, 48, 28, PALE).glow(28, 12, 30, 21, '#c8f4ff', '#2f8fd0').disc(39, 16, 4, GOLD).disc(39, 16, 1.6, ORANGE)
    return g.poly([(47, 19), (64, 8), (67, 12), (47, 26)], NAVY).poly([(62, 5), (69, 2), (74, 12), (68, 16)], STEEL).glow(71, 5, 71, 11, '#c8f4ff', '#2f8fd0')

# ---------- The campaign's own guns: built out of an office ----------
KEYS = ramp('#f4efe2', '#dcd5c4', '#bfb7a8', '#958d88', '#69636a')
def backspace():  # a pistol with the Backspace key for a slide
    g = Gun(40); g.poly([(20, 13), (29, 13), (26, 28), (17, 28), (17, 25)], DARK).box(28, 14, 35, 17, DARK).box(29, 14, 33, 15, [INK] * 5)
    g.box(18, 11, 47, 14, STEEL).box(17, 4, 48, 10, KEYS).line([(18, 10), (47, 10)], '#69636a').box(48, 6, 51, 10, DARK)
    g.line([(26, 7), (38, 7)], '#3a3440').line([(26, 7), (29, 5)], '#3a3440').line([(26, 7), (29, 9)], '#3a3440')
    return g.box(19, 24, 25, 29, ORANGE).glow(43, 12, 45, 12, '#ff8a7a', '#ff2a2a')
def replyall():  # a mailbox with a shotgun behind it
    g = Gun(41); wood_stock(g, NAVY); g.box(27, 4, 44, 12, STEEL); trigger(g, 27, 13); g.box(45, 3, 71, 6, STEEL).box(45, 7, 71, 10, STEEL).line([(45, 7), (71, 7)], '#25222e').box(69, 2, 73, 11, NAVY)
    g.box(47, 11, 62, 15, NAVY); [g.line([(x, 11), (x, 15)], '#1d2545') for x in (51, 55, 59)]
    g.poly([(28, 2), (31, 0), (41, 0), (43, 2), (43, 9), (28, 9)], KEYS).line([(28, 2), (35, 6)], '#69636a').line([(43, 2), (36, 6)], '#69636a')
    return g.box(39, 1, 42, 3, RED).glow(30, 11, 41, 11, '#ffe58a', '#ff9a1f')
def stapler():
    g = Gun(42); wood_stock(g, DARK); grip(g, DARK); trigger(g)
    g.poly([(24, 9), (62, 2), (68, 4), (68, 9), (28, 13)], RED).line([(30, 9), (62, 4)], '#ff7a62').box(24, 12, 70, 14, STEEL).box(63, 8, 72, 12, STEEL).box(70, 9, 74, 13, DARK).disc(27, 11, 3, DARK)
    g.box(35, 15, 43, 27, STEEL); [g.line([(35, y), (43, y)], '#4b485b') for y in (18, 21, 24)]
    return g.glow(37, 17, 41, 17, '#ffffff', '#c8d8ff').box(46, 14, 58, 18, RED)
def attachment():  # a fat tube with a paper clip round it
    g = Gun(43); wood_stock(g, DARK); g.box(27, 4, 44, 12, PAPER); trigger(g, 27, 13); g.box(45, 1, 72, 13, DARK).box(68, 0, 74, 14, STEEL).box(44, 0, 48, 14, STEEL)
    g.line([(50, 3), (64, 3), (66, 5), (66, 9), (64, 11), (53, 11), (51, 9), (51, 7), (53, 5), (62, 5), (62, 9), (55, 9)], '#b9b7c8')
    g.disc(37, 18, 6.6, GREEN, 5.6).glow(35, 17, 39, 18, '#e8ffb0', '#86dd36')
    return g.box(47, 14, 62, 17, PAPER).line([(50, 16), (60, 16)], '#86683f')
def spinner():  # the loading circle, on a stick
    g = Gun(44); wood_stock(g, KEYS); g.box(27, 4, 46, 12, NAVY); trigger(g, 27, 13); g.box(33, 13, 42, 23, NAVY).glow(36, 15, 39, 21, '#e8fbff', '#5f9cff').box(46, 9, 56, 12, DARK).box(46, 13, 60, 16, KEYS)
    for i in range(12):
        a = i * math.pi / 6; x, y = 64 + math.cos(a) * 8.6, 11 + math.sin(a) * 8.6; k = i / 11
        c = '#%02x%02x%02x' % (int(60 + 195 * k), int(80 + 170 * k), int(140 + 115 * k))
        g.disc(x, y, 1.7, ramp(c, c, c, c, c))
        if i > 7: g.dots([(int(x), int(y))], '#ffffff', GLOW)
    return g.disc(64, 11, 2.6, DARK).line([(56, 10), (62, 11)], '#8d8aa0')
def railgun():  # a network cable with everything turned up
    g = Gun(45); wood_stock(g, DARK); grip(g, DARK); trigger(g); g.box(24, 5, 46, 14, KEYS).box(27, 7, 40, 11, DARK)
    for i in range(3): g.glow(28 + i * 4, 8, 30 + i * 4, 10, '#e4fff4', '#28d8a0')
    g.box(46, 3, 74, 5, STEEL).box(46, 12, 74, 14, STEEL).glow(47, 8, 73, 9, '#e4fff4', '#28d8a0')
    for x in (49, 56, 63, 70): g.box(x, 2, x + 2, 15, DARK)
    return g.box(47, 16, 58, 18, KEYS).line([(12, 14), (14, 19), (20, 21)], '#28d8a0').line([(12, 15), (14, 20), (20, 22)], '#1a7258')
def capslock():  # a megaphone with one big key on it
    g = Gun(46); wood_stock(g, KEYS); g.box(27, 4, 44, 13, DARK); trigger(g, 27, 13); g.poly([(44, 5), (70, 0), (70, 20), (44, 13)], RED).box(69, 0, 73, 20, KEYS)
    g.line([(47, 6), (68, 2)], '#ff7a62').box(28, 1, 41, 7, KEYS).glow(30, 3, 31, 4, '#d8ff8a', '#5fae2e').line([(35, 5), (38, 2)], '#3a3440').line([(35, 5), (38, 5)], '#3a3440')
    return g.box(48, 14, 60, 18, DARK).box(34, 14, 42, 22, KEYS).line([(34, 18), (42, 18)], '#958d88')

GUNS = [whacker, thorn, sprinkler, sunlamp, wasps, double, pumpkin, lightning, saw, dragon, vine, hummingbird, tulip, shroom, molasses, nuke, banana, bow, burrs, melon, gnome, scythe, swap, sundial, bubble, fist, thunder, patty, chomper, beanstalk, jack, pigeon, scooter, wateringcan, backspace, replyall, stapler, attachment, spinner, railgun, capslock]
old = Image.open(SHEET).convert('RGBA').crop((0, 0, W, H * 3))
sheet = Image.new('RGBA', (W, H * (3 + len(GUNS))))
sheet.paste(old, (0, 0))
for i, draw in enumerate(GUNS): sheet.paste(draw().done(), (0, H * (3 + i)))
sheet.save(SHEET)
