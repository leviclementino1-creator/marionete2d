import { Puppet, lipsync } from '../engine/index.js';

const $ = id => document.getElementById(id), stage = $('stage');
const SLIDERS = { yaw: 'virar', pitch: 'cima/baixo', roll: 'inclinar', bodyYaw: 'virar o corpo', eyeX: 'olho: lado', eyeY: 'olho: altura', sway: 'peso', lean: 'tronco', tilt: 'quadril', breath: 'respirar', blink: 'pálpebras', y: 'altura' };
const RANGE = { breath: [0, 1], blink: [0, 1], y: [-100, 70] };
let p = null, stopVoice = null, faking = false, home = null;

// ---------------------------------------------------------------- open a character

async function open(source, options = {}) {
  $('problem').hidden = true;
  try {
    const old = $('view'), canvas = old.cloneNode(); // a new canvas: the old graphics context goes away with the old one
    const next = await Puppet.load(canvas, source, options);
    p?.stop(); stopVoice?.(); stopVoice = null;
    old.replaceWith(canvas); p = window.puppet = next;
    home = { ...p.view }; p.onframe = tick; watch(canvas); build(); apply(); p.run();
  } catch (e) { $('problem').textContent = `Não abriu: ${e.message}`; $('problem').hidden = false; $('status').textContent = p ? '' : 'nenhum personagem aberto'; }
}

$('address').value = new URLSearchParams(location.search).get('character') || '../example/character.json';
$('load').onsubmit = e => { e.preventDefault(); open($('address').value); };
$('folder').onchange = async e => {
  const files = [...e.target.files], json = files.find(f => f.name === 'character.json') || files.find(f => f.name.endsWith('.json'));
  if (!json) { $('problem').textContent = 'Essa pasta não tem character.json.'; $('problem').hidden = false; return; }
  const root = json.webkitRelativePath.replace(/[^/]*$/, ''), urls = {};
  for (const f of files) if (f.webkitRelativePath.startsWith(root)) urls[f.webkitRelativePath.slice(root.length)] = URL.createObjectURL(f);
  try { await open(JSON.parse(await json.text()), { files: urls }); } catch (x) { $('problem').textContent = `character.json com erro: ${x.message}`; $('problem').hidden = false; }
};

// ---------------------------------------------------------------- panels

const button = (text, act) => { const b = document.createElement('button'); b.textContent = text; b.onclick = () => act(b); return b; };

function build() {
  $('gestures').replaceChildren(...p.gestures.map(n => button(n, () => p.gesture(n, $('hold').checked ? { hold: Infinity } : {}))), button('soltar', () => p.gesture(null)));
  $('expressions').replaceChildren(...p.expressions.map(n => button(n, () => p.expression(n))));
  $('sliders').replaceChildren(...Object.entries(SLIDERS).map(([name, label]) => {
    const row = document.createElement('div'), [lo, hi] = RANGE[name] || [-1, 1], bar = document.createElement('input'), out = document.createElement('output');
    row.className = 'slider'; row.dataset.name = name;
    Object.assign(bar, { type: 'range', min: lo, max: hi, step: (hi - lo) / 200, value: 0 }); bar.setAttribute('aria-label', label);
    bar.oninput = () => { p.set(name, +bar.value); row.classList.add('held'); };
    row.append(button(label, () => { p.set(name, null); row.classList.remove('held'); }), bar, out);
    return row;
  }));
  $('seam').replaceChildren(new Option('desligada', ''), ...Object.keys(p.def.bones).map(n => new Option(n, n)));
  $('what').replaceChildren(...p.gestures.map(n => new Option(`gesto: ${n}`, `gesture:${n}`)), new Option('pulinho', 'hop:1'), ...p.expressions.map(n => new Option(`expressão: ${n}`, `expression:${n}`)), new Option('parado', 'idle:'));
  $('layers').replaceChildren(...[...p.rig.layers].sort((a, b) => b.order - a.order).map(l => {
    const row = document.createElement('label'), box = document.createElement('input');
    row.className = 'check'; Object.assign(box, { type: 'checkbox', checked: l.visible }); box.onchange = () => { l.visible = box.checked; };
    row.append(box, l.name); return row;
  }));
}

