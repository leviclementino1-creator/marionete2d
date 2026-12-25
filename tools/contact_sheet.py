"""Põe os quadros de um movimento lado a lado, para comparar.

    python tools/contact_sheet.py video.mp4 folha.png --start 2 --seconds 1.5 --frames 12
    python tools/contact_sheet.py pasta_de_quadros/ folha.png
    python tools/contact_sheet.py referencia.gif folha.png --compare meu_video.mp4    (uma linha embaixo da outra)
Vídeo precisa do ffmpeg instalado; pasta de imagens e GIF não precisam de nada.
"""
import argparse
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageSequence

IMAGES = {'.png', '.jpg', '.jpeg', '.webp', '.bmp'}


def pick(items, n):
    """n items spread from the first to the last."""
    return items if len(items) <= n else [items[round(i * (len(items) - 1) / (n - 1))] for i in range(n)]


def load(source, n, start, seconds):
    source = Path(source)
    if not source.exists():
        raise SystemExit(f'Não achei {source}')
    if source.is_dir():
        files = sorted(f for f in source.iterdir() if f.suffix.lower() in IMAGES)
        return [(f.stem, Image.open(f).convert('RGBA')) for f in pick(files, n)]
    if source.suffix.lower() in {'.gif', '.webp'}:
        return [(f'{i}', f) for i, f in pick([(i, f.convert('RGBA')) for i, f in enumerate(ImageSequence.Iterator(Image.open(source)))], n)]
    if not shutil.which('ffmpeg'):
        raise SystemExit('Para ler vídeo é preciso ter o ffmpeg instalado. Sem ele, exporte os quadros para uma pasta.')
    with tempfile.TemporaryDirectory() as folder:
        rate = n / seconds
        subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(start), '-t', str(seconds), '-i', str(source), '-vf', f'fps={rate}', '-frames:v', str(n), f'{folder}/%04d.png'], check=True)
        return [(f'{start + i / rate:.2f} s', Image.open(f).convert('RGBA').copy()) for i, f in enumerate(sorted(Path(folder).glob('*.png')))]


def sheet(rows, height, columns, background):
    cells, width = [], 1
    for row in rows:
        small = [(label, im.resize((max(1, round(im.width * height / im.height)), height), Image.LANCZOS)) for label, im in row]
        width = max([width] + [im.width for _, im in small])
        for i in range(0, len(small), columns):
            cells.append(small[i:i + columns])
    out = Image.new('RGB', (width * max(map(len, cells)), (height + 18) * len(cells)), background)
    pen = ImageDraw.Draw(out)
    ink = 'white' if sum(out.getpixel((0, 0))) < 380 else 'black'
    for y, row in enumerate(cells):
        for x, (label, im) in enumerate(row):
            out.paste(im, (x * width + (width - im.width) // 2, y * (height + 18) + 18), im)
            pen.text((x * width + 4, y * (height + 18) + 3), label, fill=ink)
    return out


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')  # accents in the Windows terminal
    sys.stderr.reconfigure(encoding='utf-8')
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('source'); a.add_argument('out')
    a.add_argument('--compare', help='outro vídeo, GIF ou pasta, para pôr embaixo')
    a.add_argument('--frames', type=int, default=12); a.add_argument('--start', type=float, default=0); a.add_argument('--seconds', type=float, default=1.5)
    a.add_argument('--height', type=int, default=360); a.add_argument('--columns', type=int, default=0, help='quadros por linha'); a.add_argument('--background', default='#dfeeee')
    o = a.parse_args()
    rows = [load(s, max(2, o.frames), o.start, o.seconds) for s in (o.source, o.compare) if s]
    if not all(rows):
        raise SystemExit('Nenhum quadro encontrado.')
    columns = o.columns or (o.frames if o.compare else min(6, o.frames))
    sheet(rows, o.height, columns, o.background).save(o.out)
    print(f'{sum(map(len, rows))} quadros em {o.out}')
