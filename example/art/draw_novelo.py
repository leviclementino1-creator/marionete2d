"""Draws every layer of Novelo, the example puppet (art: CC0, see ../ART-LICENSE.md).

    python draw_novelo.py                      writes ../layers/*.png and their place in ../character.json
    python draw_novelo.py --canvas DIR         same-canvas layers, to try tools/build_character.py
    python draw_novelo.py --preview out.png    all layers put together, in three poses
    add --only ball,face to draw just some parts (names: see PARTS)

Rule used everywhere: a layer continues UNDER the layer that covers it, and ends in a closed
ink line. That is what lets the puppet move without showing holes.
"""
import json
import math
import sys
from multiprocessing import Pool
from pathlib import Path

from PIL import Image, ImageChops

from inkkit import Sheet, arc, profile, resample, spline

W, H, CX = 1400, 2000, 700

INK = '#4a2822'
SKIN, SKIN_DARK, SKIN_LINE = '#fde8cf', '#f3c49d', '#c98a68'
HAIR = ('#bb6f43', '#8f4c2e', '#e9aa73')
BACK = ('#935637', '#6d3b27', '#b9754c')
BALL, BALL_DARK, BALL_LIGHT = '#f49a4a', '#cf6a2c', '#ffc07a'
TEAL, TEAL_DARK, TEAL_LIGHT = '#33a7a3', '#1f7a7f', '#7fd6cb'
DRESS, DRESS_DARK, DRESS_LIGHT = '#ee8445', '#c9602f', '#ffad6d'
CLOTH, CLOTH_DARK, CLOTH_LINE = '#fff5e3', '#edcfa9', '#c49a74'
BOOT, BOOT_DARK, BOOT_LIGHT = '#8a5138', '#653626', '#b57a57'
LINE = 5

LAYERS = {}


def sheet(x0, y0, x1, y1):
    return Sheet((x0, y0, x1, y1), INK)


def keep(name, s):
    LAYERS[name] = s.finish()


def tag(sgn):
    """.L is the LEFT SIDE OF THE PICTURE, .R the right side."""
    return 'L' if sgn < 0 else 'R'


def side(sgn):
    """x measured from the middle of the body: +1 is the right side of the picture."""
    return lambda dx, y: (CX + sgn * dx, y)


def both(points):
    """Closed symmetric outline from its right half (dx, y), top to bottom."""
    return [(CX + x, y) for x, y in points] + [(CX - x, y) for x, y in reversed(points) if x]


def outline(s, points, width=LINE, closed=True):
    s.paint(s.brush(spline(points, closed=closed), width / 2, smooth=False), INK)


# ------------------------------------------------------------------ materials

def lock(s, points, radii, colors, gap=15, shine=(.2, .46), line=LINE, phase=0):
    """A lock of hair made of parallel yarn threads that meet at the tip."""
    base, dark, light = colors
    s.paint(s.brush(points, radii, grow=line * .9), INK)
    body = s.brush(points, radii)
    s.paint(body, base)
    s.paint(s.rim(body, 9, 6, 4), dark, opacity=.5)
    marks, r_at = resample(spline(points), 4), profile(radii)
    n = max(3, round(2 * max(radii) / gap))

    def thread(off, t0, t1):
        return [(x - ty * r_at(t) * off, y + tx * r_at(t) * off) for x, y, tx, ty, t in marks if t0 <= t <= t1]
    for i in range(1, n):
        s.ink(thread(-1 + 2 * i / n, 0, 1), [2, 3.6, 3.6, 2], dark, body, smooth=False)
    for i in range(n):
        wob = .05 * math.sin(i * 2.3 + phase)
        s.ink(thread(-1 + (2 * i + .9) / n, shine[0] + wob, shine[1] + wob * 1.6), [1, 5.4, 5.4, 1], light, body, .85, smooth=False)
    return body


def knit(s, mask, path, rows, gap, color, width=3, opacity=.55):
    """V-shaped knitting stitches that follow a path (rows = offsets across it)."""
    for x, y, tx, ty, _ in resample(spline(path), gap):
        for off in rows:
            for lado in (-1, 1):
                a, b = off + lado * gap * .42, off
                s.ink([(x - ty * a - tx * gap * .36, y + tx * a - ty * gap * .36), (x - ty * b + tx * gap * .3, y + tx * b + ty * gap * .3)],
                      [width * .7, width], color, mask, opacity, False)


def stitches(s, points, color, length=13, gap=10, width=4, clip=None):
    """Running stitches along a path."""
    for x, y, tx, ty, _ in resample(spline(points), length + gap)[:-1]:
        s.ink([(x, y), (x + tx * length, y + ty * length)], width, color, clip, 1, False)


# ------------------------------------------------------------------ head

FACE = [(0, 283), (100, 293), (180, 340), (224, 425), (237, 525), (229, 606), (186, 688), (108, 742), (44, 759), (0, 762)]


def draw_face():
    s = sheet(430, 260, 970, 790)
    body = s.shape(both(FACE))
    s.paint(body, SKIN)
    s.paint(s.rim(body, 16, 20, 9), SKIN_DARK, opacity=.8, inside=True)
    outline(s, both(FACE), 6)
    keep('face', s)

    s = sheet(460, 570, 940, 720)
    for sgn in (-1, 1):
        x = CX + sgn * 156
        s.paint(s.soft(s.oval(x, 646, 42, 24), 5), '#fba98c', opacity=.75)
        for k in (-1, 0, 1):
            s.ink([(x + k * 19 + 6, 636), (x + k * 19 - 6, 656)], [3, 5, 3], '#ee8468', opacity=.9)
    keep('blush', s)

    s = sheet(650, 590, 750, 660)
    s.ink(arc((688, 624), (700, 632), (712, 623)), [3, 5.5, 3], '#cf8263')
    s.ink([(695, 613), (705, 612)], [4, 6, 4], '#fffaf0')
    keep('nose', s)

    s = sheet(650, 590, 850, 660)  # turned: the tip points to the side it looks at
    x = turned(700, 624, .12)[0]
    s.ink([(x - 8, 625), (x + 2, 631), (x + 11, 627), (x + 14, 617), (x + 9, 607)], [2.5, 5, 5.5, 4, 1.5], '#cf8263')
    s.ink([(x - 5, 613), (x + 3, 611)], [4, 6, 4], '#fffaf0')
    keep('nose.turned', s)


