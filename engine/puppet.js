// The door of the house: load a character and command it.
import { clamp } from './math.js';
import { Rig } from './rig.js';
import { Renderer } from './render.js';

const picture = url => new Promise((ok, fail) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => fail(new Error(`image not found: ${url}`)); i.src = url; });

export class Puppet {
  /** source: address of a character.json, or the object itself (then pass options.base for the images). */
  static async load(canvas, source, options = {}) {
    let def = source, base = options.base || document.baseURI;
    if (typeof source === 'string') {
      const url = new URL(source, document.baseURI), answer = await fetch(url, { cache: 'no-cache' });
      if (!answer.ok) throw new Error(`character not found: ${url} (${answer.status})`);
      def = await answer.json(); base = url;
    }
    const names = new Set();
    for (const l of def.layers) { names.add(l.image); for (const t of [l.turned, l.turned?.L, l.turned?.R]) if (t?.image) names.add(t.image); }
    for (const g of Object.values(def.gestures || {})) for (const a of Object.values(g.arms)) names.add(a.image);
    const images = {}, alphas = {};
    await Promise.all([...names].map(async n => { images[n] = await picture(options.files?.[n] || new URL(n, base).href); }));
    const page = document.createElement('canvas'), pen = page.getContext('2d', { willReadFrequently: true });
    for (const [n, i] of Object.entries(images)) {
      page.width = i.naturalWidth; page.height = i.naturalHeight; pen.drawImage(i, 0, 0);
      const { data } = pen.getImageData(0, 0, page.width, page.height), alpha = new Uint8Array(page.width * page.height);
      for (let k = 0; k < alpha.length; k++) alpha[k] = data[4 * k + 3];
      alphas[n] = { width: page.width, height: page.height, data: alpha };
    }
    return new Puppet(canvas, def, images, alphas, options);
  }

  constructor(canvas, def, images, alphas, options) {
    this.canvas = canvas; this.def = def; this.options = options;
    this.rig = new Rig(def, alphas, options.seed ?? (Math.random() * 1e9) | 0);
    this.screen = new Renderer(canvas, { keep: options.keep });
    for (const [n, i] of Object.entries(images)) this.screen.addImage(n, i);
    this.background = null; this.speed = 1; 
    const [x, y, w, h] = def.view || [0, 0, ...def.size]; this.view = { x, y, w, h }; // the piece of the drawing that is on screen
    this.running = 0; this.fpsLimit = 0; this.frameMs = 0;
  }

  // -- commands. Everything is optional: with no command at all it just lives.

  /** x: -1 left .. 1 right of the picture, y: -1 down .. 1 up. lookAt(null) gives the eyes back to it. */
  lookAt(x, y = 0) { this.rig.director.look = x === null || !Number.isFinite(x) ? null : [clamp(x, -1, 1), clamp(Number.isFinite(y) ? y : 0, -1, 1)]; }
  expression(name = 'neutral') { this.rig.mood = null; return this.rig.face.express(name); }
  /** gesture('wave'), gesture('hip', {hold: Infinity}), gesture(null) to lower the arms. */
  gesture(name, options) { return this.rig.gesture(name, options); }
  speak(level, tone) { this.rig.face.speak(level, tone); }
  hop(times = 1) { return this.rig.director.startHop(times); }
  blink() { if (this.rig.face.blinkT < 0) this.rig.face.blinkT = 0; }
  /** Holds one control (yaw, pitch, roll, sway, eyeX, ...) at a value; null releases it. */
  set(name, value) { if (name === 'blink') this.rig.face.manualBlink = value; else if (value === null) delete this.rig.fixed[name]; else if (Number.isFinite(value)) this.rig.fixed[name] = value; }

  get gestures() { return Object.keys(this.rig.gestures); }
  get expressions() { return Object.keys(this.rig.face.expressions); }

  // -- time and picture

  step(dt) { this.rig.step(dt * this.speed); }
  draw() { this.screen.draw(this.rig.list, this.view, this.background); }

  /** Makes the drawing buffer match the size of the canvas on the page. */
  fit(ratio = globalThis.devicePixelRatio || 1) {
    const w = Math.max(1, Math.round(this.canvas.clientWidth * ratio)), h = Math.max(1, Math.round(this.canvas.clientHeight * ratio));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
  }

  /** Starts the loop. fpsLimit = 10 simulates a slow computer. */
  run() {
    if (this.running) return;
    let last = performance.now();
    const loop = now => {
      this.running = requestAnimationFrame(loop);
      if (this.fpsLimit && now - last < 1000 / this.fpsLimit - 1) return;
      const dt = (now - last) / 1000; last = now;
      const t = performance.now();
      this.fit(); this.step(dt); this.draw(); this.onframe?.(dt);
      this.frameMs += (performance.now() - t - this.frameMs) * .05;
    };
    this.running = requestAnimationFrame(loop);
  }
  stop() { cancelAnimationFrame(this.running); this.running = 0; }
}
