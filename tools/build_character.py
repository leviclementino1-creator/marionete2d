"""Lê uma pasta de camadas (PNGs transparentes, todos na MESMA tela) e escreve um primeiro character.json.

    python tools/build_character.py minhas_camadas/ meu_personagem/ --name "Fulano"

O nome do arquivo diz o que a camada é: face.png, hair_front.png, arm.L.png, eye_white.R.png ...
.L e .R são o lado da IMAGEM (esquerda e direita de quem olha). A lista está em docs/04-character-json.md.
As juntas saem de um chute pelo desenho. Confira no estúdio e corrija no JSON.
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

# role: (order, bone, depth in head radii)
ROLES = {
    'hair_back': (0, 'head', -.62), 'lock_back': (2, 'head', -.5), 'skirt_back': (8, 'hips', 0), 'leg': (10, 'leg', 0), 'boot': (12, 'ankle', 0),
    'scarf_back': (14, 'neck', 0), 'neck': (15, ['chest', 'neck'], 0), 'torso': (16, ['hips', 'chest'], 0), 'skirt': (18, ['hips', 'chest'], .05),
    'hand': (20, 'wrist', 0), 'arm': (21, 'arm', 0), 'scarf_tail': (23, 'chest', .28), 'scarf': (28, 'neck', .12), 'scarf_knot': (29, 'neck', .3),
    'ear': (39, 'head', -.1), 'face': (40, 'head', 0), 'hair_shadow': (41, 'head', .02), 'blush': (42, 'head', .02), 'nose': (43, 'head', .12), 'mouth': (44, 'head', .03),
    'eye_white': (45, 'head', 0), 'iris': (46, 'head', 0), 'shine': (47, 'head', 0), 'lower': (48, 'head', 0), 'lash': (49, 'head', .02), 'eye_closed': (49, 'head', .02), 'eye_happy': (49, 'head', .02),
    'lock_front': (50, 'head', .05), 'hair_front': (52, 'head', .1), 'brow': (53, 'head', .08), 'hat': (56, 'head', .04), 'accessory': (57, 'head', .04),
}
FINE = {'eye_white': 10, 'lash': 10, 'lower': 12, 'iris': 14, 'shine': 14, 'mouth': 16, 'brow': 16, 'arm': 12, 'hair_front': 22, 'face': 26}
CHAINS = {'hair_back': dict(hz=[4, 1.1], limit=.35), 'lock_back': dict(hz=[3.2, .8]), 'lock_front': dict(hz=[3.4, .95]), 'scarf_tail': dict(hz=[2.7, .9], damping=.4), 'skirt': dict(hz=[3, 1.5], damping=.45, flare=.06), 'skirt_back': dict(hz=[2.6, 1.5], flare=.03)}


def role_of(name):
    """'lock_back.L' -> lock_back, 'mouth_big' -> mouth, 'scarf_tail.2' -> scarf_tail"""
    base = name.split('.')[0]
    while base and base not in ROLES:
        base = base.rpartition('_')[0]
    return base


def middle(alpha, t0, t1, box):
    """Centre of the drawing inside a horizontal band (0 = top of the box, 1 = bottom)."""
    x0, y0, x1, y1 = box
    band = alpha[int(y0 + (y1 - y0) * t0):max(int(y0 + (y1 - y0) * t0) + 1, int(y0 + (y1 - y0) * t1)), x0:x1]
    ys, xs = np.nonzero(band > 128)
    return [int(x0 + xs.mean()), int(y0 + (y1 - y0) * (t0 + t1) / 2)] if len(xs) else [(x0 + x1) // 2, int(y0 + (y1 - y0) * (t0 + t1) / 2)]


def build(source, target, name):
    files = {f.stem: f for f in sorted(Path(source).glob('*.png'))}
    if 'face' not in files:
        raise SystemExit('Falta face.png: é por ela que eu acho o centro e o tamanho da cabeça.')
    layers_dir = Path(target) / 'layers'
    layers_dir.mkdir(parents=True, exist_ok=True)
    size, art, notes = None, {}, []
    for stem, path in files.items():
        image = Image.open(path).convert('RGBA')
        size = size or image.size
        if image.size != size:
            raise SystemExit(f'{path.name} tem {image.size[0]}x{image.size[1]}, mas as outras têm {size[0]}x{size[1]}. Todas precisam ter a mesma tela.')
        box = image.getchannel('A').point(lambda v: 255 if v > 3 else 0).getbbox()
        if not box:
            notes.append(f'{path.name} está vazia, pulei.')
            continue
        image.crop(box).save(layers_dir / f'{stem}.png')
        art[stem] = (box, np.asarray(image.getchannel('A')))
    w, h = size
    face, face_alpha = art['face']
    cx, radius = (face[0] + face[2]) // 2, (face[2] - face[0]) // 2
    chin = face[3]

    # joints: a guess from the drawings, or from usual proportions when a piece is missing
    body = art.get('torso', ((cx - radius // 2, chin, cx + radius // 2, chin + (h - chin) // 3), None))[0]
    waist = art['skirt'][0][1] if 'skirt' in art else int(body[1] + (body[3] - body[1]) * .7)
    bones = {'hips': {'at': [cx, min(body[3], waist + radius * 2 // 3)]}, 'chest': {'parent': 'hips', 'at': [cx, waist], 'soft': 70},
             'neck': {'parent': 'chest', 'at': [cx, chin + (body[1] - chin) // 2 + radius // 4], 'soft': 30}, 'head': {'parent': 'neck', 'at': [cx, chin], 'tip': [cx, face[1]]}}
    arms, legs = {}, {}
    for s in 'LR':
        if f'arm.{s}' in art:
            (box, alpha), hand = art[f'arm.{s}'], art.get(f'hand.{s}')
            wrist = middle(hand[1], 0, .12, hand[0]) if hand else middle(alpha, .92, 1, box)
            tip = middle(hand[1], .9, 1, hand[0]) if hand else [wrist[0], wrist[1] + 60]
            bones[f'shoulder.{s}'] = {'parent': 'chest', 'at': middle(alpha, .02, .14, box)}
            bones[f'elbow.{s}'] = {'parent': f'shoulder.{s}', 'at': middle(alpha, .5, .56, box), 'soft': 60}
            bones[f'wrist.{s}'] = {'parent': f'elbow.{s}', 'at': wrist, 'soft': 20, 'tip': tip}
            arms[s] = {'bones': [f'shoulder.{s}', f'elbow.{s}', f'wrist.{s}'], 'layers': [n for n in (f'arm.{s}', f'hand.{s}') if n in art]}
        if f'leg.{s}' in art:
            (box, alpha), boot = art[f'leg.{s}'], art.get(f'boot.{s}')
            ankle = middle(boot[1], .1, .2, boot[0]) if boot else middle(alpha, .95, 1, box)
            toe = [ankle[0], (boot[0] if boot else box)[3] - 2]
            top = middle(alpha, .02, .08, box)
            bones[f'hip.{s}'] = {'parent': 'hips', 'at': top}
            bones[f'knee.{s}'] = {'parent': f'hip.{s}', 'at': middle(alpha, (top[1] + (ankle[1] - top[1]) * .47 - box[1]) / (box[3] - box[1]) - .02, (top[1] + (ankle[1] - top[1]) * .47 - box[1]) / (box[3] - box[1]) + .02, box), 'soft': 54}
            bones[f'ankle.{s}'] = {'parent': f'knee.{s}', 'at': ankle, 'soft': 16, 'tip': [ankle[0], max(toe[1], ankle[1] + 20)]}
            legs[s] = {'bones': [f'hip.{s}', f'knee.{s}', f'ankle.{s}']}

    layers, gestures = [], {}
    for stem, (box, alpha) in art.items():
        role, side = role_of(stem), stem.rpartition('.')[2] if stem[-2:] in ('.L', '.R') else ''
        at, dims = [box[0], box[1]], [box[2] - box[0], box[3] - box[1]]
        if stem.endswith('.turned'):
            continue
        if role == 'arm' and stem.startswith('arm_') and side:  # arm_wave.R = the whole arm of a gesture
            if side not in arms:
                notes.append(f'{stem}: o gesto precisa também de arm.{side}.png, o braço parado.')
                continue
            shoulder = bones[f'shoulder.{side}']['at']
            ys, xs = np.nonzero(alpha > 128)
            tip_i = np.argmax(np.hypot(xs - shoulder[0], ys - shoulder[1]))
            tip = np.array([xs[tip_i], ys[tip_i]], float)
            way = tip - shoulder
            off = np.abs((xs - shoulder[0]) * way[1] - (ys - shoulder[1]) * way[0])
            elbow_i = np.argmax(off)
            elbow = np.array([xs[elbow_i], ys[elbow_i]]) * .75 + (np.array(shoulder) + tip) / 2 * .25
            joints = [shoulder, elbow.astype(int).tolist(), (elbow * .28 + tip * .72).astype(int).tolist(), tip.astype(int).tolist()]
            gestures.setdefault(stem[4:-2], {'in': .8, 'out': .72, 'hold': 1.8, 'arms': {}})['arms'][side] = {'image': f'layers/{stem}.png', 'at': at, 'size': dims, 'order': 26, 'mesh': 12, 'soft': [60, 24], 'joints': joints}
            notes.append(f'{stem}: as juntas do gesto são um chute. Confira "joints" no estúdio (só os braços + referência por cima).')
            continue
        if not role:
            notes.append(f'{stem}: não conheço esse nome, pendurei na cabeça ou no tronco pela altura.')
            order, bone, depth = 57, 'head' if (box[1] + box[3]) / 2 < chin else 'chest', .04
        else:
            order, bone, depth = ROLES[role]
        bone = {'leg': [f'hip.{side}', f'knee.{side}'], 'arm': [f'shoulder.{side}', f'elbow.{side}'], 'wrist': f'wrist.{side}', 'ankle': f'ankle.{side}'}.get(bone if isinstance(bone, str) else '', bone)
        if any(b not in bones for b in ([bone] if isinstance(bone, str) else bone)):
            bone = 'chest' if role in ('hand', 'arm') else 'hips'
        layer = {'name': stem, 'image': f'layers/{stem}.png', 'at': at, 'size': dims, 'order': order, 'bone': bone}
        if depth: layer['depth'] = depth
        if role in FINE: layer['mesh'] = FINE[role]
        if role in ('iris', 'shine') and f'eye_white.{side}' in art: layer['mask'] = f'eye_white.{side}'
        if role == 'hair_shadow': layer.update(blend='multiply', mask='face')
        if role in CHAINS:
            path = [middle(alpha, max(0, t - .02), min(1, t + .02), box) for t in (.03, .35, .65, .97)]
            if role.startswith('skirt') or role == 'hair_back':
                path = [[(box[0] + box[2]) // 2, p[1]] for p in path]
            layer['chain'] = {'path': path, **CHAINS[role]}
        turned = art.get(f'{stem}.turned')
        if turned:
            b = turned[0]
            layer['turned'] = {'image': f'layers/{stem}.turned.png', 'at': [b[0], b[1]], 'size': [b[2] - b[0], b[3] - b[1]]}
        layers.append(layer)
    layers.sort(key=lambda l: l['order'])

    have = lambda n: n in art
    eyes = {s: {part: f'{stem}.{s}' for part, stem in (('white', 'eye_white'), ('iris', 'iris'), ('shine', 'shine'), ('lash', 'lash'), ('lower', 'lower'), ('closed', 'eye_closed'), ('happy', 'eye_happy')) if have(f'{stem}.{s}')} for s in 'LR' if have(f'eye_white.{s}')}
    mouths = [n for n in art if n.startswith('mouth')]
    choose = lambda *names: [n for n in names if n in mouths]
    data = {'name': name, 'size': [w, h], 'view': [-w // 25, -h // 15, w + 2 * (w // 25), h + h // 15 + h // 50], 'bones': bones,  # head room for the hop
           
            'turn': {'head': {'center': [cx, (face[1] + face[3]) // 2], 'radius': radius, 'yaw': 20, 'pitch': 11, 'roll': 8},
                     'body': {'center': [cx, (body[1] + waist) // 2], 'radius': max(40, (body[2] - body[0]) // 2), 'height': h // 3, 'yaw': 7}},
            'arms': arms, 'legs': legs}
    if eyes: data['eyes'] = {**eyes, 'travel': [round(radius * .055), round(radius * .034)]}
    if any(have(f'brow.{s}') for s in 'LR'): data['brows'] = {s: f'brow.{s}' for s in 'LR' if have(f'brow.{s}')}
    if mouths:
        rest = (choose('mouth_rest', 'mouth') or mouths)[0]
        data['mouth'] = {'rest': rest, 'small': choose('mouth_small') or [rest], 'mid': choose('mouth_o', 'mouth_mid', 'mouth_wide') or [rest], 'big': choose('mouth_big') or choose('mouth_mid') or [rest]}
    happy = {'smile': 1, 'brow': {'y': -9}, **({'eyes': 'happy'} if any('happy' in e for e in eyes.values()) else {}), **({'mouth': 'mouth_smile'} if have('mouth_smile') else {})}
    data['expressions'] = {'neutral': {}, 'happy': happy, 'surprised': {'open': 1.15, 'pupil': .84, 'brow': {'y': -16}, **({'mouth': 'mouth_o'} if have('mouth_o') else {})},
                           'sad': {'open': .8, 'brow': {'y': -4, 'tilt': .3}, 'head': {'pitch': -.45, 'roll': .2}, **({'mouth': 'mouth_sad'} if have('mouth_sad') else {})}}
    if have('mouth_flat'):
        data['expressions']['angry'] = {'open': .84, 'mouth': 'mouth_flat', 'brow': {'y': 9, 'tilt': -.3}, 'head': {'pitch': -.15}}
    used = {n for k, v in data.get('mouth', {}).items() for n in ([v] if isinstance(v, str) else v)} | {e.get('mouth') for e in data['expressions'].values()}
    for layer in layers:
        if layer['name'] in mouths and layer['name'] not in used:
            layer['hidden'] = True
            notes.append(f'{layer["name"]}: nenhuma expressão usa essa boca, deixei escondida.')
    leg = (h - chin) / 1250
    data.update(gestures=gestures, idle={'breath': .27}, hop={'crouch': round(62 * leg), 'height': round(72 * leg), 'air': .3}, layers=layers)
    path = Path(target) / 'character.json'
    path.write_text(pretty(data) + '\n', 'utf-8')
    for s in 'LR':
        if s not in arms: notes.append(f'Sem arm.{s}.png: esse braço não vai mexer.')
        if s not in eyes: notes.append(f'Sem eye_white.{s}.png: esse olho não vai piscar.')
    return path, len(layers), notes


def pretty(value, pad=''):
    line = json.dumps(value, ensure_ascii=False)
    if not isinstance(value, (dict, list)) or len(line) + len(pad) < 150:
        return line
    inner = pad + '  '
    items = [f'{json.dumps(k, ensure_ascii=False)}: {pretty(v, inner)}' for k, v in value.items()] if isinstance(value, dict) else [pretty(v, inner) for v in value]
    a, b = '{}' if isinstance(value, dict) else '[]'
    return a + '\n' + ',\n'.join(inner + i for i in items) + f'\n{pad}{b}'


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')  # accents in the Windows terminal
    sys.stderr.reconfigure(encoding='utf-8')
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('source'); a.add_argument('target'); a.add_argument('--name', default='Personagem')
    a.add_argument('--force', action='store_true', help='escreve por cima de um character.json que já existe')
    o = a.parse_args()
    if (Path(o.target) / 'character.json').exists() and not o.force:
        raise SystemExit('Já existe um character.json aí, e eu apagaria os seus ajustes. Use outra pasta ou --force.')
    path, count, notes = build(o.source, o.target, o.name)
    print(f'{count} camadas em {path}')
    for n in notes: print('  -', n)
    print('Agora: python tools/check_character.py', path)