function apply() { // the switches survive a change of character
  p.speed = +$('speed').value; p.fpsLimit = $('slow').checked ? 10 : 0;
  Object.assign(p.rig.director.idle, { gaze: !$('still').checked, weight: !$('still').checked });
  const only = $('only').value, arms = new Set(Object.values(p.def.arms || {}).flatMap(a => a.layers)), legs = new Set(Object.values(p.def.legs || {}).flatMap(l => l.bones));
  p.rig.hide = !only ? null : l => !(only === 'arms' ? l.gesture || arms.has(l.name) : only === 'legs' ? l.bones.some(b => legs.has(b.name)) : l.turnName === 'head');
  stage.className = $('background').value;
}
for (const id of ['speed', 'slow', 'still', 'only', 'background']) $(id).onchange = apply;
$('frame').onclick = () => { $('speed').value = '0'; apply(); p.rig.step(1 / 30); p.draw(); };
$('release').onclick = () => { for (const n in SLIDERS) p.set(n, null); document.querySelectorAll('.slider').forEach(r => r.classList.remove('held')); };
$('blink').onclick = () => p.blink();
document.querySelectorAll('[data-hop]').forEach(b => { b.onclick = () => p.hop(+b.dataset.hop); });

let since = 0;
function tick(dt) {
  if (faking) { const t = performance.now() / 1000, word = Math.sin(t * 2.1) > -.6; p.speak(word ? Math.max(0, Math.sin(t * 17) * .5 + .45 + Math.sin(t * 5.3) * .2) : 0, .5 + .5 * Math.sin(t * 7)); }
  const joint = $('seam').value && p.rig.skeleton.bones[$('seam').value];
  if (joint) { const w = p.def.size[0] / 5; p.view = { x: joint.x - w / 2, y: joint.y - w / 2, w, h: w }; }
  placeReference();
  if ((since += dt) < .15) return;
  since = 0;
  $('status').textContent = `${p.frameMs.toFixed(1)} ms por quadro${p.fpsLimit ? ' | PC lento' : ''}${p.rig.healthy() ? '' : ' | NÚMERO INVÁLIDO'}`;
  document.querySelectorAll('.slider').forEach(row => {
    const n = row.dataset.name, v = n === 'blink' ? p.rig.face.manualBlink ?? p.rig.face.shut : p.rig.p[n].x;
    row.lastChild.textContent = v.toFixed(n === 'y' ? 0 : 2);
    if (!row.classList.contains('held')) row.children[1].value = v;
  });
}

// ---------------------------------------------------------------- looking closer

const scale = () => Math.min(stage.clientWidth / p.view.w, stage.clientHeight / p.view.h);
const point = e => { const k = scale(), b = stage.getBoundingClientRect(); return [p.view.x + p.view.w / 2 + (e.clientX - b.x - b.width / 2) / k, p.view.y + p.view.h / 2 + (e.clientY - b.y - b.height / 2) / k]; };
function watch(canvas) {
  canvas.onwheel = e => {
    e.preventDefault(); $('seam').value = '';
    const [x, y] = point(e), f = Math.min(Math.max(1.0015 ** e.deltaY, p.def.size[0] / 40 / p.view.w), home.w * 3 / p.view.w), v = p.view;
    p.view = { x: x - (x - v.x) * f, y: y - (y - v.y) * f, w: v.w * f, h: v.h * f };
  };
  canvas.onpointerdown = e => canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove = e => {
    if ($('follow').checked) { const b = stage.getBoundingClientRect(), [x, y] = [(e.clientX - b.x) / b.width * 2 - 1, 1 - (e.clientY - b.y) / b.height * 2]; p.lookAt(x, y + .3); }
    if (e.buttons & 1) { const k = scale(); p.view = { ...p.view, x: p.view.x - e.movementX / k, y: p.view.y - e.movementY / k }; }
  };
  canvas.ondblclick = () => { $('seam').value = ''; p.view = { ...home }; };
}
$('follow').onchange = () => { if (!$('follow').checked) p.lookAt(null); };
$('seam').onchange = () => { if (!$('seam').value) p.view = { ...home }; };