def eye(sgn):
    """Eyelid shapes: the white is also the mask of the iris."""
    ex, ey, z, side_ = CX + sgn * 106, 562, 1.1, tag(sgn)
    at = lambda u, v: (ex + sgn * u * z, ey + v * z)

    def new():
        return sheet(ex - 110, ey - 110, ex + 110, ey + 110)

    s = new()
    s.paint(s.shape([at(-34, 47), at(-49, 10), at(-38, -36), at(0, -58), at(39, -42), at(51, -2), at(39, 41), at(2, 57)]), '#fffdf7')
    s.paint(s.soft(s.oval(ex, ey - 72, 68, 37), 4), '#dcc8c0', opacity=.9, inside=True)
    keep(f'eye_white.{side_}', s)

    s = new()
    iris = s.oval(ex, ey + 1, 45, 56)
    s.fade(iris, '#125563', '#5fd0c2', ey - 50, ey + 50)
    s.paint(s.soft(s.oval(ex, ey + 41, 29, 18), 4), '#b6f3df', opacity=.85, inside=True)
    s.paint(ImageChops.subtract(iris, s.oval(ex, ey + 1, 40, 51)), '#0e4653', inside=True)
    s.paint(s.oval(ex, ey + 1, 18.5, 27), '#10323d')
    for k in range(9):  # threads of the iris
        a = math.pi * (.14 + .72 * k / 8)
        c, d = math.cos(a), math.sin(a)
        s.ink([(ex + c * 25, ey + 3 + d * 34), (ex + c * 35, ey + 3 + d * 45)], [1, 2.6, 1], '#e4fff4', opacity=.55)
    keep(f'iris.{side_}', s)

    s = new()
    s.paint(s.oval(ex - 16, ey - 24, 14.5, 17.5, .25), '#ffffff')
    s.paint(s.oval(ex + 17, ey + 26, 7, 8), '#ffffff', opacity=.95)
    keep(f'shine.{side_}', s)

    s = new()
    s.ink([at(-51, 0), at(-41, -38), at(0, -62), at(41, -46), at(54, -8)], [4, 10, 14, 15, 9], INK)
    s.ink([at(46, -30), at(60, -34), at(73, -44)], [11, 7, 2], INK)
    s.ink([at(51, -12), at(64, -14), at(74, -20)], [10, 6, 2], INK)
    keep(f'lash.{side_}', s)

    s = new()
    s.ink(arc(at(-24, 57), at(10, 60), at(40, 44)), [1.5, 5, 2], INK)
    keep(f'lower.{side_}', s)

    s = new()
    s.ink(arc(at(-50, 18), at(3, 44), at(54, 14)), [4, 9, 11, 10, 6], INK)
    s.ink([at(42, 28), at(56, 34), at(66, 34)], [9, 6, 2], INK)
    s.ink([at(50, 18), at(64, 20), at(74, 16)], [8, 5, 2], INK)
    keep(f'eye_closed.{side_}', s)

    s = new()
    s.ink(arc(at(-50, 30), at(2, -14), at(53, 30)), [5, 11, 13, 12, 6], INK)
    s.ink([at(42, 10), at(58, 6), at(68, -2)], [9, 6, 2], INK)
    keep(f'eye_happy.{side_}', s)

    s = sheet(ex - 90, 430, ex + 90, 520)
    s.ink(arc(at(-38, -76), at(2, -89), at(42, -75)), [4, 9, 9, 4], INK)
    keep(f'brow.{side_}', s)


def mouths():
    at = lambda u, v: (CX + u, 684 + v)
    hole_color, tongue, teeth = '#7c2b2b', '#f08a78', '#fff9ee'

    def new():
        return sheet(CX - 90, 620, CX + 90, 770)

    def closed(name, curve, w, extra=()):
        s = new()
        s.ink(curve, w, INK)
        for e in extra:
            s.ink([at(*p) for p in e], [2, 4.5, 2], INK)
        keep(name, s)

    def opened(name, points, tongue_at, tooth=None):
        s = new()
        pts = [at(*p) for p in points]
        hole = s.shape(pts)
        s.paint(hole, hole_color)
        u, v, rx, ry = tongue_at
        s.paint(s.oval(CX + u, 684 + v, rx, ry), tongue, clip=hole)
        if tooth:
            s.paint(s.shape([at(*p) for p in tooth]), teeth, clip=hole)
        outline(s, pts, 5.5)
        keep(name, s)

    closed('mouth_rest', arc(at(-25, -4), at(0, 7), at(25, -4)), [3, 6, 3])
    closed('mouth_smile', arc(at(-44, -9), at(0, 14), at(44, -9)), [3, 6.5, 6.5, 3],
           [[(-51, -6), (-42, -15)], [(51, -6), (42, -15)]])
    closed('mouth_sad', arc(at(-25, 9), at(0, -5), at(25, 9)), [3, 6, 3])
    closed('mouth_flat', [at(-26, 5), at(-12, -2), at(2, 3), at(14, -2), at(26, 3)], [3, 6, 6, 3])
    opened('mouth_small', [(-17, -3), (0, -6), (17, -3), (11, 8), (0, 12), (-11, 8)], (0, 13, 10, 5))
    opened('mouth_mid', [(-28, -10), (0, -8), (28, -10), (23, 12), (0, 27), (-23, 12)], (0, 25, 17, 11))
    opened('mouth_big', [(-43, -14), (0, -10), (43, -14), (35, 22), (0, 47), (-35, 22)], (0, 43, 26, 17),
           [(-40, -18), (0, -14), (40, -18), (34, -4), (0, 0), (-34, -4)])
    opened('mouth_o', [(-16, 3), (-10, -14), (10, -14), (16, 3), (10, 20), (-10, 20)], (0, 20, 10, 7))
    opened('mouth_wide', [(-38, -7), (0, -4), (38, -7), (30, 12), (0, 18), (-30, 12)], (0, 21, 20, 6),
           [(-40, -12), (0, -9), (40, -12), (32, 1), (0, 4), (-32, 1)])


