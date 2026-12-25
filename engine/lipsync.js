// Where the voice comes from: microphone, an <audio>/<video> element, a file, or numbers sent by
// another program (postMessage or WebSocket). Everything ends in puppet.speak(level, tone).
import { clamp } from './math.js';

let context = null;
const audio = () => (context ||= new AudioContext());

/** Listens to an audio node about 60 times a second. Returns a function that stops it. */
function follow(puppet, source, { gain = 1, stop } = {}) {
  const ctx = source.context, analyser = ctx.createAnalyser();
  analyser.fftSize = 1024; analyser.smoothingTimeConstant = .3;
  source.connect(analyser);
  const wave = new Float32Array(1024), bands = new Uint8Array(512), hz = ctx.sampleRate / 1024;
  const energy = (from, to) => { let s = 0; for (let i = Math.round(from / hz); i < to / hz; i++) s += bands[i]; return s / ((to - from) / hz); };
  let floor = .004, peak = .12;
  const timer = setInterval(() => {
    analyser.getFloatTimeDomainData(wave); analyser.getByteFrequencyData(bands);
    const rms = Math.sqrt(wave.reduce((s, v) => s + v * v, 0) / wave.length) * gain;
    // learns by itself how loud silence is and how loud this voice gets
    floor = rms < floor ? rms : Math.min(floor * 1.002 + 1e-6, .03); peak = Math.max(peak * .9995, rms, .05);
    const low = energy(250, 900), high = energy(1500, 3500);
    puppet.speak(clamp((rms - floor * 2) / (peak * .8 - floor * 2)) ** .75, clamp(.5 + (high - low * .6) / 160));
  }, 16);
  return () => { clearInterval(timer); source.disconnect(analyser); puppet.speak(0); stop?.(); };
}

/** The browser asks for permission. Works only on https:// or on localhost. */
export async function fromMicrophone(puppet, options = {}) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: false, ...(options.deviceId ? { deviceId: options.deviceId } : {}) } });
  await audio().resume();
  return follow(puppet, audio().createMediaStreamSource(stream), { ...options, stop: () => stream.getTracks().forEach(t => t.stop()) });
}

/** element: an <audio> or <video> on the page. The sound keeps playing normally. */
export function fromElement(puppet, element, options = {}) {
  const source = element._source ||= audio().createMediaElementSource(element);
  source.connect(audio().destination); audio().resume();
  return follow(puppet, source, options);
}

/** A File (drag and drop) or a URL. Plays it once. */
export async function fromFile(puppet, file, options = {}) {
  const url = typeof file === 'string' ? file : URL.createObjectURL(file), element = new Audio();
  element.crossOrigin = 'anonymous'; element.src = url; // audio from another address is silent to the analyser without this
  const stop = fromElement(puppet, element, options);
  element.addEventListener('ended', () => { stop(); if (url.startsWith('blob:')) URL.revokeObjectURL(url); });
  await element.play();
  return () => { element.pause(); stop(); };
}

/** One message = one plain object. Unknown fields are ignored; a broken message never stops the drawing. */
export function obey(puppet, m) {
  if (!m || typeof m !== 'object') return;
  if (Array.isArray(m.levels)) { const ms = Math.max(10, +m.stepMs || 20); m.levels.slice(0, 3000).forEach((v, i) => setTimeout(() => puppet.speak(+v), i * ms)); }
  if ('level' in m) puppet.speak(+m.level, 'tone' in m ? +m.tone : undefined);
  if ('gesture' in m) puppet.gesture(m.gesture ? String(m.gesture) : null, Number.isFinite(m.hold) ? { hold: m.hold } : {});
  if ('expression' in m) puppet.expression(String(m.expression)); // after the gesture: an expression asked for by name wins
  if ('hop' in m) puppet.hop(clamp(+m.hop || 1, 1, 8));
  if ('look' in m) Array.isArray(m.look) ? puppet.lookAt(+m.look[0], +m.look[1]) : puppet.lookAt(null);
}

/** Messages from a parent page: frame.contentWindow.postMessage({marionete: {level: .6}}, '*') */
export function fromMessages(puppet) {
  const listen = e => obey(puppet, e.data?.marionete);
  addEventListener('message', listen);
  return () => removeEventListener('message', listen);
}

/** The same objects as JSON through a WebSocket. Reconnects by itself: your bot can restart mid-stream. */
export function fromSocket(puppet, url, { retry = 2000 } = {}) {
  let socket, alive = true;
  const open = () => {
    if (!alive) return;
    socket = new WebSocket(url);
    socket.onmessage = e => { try { obey(puppet, JSON.parse(e.data)); } catch { /* ignore a broken message */ } };
    socket.onclose = () => { puppet.speak(0); setTimeout(open, retry); };
  };
  open();
  return () => { alive = false; socket.close(); };
}