// ---------------------------------------------------------------- reference on top

const image = $('reference');
$('pick').onchange = e => { const f = e.target.files[0]; if (f) { image.src = URL.createObjectURL(f); image.hidden = false; } };
/** The picture is glued to the character: it zooms and pans together. Size 1 = same height as the canvas. */
function placeReference() {
  if (image.hidden || !image.naturalWidth) return;
  const k = scale(), s = p.def.size[1] / image.naturalHeight * +$('size').value, X = p.def.size[0] / 2 - image.naturalWidth * s / 2 + +$('moveX').value, Y = +$('moveY').value;
  image.style.opacity = $('opacity').value;
  image.style.transform = `translate(${stage.clientWidth / 2 + (X - p.view.x - p.view.w / 2) * k}px, ${stage.clientHeight / 2 + (Y - p.view.y - p.view.h / 2) * k}px) scale(${s * k})`;
}

// ---------------------------------------------------------------- voice

function voice(stop, who) { stopVoice?.(); stopVoice = stop; faking = false; for (const b of [$('mic'), $('fake')]) b.classList.toggle('on', b === who && !!stop); }
$('mic').onclick = async () => { if ($('mic').classList.contains('on')) return voice(null); try { voice(await lipsync.fromMicrophone(p), $('mic')); } catch (e) { $('problem').textContent = `Sem microfone: ${e.message}`; $('problem').hidden = false; } };
$('fake').onclick = () => { const on = !$('fake').classList.contains('on'); voice(on ? () => p.speak(0) : null, $('fake')); faking = on; };
$('audio').onchange = async e => { if (e.target.files[0]) voice(await lipsync.fromFile(p, e.target.files[0]), null); };

// ---------------------------------------------------------------- contact sheet

export async function contactSheet(what, count, seconds) {
  const [kind, name] = what.split(':'), canvas = p.canvas, before = [canvas.width, canvas.height];
  p.stop();
  const w = Math.round(320), h = Math.round(320 * p.view.h / p.view.w), cols = Math.min(count, Math.ceil(Math.sqrt(count * h / w * 1.6))), sheet = document.createElement('canvas'), pen = sheet.getContext('2d');
  canvas.width = w; canvas.height = h; sheet.width = cols * w; sheet.height = Math.ceil(count / cols) * h;
  pen.fillStyle = getComputedStyle(stage).backgroundColor; if ($('background').value !== 'none') pen.fillRect(0, 0, sheet.width, sheet.height);
  if (kind === 'gesture') p.gesture(name); else if (kind === 'hop') p.hop(+name); else if (kind === 'expression') p.expression(name);
  for (let i = 0; i < count; i++) {
    if (i) p.rig.step(seconds / (count - 1));
    p.draw(); pen.drawImage(canvas, i % cols * w, (i / cols | 0) * h);
    pen.fillStyle = $('background').value === 'dark' ? '#fff' : '#000'; pen.font = '14px system-ui'; pen.fillText(`${(seconds * i / (count - 1)).toFixed(2)} s`, i % cols * w + 8, (i / cols | 0) * h + 20);
  }
  [canvas.width, canvas.height] = before; p.run();
  return new Promise(ok => sheet.toBlob(ok, 'image/png'));
}
$('export').onclick = async () => {
  const blob = await contactSheet($('what').value, Math.min(48, Math.max(4, +$('count').value | 0)), Math.min(20, Math.max(.2, +$('length').value || 1)));
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `folha-${$('what').value.replace(/\W+/g, '-')}.png`; a.click(); URL.revokeObjectURL(a.href);
};

open($('address').value);