# locks of the fringe, back to front: end (dx, y) and how much the tip leans sideways
FRINGE = [(0, 474, 10), (-240, 618, 14), (240, 614, -12), (-90, 490, -16), (98, 492, 18), (-176, 532, -14), (180, 530, 16)]
FRINGE_TURNED = [(-14, 482, 14), (-240, 626, 22), (240, 588, -22), (-112, 498, 6), (74, 486, 26), (-190, 546, 6), (158, 520, 24)]

HEAD, HEAD_R, YAW = (700, 540), 237, math.radians(20)


def turned(x, y, depth):
    """Where the engine puts a point when the head is fully turned (same formula as engine/turn.js)."""
    dx, dy = x - HEAD[0], y - HEAD[1]
    s = math.sin(YAW)
    q, v = abs(dx + .3 * HEAD_R * s) / HEAD_R, abs(dy) / (1.25 * HEAD_R)
    z = HEAD_R * (.9 * math.exp(-.8 * q ** 3 - .5 * v ** 3) + depth)
    return HEAD[0] + dx * math.cos(YAW) + z * s, y


def hair_front():
    for name, fringe, warp in (('hair_front', FRINGE, None), ('hair_front.turned', FRINGE_TURNED, .1)):
        s = sheet(360, 200, 1080, 700)
        put = (lambda p: turned(*p, warp)) if warp else (lambda p: p)
        s.paint(s.shape([put(p) for p in [(700, 244), (812, 256), (904, 312), (952, 392), (930, 470), (700, 420), (470, 470), (448, 392), (496, 312), (588, 256)]]), HAIR[1])
        for i, (dx, y, lean) in enumerate(fringe):
            k = dx / 240
            pts = [(CX + dx * .10, 258), (CX + dx * .56, 262 + 34 * k * k), (CX + dx * .96, 330 + 36 * k * k), (CX + dx * 1.05, 330 + (y - 330) * .52 + 18 * k * k), (CX + dx + lean, y)]
            narrow = [(put((x + 9, y))[0] - put((x - 9, y))[0]) / 18 for x, y in pts]  # locks of the far side are also thinner
            lock(s, [put(p) for p in pts], [r * n for r, n in zip([30, 44, 50, 42, 1], narrow)], HAIR, phase=i, shine=(.3, .52))
        s.paint(s.soft(s.oval(CX + (6 if warp else 0), 268, 118, 30), 6), HAIR[1], opacity=.9, inside=True)  # shade of the yarn ball
        keep(name, s)

    s = sheet(430, 380, 970, 680)
    s.paint(s.brush([(CX - 236, 580), (CX - 190, 500), (CX - 110, 466), (CX, 452), (CX + 110, 466), (CX + 190, 500), (CX + 236, 580)], 40), '#dd9c78', opacity=.5)
    keep('hair_shadow', s)


def locks(sgn):
    p = side(sgn)
    s = sheet(*((340, 420, 640, 900) if sgn < 0 else (760, 420, 1060, 900)))
    lock(s, [p(236, 486), p(276, 590), p(286, 690), p(268, 780), p(214, 842)], [32, 42, 42, 28, 1], HAIR, shine=(.12, .34), phase=1)
    lock(s, [p(220, 500), p(238, 580), p(240, 660), p(204, 742)], [26, 31, 25, 1], HAIR, shine=(.12, .34), phase=2)
    keep(f'lock_front.{tag(sgn)}', s)

    s = sheet(*((250, 370, 620, 960) if sgn < 0 else (780, 370, 1150, 960)))
    lock(s, [p(250, 440), p(310, 580), p(322, 700), p(340, 784), p(404, 830)], [40, 54, 48, 28, 1], BACK, phase=3)
    lock(s, [p(226, 470), p(268, 620), p(276, 740), p(286, 822), p(334, 876)], [40, 50, 44, 26, 1], BACK, phase=4)
    keep(f'lock_back.{tag(sgn)}', s)


def hair_back():
    s = sheet(370, 230, 1030, 960)
    s.paint(s.shape([(700, 256), (860, 286), (968, 400), (984, 560), (950, 760), (700, 810), (450, 760), (416, 560), (432, 400), (540, 286)]), BACK[1])
    for i, (dx, y) in enumerate([(-206, 860), (206, 860), (-126, 890), (126, 890), (-46, 902), (46, 902)]):
        lock(s, [(CX + dx * .9, 430), (CX + dx * 1.1, 600), (CX + dx * 1.08, 740), (CX + dx * .84, y)], [50, 54, 46, 1], BACK, phase=i, shine=(.42, .6))
    keep('hair_back', s)


