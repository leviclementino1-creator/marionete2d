"""Procura os problemas mais comuns num personagem e explica em português.

    python tools/check_character.py meu_personagem/character.json
Termina com erro (código 1) se houver algo que impede de abrir.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter


def check(path):
    path, errors, warnings = Path(path), [], []
    try:
        data = json.loads(path.read_text('utf-8'))
    except FileNotFoundError:
        return [f'Não achei {path}.'], []
    except json.JSONDecodeError as e:
        return [f'O JSON está quebrado na linha {e.lineno}: {e.msg}. Quase sempre é uma vírgula sobrando ou faltando.'], []
    for key in ('size', 'bones', 'turn', 'layers'):
        if key not in data:
            errors.append(f'Falta "{key}" no character.json.')
    if errors:
        return errors, warnings
    bones, width, height = data['bones'], *data['size']
    for need in ('hips', 'chest', 'head'):
        if need not in bones: errors.append(f'Falta o osso "{need}".')
    for name, b in bones.items():
        if b.get('parent') and b['parent'] not in bones: errors.append(f'O osso "{name}" está preso em "{b["parent"]}", que não existe.')
        if not (0 <= b['at'][0] <= width and 0 <= b['at'][1] <= height): warnings.append(f'A junta "{name}" está fora da tela.')

    art = {}

    def picture(where, d):
        """Opens one drawing and checks what can be seen in the drawing alone."""
        file = path.parent / d['image']
        if not file.exists():
            errors.append(f'{where}: não achei a imagem {d["image"]}.')
            return None
        if file not in art:
            image = Image.open(file)
            if 'A' not in image.getbands() and 'transparency' not in image.info:
                errors.append(f'{where}: {d["image"]} não tem transparência. O fundo vai aparecer.')
            art[file] = np.asarray(image.convert('RGBA'))
            look(where, d, art[file])
        a = art[file]
        if [a.shape[1], a.shape[0]] != list(d['size']):
            errors.append(f'{where}: o JSON diz {d["size"][0]}x{d["size"][1]}, mas a imagem tem {a.shape[1]}x{a.shape[0]}.')
        return a

    def look(where, d, a):
        alpha = a[..., 3].astype(int)
        if d.get('blend') == 'multiply':
            return  # a shadow is soft on purpose
        if alpha.max() < 200:
            warnings.append(f'{where}: a imagem inteira é meio transparente.')
        full = alpha > 250
        if full.sum() < 400:
            return
        # a clean edge is 1 to 3 px wide. A wide band of half transparent pixels is a drawing that fades away.
        far = ~(np.asarray(Image.fromarray(full.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(9))) > 0)
        fade = (alpha > 25) & (alpha < 230) & far
        if fade.sum() > max(150, full.sum() * .01):
            warnings.append(f'{where}: tem um pedaço que some em degradê ({int(fade.sum())} px). No encaixe isso vira sombra ou buraco: peça a peça opaca até a ponta.')
        # white halo: edge pixels much lighter than the line art right beside them
        edge = (alpha > 40) & (alpha < 200)
        pale = np.median(a[full][:, :3]) > 225  # an eye white has pale edges and that is fine
        if edge.sum() > 200 and not pale:
            inner = np.asarray(Image.fromarray(a[..., :3]).filter(ImageFilter.MinFilter(5))).mean(axis=2)
            halo = edge & (a[..., :3].mean(axis=2) > 235) & (inner < 120) & (alpha > 60)
            if halo.sum() > edge.sum() * .3:
                warnings.append(f'{where}: parece ter um contorno branco em volta (aparece no fundo escuro). Passe pelo cut_sheet.py com --whole.')

    names = set()
    for l in data['layers']:
        where = f'Camada "{l["name"]}"'
        if l['name'] in names: errors.append(f'{where}: nome repetido.')
        names.add(l['name'])
        a = picture(where, l)
        for b in [l.get('bone', 'chest')] if isinstance(l.get('bone', 'chest'), str) else l['bone']:
            if b not in bones: errors.append(f'{where}: o osso "{b}" não existe.')
        t = l.get('turned')
        for d in ([t] if t and 'image' in t else [t[s] for s in 'LR' if t and s in t]): picture(f'{where} (3/4)', d)
        if a is not None and l.get('chain', {}).get('path'):
            x, y = l['chain']['path'][0]
            if not near(a, l, x, y, 30): warnings.append(f'{where}: a raiz do balanço ({x}, {y}) está fora do desenho. A mecha vai girar em volta do vazio.')
    for l in data['layers']:
        for m in [l['mask']] if isinstance(l.get('mask'), str) else l.get('mask', []):
            if m not in names: errors.append(f'Camada "{l["name"]}": a máscara "{m}" não existe.')

    def need(where, name):
        if name not in names: errors.append(f'{where}: a camada "{name}" não existe.')
    for side, eye in data.get('eyes', {}).items():
        if side != 'travel':
            if 'white' not in eye: errors.append(f'Olho {side}: falta "white", o branco do olho.')
            if 'closed' not in eye: warnings.append(f'Olho {side}: sem desenho de olho fechado, ele some no meio da piscada.')
            for part, n in eye.items(): need(f'Olho {side}, {part}', n)
    m = data.get('mouth', {})
    for group in ('rest', 'small', 'mid', 'big'):
        for n in [m[group]] if isinstance(m.get(group), str) else m.get(group, []): need(f'Boca, {group}', n)
    for name, e in data.get('expressions', {}).items():
        if 'mouth' in e: need(f'Expressão "{name}"', e['mouth'])
        for n in e.get('show', {}): need(f'Expressão "{name}"', n)
        if e.get('eyes') == 'happy' and not all('happy' in v for k, v in data.get('eyes', {}).items() if k != 'travel'): errors.append(f'Expressão "{name}": pede o olho "happy", mas ele não foi desenhado.')

    by_name = {l['name']: l for l in data['layers']}
    for side, arm in data.get('arms', {}).items():
        for n in arm['layers']: need(f'Braço {side}', n)
        for b in arm['bones']:
            if b not in bones: errors.append(f'Braço {side}: o osso "{b}" não existe.')
        for b in arm['bones'][:2]:
            l = by_name.get(arm['layers'][0])
            if l and b in bones and (path.parent / l['image']) in art and not near(art[path.parent / l['image']], l, *bones[b]['at'], 12):
                warnings.append(f'Braço {side}: a junta "{b}" está fora do desenho do braço. Ele vai dobrar no lugar errado.')
    for name, g in data.get('gestures', {}).items():
        for side, d in g['arms'].items():
            where = f'Gesto "{name}" ({side})'
            if side not in data.get('arms', {}):
                errors.append(f'{where}: não existe braço {side} parado para trocar.')
                continue
            a = picture(where, d)
            if len(d.get('joints', [])) != 4:
                errors.append(f'{where}: "joints" precisa de 4 pontos: ombro, cotovelo, punho e ponta da mão.')
                continue
            if a is None or d.get('mirror'): continue
            for label, (x, y) in zip(('ombro', 'cotovelo', 'punho'), d['joints']):
                if not near(a, d, x, y, 12): warnings.append(f'{where}: o {label} ({x}, {y}) está fora do desenho.')
            rest = data['arms'][side]
            s0, s1 = bones[rest['bones'][0]]['at'], d['joints'][0]
            if np.hypot(s0[0] - s1[0], s0[1] - s1[1]) > 25: warnings.append(f'{where}: o ombro do gesto está longe do ombro parado. O braço vai pular na troca.')
            l = by_name.get(rest['layers'][0])
            if l and (path.parent / l['image']) in art:
                joints = [bones[b]['at'] for b in rest['bones']]
                before, after = thickness(art[path.parent / l['image']], l, joints), thickness(a, d, d['joints'])
                if before and after and not .8 < after / before < 1.25: warnings.append(f'{where}: a manga tem {after:.0f} px de grossura e a do braço parado tem {before:.0f}. A troca vai aparecer.')
    return errors, warnings


def near(a, d, x, y, reach):
    """Is there ink near this point of the canvas?"""
    x, y = int(x - d['at'][0]), int(y - d['at'][1])
    return bool((a[max(0, y - reach):max(0, y + reach + 1), max(0, x - reach):max(0, x + reach + 1), 3] > 100).any())


def thickness(a, d, joints):
    """Width of the limb in the middle of the upper arm and of the forearm."""
    out = []
    for (x0, y0), (x1, y1) in zip(joints[:2], joints[1:3]):
        n = max(1., np.hypot(x1 - x0, y1 - y0))
        px, py, steps = (x0 + x1) / 2 - d['at'][0], (y0 + y1) / 2 - d['at'][1], np.arange(-150, 151)
        xs, ys = (px - (y1 - y0) / n * steps).astype(int), (py + (x1 - x0) / n * steps).astype(int)
        inside = (xs >= 0) & (ys >= 0) & (xs < a.shape[1]) & (ys < a.shape[0])
        line = np.zeros(len(steps), bool)
        line[inside] = a[ys[inside], xs[inside], 3] > 128
        if line[150]:
            left, right = 150, 150
            while left > 0 and line[left - 1]: left -= 1
            while right < 300 and line[right + 1]: right += 1
            out.append(right - left + 1)
    return sum(out) / len(out) if out else None


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')  # accents in the Windows terminal
    sys.stderr.reconfigure(encoding='utf-8')
    if len(sys.argv) != 2 or sys.argv[1].startswith('-'):
        raise SystemExit(__doc__)
    errors, warnings = check(sys.argv[1])
    for e in errors: print('ERRO  ', e)
    for w in warnings: print('AVISO ', w)
    print('Tudo certo.' if not errors + warnings else f'{len(errors)} erro(s), {len(warnings)} aviso(s).')
    sys.exit(bool(errors))
