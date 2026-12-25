"""A tiny drawing kit on top of Pillow: smooth shapes, brush strokes, clean ink outlines.

Everything is drawn SS times bigger and averaged down, so edges come out smooth.
Coordinates are always canvas pixels of the final puppet.
"""
import math

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

SS = 4  # supersampling


def rgb(value):
    value = value.lstrip('#')
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4))


def mix(a, b, t):
    a, b = (rgb(c) if isinstance(c, str) else c for c in (a, b))
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


def spline(points, closed=False, step=5.0):
    """Smooth curve through the points (Catmull-Rom), returned as a dense polyline."""
    p = [tuple(map(float, q)) for q in points]
    if len(p) == 2 and not closed:
        return p
    n = len(p)
    out = []
    for i in range(n if closed else n - 1):
        p1, p2 = p[i], p[(i + 1) % n]
        p0 = p[(i - 1) % n] if closed or i > 0 else (2 * p1[0] - p2[0], 2 * p1[1] - p2[1])
        p3 = p[(i + 2) % n] if closed or i + 2 < n else (2 * p2[0] - p1[0], 2 * p2[1] - p1[1])
        # centripetal knots: no loops or cusps when the points are uneven
        d = [max(math.dist(a, b), 1e-6) ** .5 for a, b in ((p0, p1), (p1, p2), (p2, p3))]
        t1, t2, t3 = d[0], d[0] + d[1], d[0] + d[1] + d[2]
        count = max(2, int(math.dist(p1, p2) / step) + 1)
        for k in range(count):
            t = t1 + (t2 - t1) * k / count
            point = []
            for axis in (0, 1):
                a1 = (t1 - t) / t1 * p0[axis] + t / t1 * p1[axis]
                a2 = (t2 - t) / (t2 - t1) * p1[axis] + (t - t1) / (t2 - t1) * p2[axis]
                a3 = (t3 - t) / (t3 - t2) * p2[axis] + (t - t2) / (t3 - t2) * p3[axis]
                b1 = (t2 - t) / t2 * a1 + t / t2 * a2
                b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3
                point.append((t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2)
            out.append(tuple(point))
    if not closed:
        out.append(p[-1])
    return out


def arc(a, b, c, count=24):
    """One clean curve through three points (no corner in the middle)."""
    q = [2 * b[i] - (a[i] + c[i]) / 2 for i in (0, 1)]
    out = []
    for k in range(count + 1):
        t = k / count
        out.append(tuple((1 - t) ** 2 * a[i] + 2 * t * (1 - t) * q[i] + t * t * c[i] for i in (0, 1)))
    return out


def resample(path, step):
    """Points at equal distance along a polyline, with tangent and position 0..1."""
    lengths = [0.0]
    for a, b in zip(path, path[1:]):
        lengths.append(lengths[-1] + math.dist(a, b))
    total = lengths[-1] or 1e-6
    count = max(1, int(total / step))
    out, j = [], 0
    for i in range(count + 1):
        s = total * i / count
        while j < len(path) - 2 and lengths[j + 1] < s:
            j += 1
        a, b = path[j], path[j + 1]
        span = lengths[j + 1] - lengths[j] or 1e-6
        t = (s - lengths[j]) / span
        out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t,
                    (b[0] - a[0]) / span, (b[1] - a[1]) / span, s / total))
    return out


def profile(values):
    """Radius along a stroke: a number, or a list spread evenly from start to end."""
    if not isinstance(values, (list, tuple)):
        return lambda t: values
    v = [2 * values[0] - values[1], *values, 2 * values[-1] - values[-2]]

    def at(t):
        x = min(max(t, 0), 1) * (len(values) - 1)
        i = min(int(x), len(values) - 2)
        f = x - i
        a, b, c, d = v[i:i + 4]
        smooth = b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
        return max(smooth, min(b, c) * .9)
    return at