def yarn_ball():
    bx, by, r = CX, 176, 100
    s = sheet(520, 20, 880, 300)  # two needles stuck in the ball
    for sgn in (-1, 1):
        a, b = (bx - sgn * 120, by + 96), (bx + sgn * 118, by - 104)
        s.paint(s.brush([a, b], 8.5, False), INK)
        s.paint(s.brush([a, b], 4.5, False), '#ffe2b8')
        s.paint(s.oval(*b, 17, 17), INK)
        s.paint(s.oval(*b, 12.5, 12.5), TEAL)
        s.paint(s.oval(b[0] - 4, b[1] - 4, 4, 4), '#d8fbf2')
    keep('needles', s)

    s = sheet(560, 40, 840, 300)
    ball = s.oval(bx, by, r, r)
    s.paint(s.oval(bx, by, r + 5, r + 5), INK)
    s.paint(ball, BALL)
    s.paint(s.rim(ball, 26, 30, 14), BALL_DARK, opacity=.7)

    def wrap(angle, offsets, bend, clip, w=4.2):
        c, d = math.cos(angle), math.sin(angle)
        for off in offsets:
            pts = []
            for k in range(-6, 7):
                u = k / 6 * r * 1.15
                v = off + bend * (1 - (u / r) ** 2)
                pts.append((bx + u * c - v * d, by + u * d + v * c))
            s.ink(pts, w, BALL_DARK, clip)
            s.ink([(x - 1, y - 6) for x, y in pts[2:7]], [1, 4, 1], BALL_LIGHT, clip, .75)
    top = s.poly([(bx - 130, by - 130), (bx + 130, by - 130), (bx + 130, by - 20), (bx - 130, by + 40)])
    wrap(-.35, range(-96, 70, 19), -20, ImageChops.multiply(ball, top))
    wrap(.62, range(-90, 110, 19), 26, ImageChops.subtract(ball, top))
    belt = [(bx - 104, by + 34), (bx - 30, by + 30), (bx + 52, by - 6), (bx + 104, by - 48)]
    s.paint(ImageChops.multiply(s.brush(belt, 35), ball), BALL_DARK)
    band = ImageChops.multiply(s.brush(belt, 31), ball)
    s.paint(band, BALL)
    for off in (-19, 0, 19):
        pts = [(x, y + off) for x, y in belt]
        s.ink(pts, 4.2, BALL_DARK, band)
        s.ink([(x, y - 9) for x, y in pts], [1, 5, 5, 1], BALL_LIGHT, band, .8)
    s.paint(s.rim(ball, 20, 24, 10), BALL_DARK, opacity=.45)
    keep('yarn_ball', s)

    s = sheet(720, 30, 940, 260)  # the loose end of the thread: a springy curl
    pts = [(768, 156), (796, 124), (828, 100)]
    for k in range(17):
        a = -2.0 + k * .40
        q = 44 * (1 - k / 21)
        pts.append((866 + q * math.cos(a), 134 + q * math.sin(a)))
    s.paint(s.brush(pts, [10, 11, 11, 10, 9, 8, 6], grow=4.5), INK)
    s.paint(s.brush(pts, [10, 11, 11, 10, 9, 8, 6]), BALL)
    s.ink([(x - 2, y - 3) for x, y in pts], [2, 5, 5, 4, 3, 2, 1], BALL_LIGHT, opacity=.9)
    keep('curl', s)


# ------------------------------------------------------------------ body

def torso():
    s = sheet(620, 720, 780, 880)
    m = s.shape([(654, 726), (746, 726), (750, 800), (764, 872), (636, 872), (650, 800)])
    s.paint(m, SKIN_DARK)
    outline(s, [(654, 726), (746, 726), (750, 800), (764, 872), (636, 872), (650, 800)])
    keep('neck', s)

    s = sheet(500, 760, 900, 1180)
    pts = both([(44, 800), (112, 822), (150, 858), (148, 930), (138, 1010), (132, 1090), (136, 1150)])
    body = s.shape(pts)
    s.paint(body, CLOTH)
    s.paint(s.rim(body, 20, 6, 8), CLOTH_DARK, opacity=.8, inside=True)
    s.paint(s.soft(s.oval(CX, 862, 150, 58), 6), CLOTH_DARK, opacity=.95, inside=True)
    for sgn in (-1, 1):  # shoulder bands of the dungarees
        p = side(sgn)
        path = [p(104, 800), p(100, 880), p(84, 962)]
        s.paint(s.brush(path, 21), INK, inside=True)
        s.paint(s.brush(path, 16.5), DRESS, inside=True)
    bib = [(CX - 98, 946), (CX, 938), (CX + 98, 946), (CX + 112, 1040), (CX + 122, 1160), (CX - 122, 1160), (CX - 112, 1040)]
    m = s.poly(spline(bib[:3]) + spline(bib[2:5]) + spline(bib[5:] + bib[:1]))
    s.paint(m, DRESS)
    s.paint(s.rim(m, 18, 0, 8), DRESS_DARK, opacity=.6, inside=True)
    outline(s, spline(bib[5:] + bib[:1])[:-1] + spline(bib[:3])[:-1] + spline(bib[2:5]), closed=False)
    stitches(s, [(CX - 86, 962), (CX, 955), (CX + 88, 962)], DRESS_LIGHT, 11, 9, 4)
    outline(s, pts)
    for sgn in (-1, 1):  # buttons
        x, y = CX + sgn * 82, 962
        s.paint(s.oval(x, y, 21, 21), INK)
        s.paint(s.oval(x, y, 16.5, 16.5), CLOTH)
        s.paint(ImageChops.subtract(s.oval(x, y, 16.5, 16.5), s.oval(x - 2.5, y - 2.5, 15, 15)), CLOTH_DARK)
        for k in (-1, 1):
            s.paint(s.oval(x + k * 5, y + k * 2, 2.9, 2.9), INK)
    keep('torso', s)


HEM = [(246, 1334), (196, 1358), (132, 1346), (66, 1366), (0, 1354), (-66, 1366), (-132, 1346), (-196, 1358), (-246, 1334)]


