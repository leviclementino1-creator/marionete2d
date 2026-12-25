"""Corta uma folha de peças em PNGs separados, um por peça.

    python tools/cut_sheet.py folha.png saida/            fundo transparente ou de uma cor só
    python tools/cut_sheet.py folha.png saida/ --names olho_e olho_d boca
    python tools/cut_sheet.py camada.png saida/ --whole    não separa nem apara: só tira o fundo
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter


def background_color(rgb):
    """The colour that most of the border has, or None when the border is not one flat colour."""
    border = np.concatenate([rgb[:3].reshape(-1, 3), rgb[-3:].reshape(-1, 3), rgb[:, :3].reshape(-1, 3), rgb[:, -3:].reshape(-1, 3)])
    color = np.median(border, axis=0)
    return color if (np.abs(border - color).max(axis=1) < 24).mean() > .8 else None


def remove_background(image, tolerance):
    """RGBA floats 0..1 without the background. Edge pixels lose the background colour that was mixed in them."""
    pixels = np.asarray(image.convert('RGBA'), np.float32) / 255
    if (pixels[..., 3] < .02).mean() > .02:
        return pixels  # already transparent
    color = background_color(pixels[..., :3] * 255)
    if color is None:
        raise SystemExit('O fundo não é transparente nem de uma cor só. Peça a imagem de novo com fundo liso (magenta #FF00FF funciona bem).')
    color = color / 255
    rgb = pixels[..., :3]
    paper = np.abs(rgb - color).max(axis=2) < tolerance / 255
    around = lambda mask, px: np.asarray(Image.fromarray(mask.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(px * 2 + 1))) > 0
    edge = around(paper, 3) & ~paper       # only the border may be half transparent: the inside is never pierced
    ink = spread(rgb, ~paper & ~edge, 40, edge)   # the clean colour just inside, carried out to the border
    thin = ink.sum(axis=2) == 0            # tips too thin to have an inside keep their own colour
    ink[thin] = rgb[thin]
    # an edge pixel is a mix of paper and ink: find out how much of each, keep only the ink
    way = ink - color
    mix = ((rgb - color) * way).sum(axis=2) / np.maximum((way * way).sum(axis=2), 1e-6)
    off = np.linalg.norm(rgb - color - mix[..., None] * way, axis=2)
    out = pixels.copy()
    detail = edge & (mix > .9) | edge & (off > .2) & (mix > .6)  # a line of another colour near the border: not a mix, leave it
    soft = edge & ~detail
    out[soft, :3] = ink[soft]
    out[..., 3] = np.where(paper, 0, np.where(soft, np.clip((mix - .06) / .88, 0, 1), 1))
    return out


def spread(rgb, known, steps, wanted):
    """Grows the known colours over the wanted pixels, a pixel at a time."""
    rgb, known = rgb * known[..., None], known.astype(np.float32)
    for _ in range(steps):
        total, weight = np.zeros_like(rgb), np.zeros_like(known)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            total += np.roll(rgb * known[..., None], (dy, dx), (0, 1))
            weight += np.roll(known, (dy, dx), (0, 1))
        new = (known == 0) & (weight > 0) & wanted
        if not new.any():
            break
        rgb[new] = total[new] / weight[new][:, None]
        known[new] = 1
    return rgb


def find_parts(mask):
    """Labels the islands of a mask: runs of pixels in each row, joined with the runs above them."""
    parent, rows, above = [], [], []

    def root(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for y, line in enumerate(mask):
        edges = np.flatnonzero(np.diff(np.concatenate([[0], line.astype(np.int8), [0]])))
        current = []
        for x0, x1 in edges.reshape(-1, 2):
            me = len(parent)
            parent.append(me)
            for a0, a1, other in above:
                if a0 <= x1 and x0 <= a1:
                    parent[root(me)] = root(other)
            current.append((x0, x1, me))
            rows.append((y, x0, x1, me))
        above = current
    parts = {}
    for y, x0, x1, me in rows:
        parts.setdefault(root(me), []).append((y, x0, x1))
    return list(parts.values())


def cut(path, out, names=(), gap=8, smallest=200, tolerance=20, whole=False):
    pixels = remove_background(Image.open(path), tolerance)
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    picture = Image.fromarray((pixels * 255 + .5).astype(np.uint8), 'RGBA')
    if whole:
        picture.save(out / f'{Path(path).stem}.png')
        return [Path(path).stem]
    solid = Image.fromarray((pixels[..., 3] > .06).astype(np.uint8) * 255)
    joined = np.asarray(solid.filter(ImageFilter.MaxFilter(gap * 2 + 1))) > 0  # an eyelash near its eye belongs to it
    found = []
    for runs in find_parts(joined):
        own = np.zeros(joined.shape, bool)
        for y, x0, x1 in runs:
            own[y, x0:x1] = True
        part = np.asarray(picture).copy()
        part[~own] = 0
        ys, xs = np.nonzero(part[..., 3] > 4)
        if len(ys) >= smallest:
            found.append((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1, part))
    # reading order: line by line, left to right
    tall = np.median([f[3] - f[1] for f in found]) if found else 1
    found.sort(key=lambda f: (round((f[1] + f[3]) / 2 / max(tall, 1)), f[0]))
    index = []
    for i, (x0, y0, x1, y1, part) in enumerate(found):
        name = names[i] if i < len(names) else f'part_{i + 1:02d}'
        x0, y0, x1, y1 = max(0, x0 - 2), max(0, y0 - 2), min(part.shape[1], x1 + 2), min(part.shape[0], y1 + 2)
        Image.fromarray(part[y0:y1, x0:x1], 'RGBA').save(out / f'{name}.png')
        index.append({'name': name, 'at': [int(x0), int(y0)], 'size': [int(x1 - x0), int(y1 - y0)]})
    (out / 'parts.json').write_text(json.dumps(index, indent=1), 'utf-8')
    return [p['name'] for p in index]


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')  # accents in the Windows terminal
    sys.stderr.reconfigure(encoding='utf-8')
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('sheet'); a.add_argument('out')
    a.add_argument('--names', nargs='*', default=[], help='nomes na ordem de leitura')
    a.add_argument('--gap', type=int, default=8, help='pedaços mais perto que isso (px) são a mesma peça')
    a.add_argument('--smallest', type=int, default=200, help='ignora sujeira menor que isso (px)')
    a.add_argument('--tolerance', type=int, default=20, help='quanto a cor do fundo pode variar (0-255)')
    a.add_argument('--whole', action='store_true', help='só remove o fundo, na mesma tela')
    o = a.parse_args()
    made = cut(o.sheet, o.out, o.names, o.gap, o.smallest, o.tolerance, o.whole)
    print(f'{len(made)} peça(s) em {o.out}: ' + ', '.join(made))