class Sheet:
    """One transparent layer that covers only its box of the canvas."""

    def __init__(self, box, ink):
        self.x0, self.y0, x1, y1 = (int(v) for v in box)
        self.size = ((x1 - self.x0) * SS, (y1 - self.y0) * SS)
        # empty pixels already carry the ink colour: soft edges never turn white
        self.color = Image.new('RGB', self.size, rgb(ink) if isinstance(ink, str) else ink)
        self.alpha = Image.new('L', self.size, 0)

    # -- masks -------------------------------------------------------------
    def _new(self):
        m = Image.new('L', self.size, 0)
        return m, ImageDraw.Draw(m)

    def _pt(self, x, y):
        return (x - self.x0) * SS, (y - self.y0) * SS

    def poly(self, points):
        m, d = self._new()
        d.polygon([self._pt(*p[:2]) for p in points], fill=255)
        return m

    def shape(self, points):
        return self.poly(spline(points, closed=True))

    def oval(self, cx, cy, rx, ry, turn=0.0):
        c, s = math.cos(turn), math.sin(turn)
        return self.poly([(cx + rx * math.cos(a) * c - ry * math.sin(a) * s,
                           cy + rx * math.cos(a) * s + ry * math.sin(a) * c)
                          for a in (i * math.tau / 160 for i in range(160))])

    def brush(self, points, radius, smooth=True, grow=0.0):
        """Union of circles along a path: round ends, any thickness, no spikes at bends."""
        path = spline(points) if smooth else [tuple(map(float, p)) for p in points]
        r = profile(radius)
        m, d = self._new()
        thin = min(r(k / 20) for k in range(21)) + grow
        for x, y, _, _, t in resample(path, min(max(thin * .08, .4), 1.5)):
            q = (r(t) + grow) * SS
            if q > 0:
                X, Y = self._pt(x, y)
                d.ellipse((X - q, Y - q, X + q, Y + q), fill=255)
        return m

    # -- paint -------------------------------------------------------------
    def _over(self, color, mask, inside):
        if inside:
            weight = ImageChops.multiply(mask, self.alpha)
        else:  # soft paint on empty paper keeps its own colour instead of mixing with the ink
            m, a = np.asarray(mask, np.float32) / 255, np.asarray(self.alpha, np.float32) / 255
            total = m + a * (1 - m)
            weight = Image.fromarray((np.divide(m, total, out=np.zeros_like(m), where=total > 0) * 255 + .5).astype('uint8'))
            self.alpha = Image.fromarray((total * 255 + .5).astype('uint8'))
        self.color.paste(color, (0, 0), weight)

    def paint(self, mask, color, clip=None, opacity=1.0, inside=False):
        """Fill a mask. `inside` paints only over what already exists on the layer."""
        if clip is not None:
            mask = ImageChops.multiply(mask, clip)
        if opacity < 1:
            mask = mask.point(lambda v: int(v * opacity))
        self._over(rgb(color) if isinstance(color, str) else color, mask, inside)
        return mask

    def fade(self, mask, top, bottom, y0, y1, opacity=1.0, inside=False):
        """Fill a mask with a vertical gradient."""
        ys = (np.arange(self.size[1]) / SS + self.y0 - y0) / (y1 - y0)
        t = np.clip(ys, 0, 1)[:, None, None]
        a = np.array(rgb(top) if isinstance(top, str) else top, float)
        b = np.array(rgb(bottom) if isinstance(bottom, str) else bottom, float)
        column = (a + (b - a) * t).astype('uint8')
        image = Image.fromarray(np.repeat(column, self.size[0], axis=1))
        if opacity < 1:
            mask = mask.point(lambda v: int(v * opacity))
        self._over(image, mask, inside)

    def soft(self, mask, radius):
        """Blurred copy of a mask, for gentle shade."""
        small = mask.reduce(4)
        small = small.filter(ImageFilter.GaussianBlur(radius * SS / 4))
        return small.resize(mask.size, Image.BILINEAR)

    def shifted(self, mask, dx, dy):
        out = Image.new('L', self.size, 0)
        out.paste(mask, (round(dx * SS), round(dy * SS)))
        return out

    def rim(self, mask, dx, dy, blur=0.0):
        """The side of a mask that faces away from the light (light comes from -dx, -dy)."""
        m = ImageChops.subtract(mask, self.shifted(mask, -dx, -dy))
        return ImageChops.multiply(self.soft(m, blur), mask) if blur else m

    def ink(self, points, width, color, clip=None, opacity=1.0, smooth=True, inside=False):
        """A pen line. width = one number or a list (thin, thick, thin...)."""
        width = [w / 2 for w in width] if isinstance(width, (list, tuple)) else width / 2
        return self.paint(self.brush(points, width, smooth), color, clip, opacity, inside)

    # -- out ---------------------------------------------------------------
    def finish(self):
        """Average down (with alpha taken into account), trim, and say where it goes."""
        a = np.asarray(self.alpha, np.float32) / 255
        c = np.asarray(self.color, np.float32) * a[..., None]
        h, w = self.size[1] // SS, self.size[0] // SS
        a = a.reshape(h, SS, w, SS).mean((1, 3))
        c = c.reshape(h, SS, w, SS, 3).mean((1, 3))
        base = np.asarray(self.color.reduce(SS), np.float32)
        with np.errstate(invalid='ignore', divide='ignore'):
            c = np.where(a[..., None] > 1e-4, c / np.maximum(a[..., None], 1e-4), base)
        out = np.dstack([np.clip(c, 0, 255), a * 255]).round().astype('uint8')
        rows, cols = np.where(out[..., 3].max(1) > 0)[0], np.where(out[..., 3].max(0) > 0)[0]
        y0, y1 = max(rows[0] - 2, 0), min(rows[-1] + 3, h)
        x0, x1 = max(cols[0] - 2, 0), min(cols[-1] + 3, w)
        return Image.fromarray(out[y0:y1, x0:x1], 'RGBA'), (int(self.x0 + x0), int(self.y0 + y0))