def skirt():
    s = sheet(430, 1220, 970, 1400)
    pts = both([(0, 1246), (150, 1250), (186, 1296), (206, 1326), (110, 1340), (0, 1334)])
    s.paint(s.shape(pts), '#a04a28')
    outline(s, pts)
    keep('skirt_back', s)

    s = sheet(420, 1050, 980, 1410)
    right = spline([(CX + 128, 1078), (CX + 150, 1150), (CX + 198, 1250), (CX + 246, 1334)])
    left = [(2 * CX - x, y) for x, y in reversed(right)]
    hem = spline([(CX + dx, y) for dx, y in HEM])
    pts = right[:-1] + hem[:-1] + left
    body = s.poly(pts)
    s.paint(body, DRESS)
    s.paint(s.rim(body, 24, 0, 12), DRESS_DARK, opacity=.7, inside=True)
    for x0, x1, x2 in ((-86, -128, -170), (-34, -52, -66), (30, 46, 58), (84, 128, 172)):  # folds
        a, b = (CX + x0, 1112), (CX + x2, 1346)
        s.paint(s.soft(s.poly([a, (CX + x2 + 6, 1370), (CX + x2 + 44, 1370)]), 5), DRESS_DARK, opacity=.75, inside=True)
        s.ink([a, (CX + x1, 1240), b], [1.5, 4.5, 4.5], DRESS_DARK, body)
    trim = [(x, y - 30) for x, y in hem]
    s.paint(s.brush(trim, 9.5, False), DRESS_DARK, clip=body)
    s.paint(s.brush([(x, y - 1) for x, y in trim], 7, False), CLOTH, clip=body)
    stitches(s, [(x, y - 14) for x, y in hem], DRESS_LIGHT, 11, 9, 3.6, body)
    # patch sewn on
    c, d = math.cos(.13), math.sin(.13)
    q = lambda u, v: (CX + 104 + u * c - v * d, 1222 + u * d + v * c)
    patch = s.poly([q(-36, -34), q(34, -36), q(37, 35), q(-34, 36)])
    s.paint(patch, TEAL)
    s.paint(s.rim(patch, 9, 9, 3), TEAL_DARK, opacity=.7)
    for k in range(4):
        for u, v, du, dv in ((-28 + k * 19, -35, 0, 15), (-28 + k * 19, 35, 0, 15), (-35, -28 + k * 19, 15, 0), (35, -28 + k * 19, 15, 0)):
            s.ink([q(u - du / 2, v - dv / 2), q(u + du / 2, v + dv / 2)], 4, CLOTH, smooth=False)
    # waistband
    band = s.brush([(CX - 126, 1088), (CX, 1096), (CX + 126, 1088)], 17)
    band = ImageChops.multiply(band, body)
    s.paint(ImageChops.multiply(s.brush([(CX - 126, 1092), (CX, 1101), (CX + 126, 1092)], 19), body), DRESS_DARK)
    s.paint(band, DRESS_LIGHT)
    stitches(s, [(CX - 116, 1089), (CX, 1097), (CX + 116, 1089)], DRESS_DARK, 11, 9, 3.6)
    outline(s, right, closed=False)
    outline(s, hem, 6, closed=False)
    outline(s, left, closed=False)
    outline(s, [(CX - 128, 1078), (CX, 1082), (CX + 128, 1078)], closed=False)
    keep('skirt', s)


def leg(sgn):
    p = side(sgn)
    s = sheet(530, 1180, 870, 1780)
    path, radii = [p(68, 1236), p(72, 1360), p(76, 1482), p(80, 1610), p(82, 1716)], [44, 44, 41, 38, 33]
    s.paint(s.brush(path, radii, grow=LINE), INK)
    body = s.brush(path, radii)
    s.paint(body, SKIN)
    s.paint(s.rim(body, 13, 0, 5), SKIN_DARK, opacity=.85)
    s.paint(s.soft(s.oval(CX + sgn * 72, 1330, 80, 74), 6), SKIN_DARK, clip=body, opacity=.95)
    x = CX + sgn * 76  # the seam of the knee
    s.ink(arc((x - 40, 1478), (x, 1490), (x + 40, 1478)), [2, 3.6, 3.6, 2], SKIN_LINE, body)
    for k in range(-2, 3):
        y = 1489 - k * k * 2.2
        s.ink([(x + k * 14, y - 8), (x + k * 14, y + 8)], [2.5, 3.6, 2.5], SKIN_LINE, body)
    keep(f'leg.{tag(sgn)}', s)

    s = sheet(530, 1640, 870, 1880)
    q = lambda u, y: (CX + sgn * (82 + u), y)
    pts = [q(-42, 1694), q(42, 1694), q(46, 1756), q(70, 1794), q(78, 1832), q(62, 1854), q(0, 1857), q(-52, 1854), q(-66, 1832), q(-58, 1794), q(-45, 1756)]
    body = s.shape(pts)
    s.paint(body, BOOT)
    s.paint(s.rim(body, 16, 10, 6), BOOT_DARK, opacity=.8, inside=True)
    s.paint(s.soft(s.oval(CX + sgn * 84 - 20, 1806, 26, 11, -.25), 3), BOOT_LIGHT, opacity=.95, inside=True)
    s.ink(arc(q(-60, 1812), q(4, 1782), q(72, 1812)), [2, 4.5, 2], BOOT_DARK, body)
    s.paint(s.poly([q(-90, 1839), q(0, 1843), q(100, 1839), q(100, 1880), q(-90, 1880)]), '#4f2c22', clip=body)
    for k in range(3):  # laces
        y = 1722 + k * 19
        s.ink([q(-20, y), q(20, y + 13)], [4, 5.5, 4], CLOTH, smooth=False)
        s.ink([q(20, y), q(-20, y + 13)], [4, 5.5, 4], CLOTH, smooth=False)
    outline(s, pts)
    cuff = [q(-34, 1690), q(0, 1695), q(34, 1690)]
    s.paint(s.brush(cuff, 24 + LINE * .9), INK)
    m = s.brush(cuff, 24)
    s.paint(m, TEAL)
    s.paint(s.rim(m, 10, 8, 4), TEAL_DARK, opacity=.7)
    for k in range(-4, 5):
        s.ink([q(k * 12, 1668 - abs(k)), q(k * 12.5, 1717 - abs(k))], [2, 3.4, 2], TEAL_DARK, m)
    keep(f'boot.{tag(sgn)}', s)


def scarf():
    s = sheet(520, 700, 880, 850)
    m = s.oval(CX, 776, 164, 58)
    s.paint(s.oval(CX, 776, 169, 63), INK)
    s.paint(m, TEAL_DARK)
    keep('scarf_back', s)

    s = sheet(490, 710, 910, 930)
    pts = [(560, 738), (524, 782), (548, 846), (622, 890), (700, 902), (778, 890), (852, 846), (876, 782), (840, 738), (770, 752), (700, 757), (630, 752)]
    body = s.shape(pts)
    s.paint(body, TEAL)
    s.paint(s.rim(body, 14, 22, 9), TEAL_DARK, opacity=.75, inside=True)
    knit(s, body, [(536, 806), (606, 860), (700, 876), (794, 860), (864, 806)], (-16, 6), 22, TEAL_DARK)
    knit(s, body, [(540, 760), (610, 806), (700, 822), (790, 806), (860, 760)], (-22, 0), 22, TEAL_DARK)
    s.paint(s.soft(s.brush([(528, 800), (608, 844), (700, 858), (792, 844), (872, 800)], 6), 3), TEAL_DARK, opacity=.9, inside=True)
    s.ink([(526, 790), (606, 834), (700, 848), (794, 834), (874, 790)], [4, 5, 5, 4], INK, body)
    s.ink([(552, 772), (600, 802), (650, 817)], [2, 6, 2], TEAL_LIGHT, body, .9)
    s.ink([(560, 838), (610, 866), (652, 878)], [2, 6, 2], TEAL_LIGHT, body, .8)
    s.paint(s.soft(s.oval(CX, 742, 142, 34), 6), '#175f66', opacity=.9, inside=True)
    outline(s, pts)
    keep('scarf', s)

    def tail(name, path, width, dark=False):
        s = sheet(490, 830, 760, 1280)
        marks = resample(spline(path), 4)
        edge = lambda k: [(x - ty * k * width / 2, y + tx * k * width / 2) for x, y, tx, ty, _ in marks]
        ex, ey, tx, ty, _ = marks[-1]
        for i in range(6):  # fringe
            u = (i - 2.5) / 2.5 * (width / 2 - 7)
            a, b = (ex - ty * u - tx * 8, ey + tx * u - ty * 8), (ex - ty * u * 1.12 + tx * (34 + 5 * (i % 2)), ey + tx * u * 1.12 + ty * (34 + 5 * (i % 2)))
            s.paint(s.brush([a, b], 5.4, False, grow=4), INK)
            s.paint(s.brush([a, b], 5.4, False), TEAL_LIGHT if i % 2 else TEAL)
        pts = edge(-1) + edge(1)[::-1]
        body = s.poly(pts)
        s.paint(body, TEAL)
        cut = [m for m in marks if m[4] > .60]
        for t0, t1 in ((.66, .74), (.80, .88)):  # stripes
            m = [q for q in cut if t0 <= q[4] <= t1]
            s.paint(s.poly([(x - ty * width, y + tx * width) for x, y, tx, ty, _ in m] + [(x + ty * width, y - tx * width) for x, y, tx, ty, _ in m[::-1]]), CLOTH, clip=body)
        s.paint(s.rim(body, 14, 4, 6), TEAL_DARK, opacity=.65, inside=True)
        knit(s, body, path, (-22, 0, 22), 21, TEAL_DARK, opacity=.45)
        if dark:
            s.paint(body, TEAL_DARK, opacity=.4)
        outline(s, pts + pts[:1], closed=False)
        keep(name, s)
    tail('scarf_tail.2', [(626, 870), (642, 950), (652, 1030), (650, 1092)], 72, True)
    tail('scarf_tail.1', [(600, 868), (582, 960), (572, 1060), (578, 1150)], 78)

    s = sheet(540, 810, 690, 940)
    m = s.shape([(574, 846), (612, 836), (650, 850), (652, 890), (618, 908), (578, 898)])
    s.paint(m, TEAL)
    s.paint(s.rim(m, 10, 12, 4), TEAL_DARK, opacity=.8, inside=True)
    knit(s, m, [(570, 872), (612, 870), (660, 874)], (-18, 6), 20, TEAL_DARK)
    s.ink([(586, 856), (610, 850), (632, 856)], [2, 6, 2], TEAL_LIGHT, m, .9)
    outline(s, [(574, 846), (612, 836), (650, 850), (652, 890), (618, 908), (578, 898)])
    keep('scarf_knot', s)


# ------------------------------------------------------------------ arms

HANDS = {  # fingers as strokes: x towards the thumb, y from the wrist to the tip
    'relaxed': dict(palm=(0, 38, 29, 35), fingers=[([(-19, 50), (-21, 86)], 11), ([(-3, 56), (-3, 98)], 12), ([(13, 52), (15, 92)], 11.5)], thumb=([(20, 20), (36, 44), (36, 64)], 10.5)),
    'flat': dict(palm=(0, 38, 30, 35), fingers=[([(-20, 50), (-23, 88)], 11.5), ([(-3, 56), (-3, 100)], 12), ([(14, 52), (18, 94)], 12)], thumb=None),
    'open': dict(palm=(0, 46, 35, 39), fingers=[([(-23, 66), (-36, 114)], 12.5), ([(-1, 74), (-3, 132)], 13.5), ([(20, 68), (32, 120)], 13)], thumb=([(26, 36), (54, 56), (66, 78)], 13)),
    'point': dict(palm=(0, 42, 32, 36), fingers=[([(14, 56), (17, 132)], 12.5), ([(-24, 58), (-25, 74)], 12.5), ([(-5, 64), (-5, 84)], 13.5)], thumb=([(27, 26), (24, 54), (6, 66)], 11.5)),
}


def hand(s, wrist, tip, kind, thumb):
    """thumb = +1/-1: side of the thumb, seen with the fingers pointing down the picture."""
    k = HANDS[kind]
    a = math.atan2(tip[1] - wrist[1], tip[0] - wrist[0]) - math.pi / 2
    c, d = math.cos(a), math.sin(a)
    at = lambda u, v: (wrist[0] + thumb * u * c - v * d, wrist[1] + thumb * u * d + v * c)
    ox, oy, rx, ry = k['palm']
    root = [at(0, -30), at(0, 24)]
    palm = lambda g=0: ImageChops.lighter(s.oval(*at(ox, oy), rx + g, ry + g, a), s.brush(root, 23 + g, False))
    s.paint(palm(LINE), INK)
    for pts, r in k['fingers']:
        path = [at(*q) for q in pts]
        s.paint(s.brush(path, r, grow=LINE), INK)
        m = s.brush(path, r)
        s.paint(m, SKIN)
        s.paint(s.rim(m, 6, 3, 2), SKIN_DARK, opacity=.7)
    m = palm()
    s.paint(m, SKIN)
    s.paint(s.rim(m, 10, 6, 4), SKIN_DARK, opacity=.6)
    if kind == 'point':  # the folded fingers show their knuckles over the palm
        for pts, r in k['fingers'][1:]:
            path = [at(*q) for q in pts]
            s.ink([at(pts[0][0] - r, pts[0][1] - 4), at(pts[0][0], pts[0][1] - r - 3), at(pts[0][0] + r, pts[0][1] - 4)], [2, 4, 2], SKIN_LINE)
    if k['thumb']:
        pts, r = k['thumb']
        path = [at(*q) for q in pts]
        s.paint(s.brush(path, r, grow=LINE), INK)
        m2 = s.brush(path, r)
        if kind != 'point':
            s.paint(ImageChops.multiply(s.brush([at(ox, oy), at(ox + 1, oy)], min(rx, ry) - 1), m2), SKIN)
        s.paint(m2, SKIN)
        s.paint(s.rim(m2, 5, 3, 2), SKIN_DARK, opacity=.6)
        if kind != 'point':  # melt the root of the thumb into the palm
            s.paint(s.oval(*at(ox + 6, oy - 4), rx - 9, ry - 10, a), SKIN)
    if kind == 'open':  # one line of the palm
        s.ink([at(17, 22), at(6, 34), at(7, 50)], [1.5, 3.4, 1.5], SKIN_LINE)


def sleeve(s, S, E, W, patch=True):
    """Whole sleeve from its three joints."""
    un = lambda a, b: ((b[0] - a[0]) / math.dist(a, b), (b[1] - a[1]) / math.dist(a, b))
    u, v = un(S, E), un(E, W)
    stop = (W[0] - v[0] * 12, W[1] - v[1] * 12)
    # the elbow is a short curve, not a corner
    path = [S, (S[0] + (E[0] - S[0]) * .55, S[1] + (E[1] - S[1]) * .55)] + arc((E[0] - u[0] * 46, E[1] - u[1] * 46), (E[0] - (u[0] - v[0]) * 9, E[1] - (u[1] - v[1]) * 9), (E[0] + v[0] * 46, E[1] + v[1] * 46), 8) + [(E[0] + (W[0] - E[0]) * .62, E[1] + (W[1] - E[1]) * .62), stop]
    radii = [43, 51, 52, 48, 46, 47, 50, 52, 47, 38]
    path = spline(path)
    s.paint(s.brush(path, radii, False, grow=LINE), INK)
    body = s.brush(path, radii, False)
    s.paint(body, CLOTH)
    s.paint(s.rim(body, 15, 8, 6), CLOTH_DARK, opacity=.9)
    bend = math.acos(max(-1, min(1, u[0] * v[0] + u[1] * v[1])))
    m = (u[0] - v[0], u[1] - v[1])  # towards the outside of the elbow
    m = (m[0] / math.hypot(*m), m[1] / math.hypot(*m))
    # creases are born ON the inner edge of the elbow and die inside the sleeve
    depth = 47 / math.cos(bend / 2) + 4
    root = (E[0] - m[0] * depth, E[1] - m[1] * depth)
    if bend > .5:
        for a, l in ((-.42, 40), (.12, 54), (.62, 34)):
            a += math.atan2(m[1], m[0])
            s.ink([root, (root[0] + math.cos(a) * l * .55, root[1] + math.sin(a) * l * .55 + 2), (root[0] + math.cos(a + .1) * l, root[1] + math.sin(a + .1) * l)], [6, 4, 1], CLOTH_LINE, body)
    else:
        for along, l in ((-17, 25), (8, 34)):
            x, y = root[0] + v[0] * along, root[1] + v[1] * along
            s.ink([(x, y), (x + m[0] * l * .6 + v[0] * 5, y + m[1] * l * .6 + v[1] * 5), (x + m[0] * l + v[0] * 5, y + m[1] * l + v[1] * 5)], [5, 3.4, 1], CLOTH_LINE, body)
    if patch:
        px, py = E[0] + m[0] * 17, E[1] + m[1] * 17
        a = math.atan2(u[1] + v[1], u[0] + v[0]) if bend < 2.4 else math.atan2(m[1], m[0]) + math.pi / 2
        area = ImageChops.multiply(s.oval(px, py, 34, 25, a), body)
        s.paint(ImageChops.multiply(s.oval(px, py, 37.5, 28.5, a), body), TEAL_DARK)
        s.paint(area, TEAL)
        s.paint(s.rim(area, 7, 6, 3), TEAL_DARK, opacity=.6)
        for k in range(10):
            b = k * math.tau / 10
            c, d = math.cos(b), math.sin(b)
            at = lambda q: (px + 34 * q * c * math.cos(a) - 25 * q * d * math.sin(a), py + 34 * q * c * math.sin(a) + 25 * q * d * math.cos(a))
            s.ink([at(.82), at(1.2)], 3.6, CLOTH, body, smooth=False)
    for k in (-.5, 0, .5):  # gathers above the cuff
        q = (W[0] - v[0] * 18 - v[1] * k * 52, W[1] - v[1] * 18 + v[0] * k * 52)
        s.ink([q, (q[0] - v[0] * 26 - v[1] * k * 10, q[1] - v[1] * 26 + v[0] * k * 10)], [4.5, 1.2], CLOTH_LINE, body, smooth=False)
    # cuff
    c0 = [(W[0] - v[1] * k * 25, W[1] + v[0] * k * 25) for k in (-1, 1)]
    s.paint(s.brush(c0, 15 + LINE * .9, False), INK)
    cuff = s.brush(c0, 15, False)
    s.paint(cuff, DRESS)
    s.paint(s.rim(cuff, 8, 7, 3), DRESS_DARK, opacity=.8)
    s.ink([(c0[0][0] - 4, c0[0][1] - 5), ((c0[0][0] + c0[1][0]) / 2 - 4, (c0[0][1] + c0[1][1]) / 2 - 5)], [2, 5, 2], DRESS_LIGHT, cuff, smooth=False)


ARM = [(158, 874), (232, 1082), (262, 1272), (268, 1372)]  # shoulder, elbow, wrist, fingertip (dx, y)
RAISED = {
    'wave': dict(sgn=1, joints=[(158, 874), (310, 1036), (374, 854), (398, 726)], hand='open', thumb=1),
    'point': dict(sgn=1, joints=[(158, 874), (304, 1040), (420, 888), (506, 790)], hand='point', thumb=1),
    'hip': dict(sgn=-1, joints=[(158, 874), (334, 1006), (186, 1128), (104, 1156)], hand='flat', thumb=1),
}


def arms():
    for sgn in (-1, 1):
        S, E, Wr, T = [(CX + sgn * x, y) for x, y in ARM]
        s = sheet(*((360, 800, 640, 1330) if sgn < 0 else (760, 800, 1040, 1330)))
        sleeve(s, S, E, Wr)
        keep(f'arm.{tag(sgn)}', s)
        s = sheet(*((360, 1220, 500, 1420) if sgn < 0 else (900, 1220, 1040, 1420)))
        hand(s, Wr, T, 'relaxed', 1 if sgn > 0 else -1)
        keep(f'hand.{tag(sgn)}', s)
    for name, g in RAISED.items():
        sgn = g['sgn']
        S, E, Wr, T = [(CX + sgn * x, y) for x, y in g['joints']]
        s = sheet(*((300, 780, 720, 1240) if sgn < 0 else (760, 660, 1300, 1140)))
        hand(s, Wr, T, g['hand'], g['thumb'])
        sleeve(s, S, E, Wr)
        keep(f'arm_{name}.{tag(sgn)}', s)


# ------------------------------------------------------------------ out

ORDER = ['hair_back', 'lock_back.L', 'lock_back.R', 'skirt_back', 'leg.L', 'leg.R', 'boot.L', 'boot.R', 'scarf_back', 'neck', 'torso', 'skirt',
         'hand.L', 'hand.R', 'arm.L', 'arm.R', 'scarf_tail.2', 'scarf_tail.1', 'scarf', 'scarf_knot', 'face', 'blush', 'nose', 'mouth_rest', 'hair_shadow']
ORDER += [f'{n}.{t}' for n in ('eye_white', 'iris', 'shine', 'lower', 'lash') for t in 'LR']
ORDER += ['lock_front.L', 'lock_front.R', 'hair_front', 'brow.L', 'brow.R', 'needles', 'curl', 'yarn_ball']


def preview(path, swap=None, bg='#dfeeee'):
    page = Image.new('RGBA', (W, H), bg)
    order = [n for n in ORDER if not (swap and n in swap[0])]
    if swap:
        order[order.index('scarf'):0] = swap[1]
    for name in order:
        if name in LAYERS:
            im, at = LAYERS[name]
            page.alpha_composite(im, at)
    page.save(path)


PARTS = {'face': draw_face, 'eyes': lambda: [eye(k) for k in (-1, 1)], 'mouths': mouths, 'fringe': hair_front, 'locks': lambda: [locks(k) for k in (-1, 1)],
         'back': hair_back, 'ball': yarn_ball, 'torso': torso, 'skirt': skirt, 'legs': lambda: [leg(k) for k in (-1, 1)], 'scarf': scarf, 'arms': arms}


def draw(name):
    LAYERS.clear()
    PARTS[name]()
    return dict(LAYERS)


def export(done, here=Path(__file__).resolve().parent.parent):
    """Trimmed PNGs, plus `at` and `size` of each layer inside character.json."""
    (here / 'layers').mkdir(exist_ok=True)
    for name, (image, _) in done.items():
        image.save(here / 'layers' / f'{name}.png', optimize=True)
    rig = here / 'character.json'
    if rig.exists():
        data = json.loads(rig.read_text('utf-8'))
        for layer in data['layers']:
            for part in (layer, layer.get('turned', {})):
                name = Path(part.get('image', '')).stem
                if name in done:
                    part['at'], part['size'] = list(done[name][1]), list(done[name][0].size)
        for gesture in data.get('gestures', {}).values():
            for part in gesture['arms'].values():
                name = Path(part['image']).stem
                if name in done:
                    part['at'], part['size'] = list(done[name][1]), list(done[name][0].size)
        rig.write_text(pretty(data) + '\n', 'utf-8')


def pretty(value, pad=''):
    """JSON with short things on one line: the file stays easy to read and to edit by hand."""
    line = json.dumps(value, ensure_ascii=False)
    if not isinstance(value, (dict, list)) or len(line) + len(pad) < 150:
        return line
    inner = pad + '  '
    if isinstance(value, dict):
        items = [f'{inner}{json.dumps(k, ensure_ascii=False)}: {pretty(v, inner)}' for k, v in value.items()]
        return '{\n' + ',\n'.join(items) + f'\n{pad}}}'
    return '[\n' + ',\n'.join(inner + pretty(v, inner) for v in value) + f'\n{pad}]'


if __name__ == '__main__':
    option = lambda name: sys.argv[sys.argv.index(name) + 1] if name in sys.argv else ''
    names = option('--only').split(',') if option('--only') else list(PARTS)
    done = {}
    with Pool(4) as pool:
        for part in pool.map(draw, names, chunksize=1):
            done.update(part)
    LAYERS.update(done)
    if option('--preview'):
        out = option('--preview')
        preview(out)
        preview(out.replace('.png', '_g.png'), (['arm.R', 'hand.R', 'arm.L', 'hand.L'], ['arm_wave.R', 'arm_hip.L']))
        preview(out.replace('.png', '_h.png'), (['arm.R', 'hand.R'], ['arm_point.R']))
    elif option('--canvas'):
        folder = Path(option('--canvas'))
        folder.mkdir(parents=True, exist_ok=True)
        for name, (image, at) in done.items():
            page = Image.new('RGBA', (W, H))
            page.paste(image, at)
            page.save(folder / f'{name}.png')
    else:
        export(done)
