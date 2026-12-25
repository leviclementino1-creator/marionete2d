// The only file that talks to the graphics card (WebGL2).
// Colours are premultiplied by alpha and textures have mipmaps: no white halo, no shimmer when small.

const VERTEX = `#version 300 es
in vec2 pos; in vec2 uv; uniform vec4 view; out vec2 t;
void main() { t = uv; vec2 p = pos * view.xy + view.zw; gl_Position = vec4(p, 0., 1.); }`;
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 t; uniform sampler2D art; uniform sampler2D mask; uniform float alpha; uniform vec4 channel; uniform float masked; uniform float asMask; uniform vec2 screen; out vec4 o;
void main() {
  vec4 c = texture(art, t, -.4) * alpha;                       // -.4 keeps line art crisp when scaled down
  if (masked > .5) c *= min(1., dot(texture(mask, gl_FragCoord.xy / screen), channel));
  o = asMask > .5 ? channel * c.a : c;
}`;

export class Renderer {
  constructor(canvas, { keep = false } = {}) {
    const gl = this.gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: keep });
    if (!gl) throw new Error('This browser has no WebGL2');
    this.canvas = canvas; this.textures = new Map(); this.buffers = new Map(); this.masks = [];
    const shader = (type, source) => { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const p = this.program = gl.createProgram();
    gl.attachShader(p, shader(gl.VERTEX_SHADER, VERTEX)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.bindAttribLocation(p, 0, 'pos'); gl.bindAttribLocation(p, 1, 'uv'); gl.linkProgram(p);
    this.u = Object.fromEntries(['view', 'art', 'mask', 'alpha', 'channel', 'masked', 'asMask', 'screen'].map(n => [n, gl.getUniformLocation(p, n)]));
    gl.useProgram(p); gl.uniform1i(this.u.art, 0); gl.uniform1i(this.u.mask, 1); gl.enable(gl.BLEND);
  }

  addImage(name, image) {
    const gl = this.gl, tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.textures.set(name, tex);
  }

  upload(mesh) {
    const gl = this.gl;
    let b = this.buffers.get(mesh);
    if (!b) {
      b = { vao: gl.createVertexArray(), pos: gl.createBuffer(), count: mesh.index.length };
      gl.bindVertexArray(b.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.pos); gl.bufferData(gl.ARRAY_BUFFER, mesh.out.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, mesh.uv, gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.index, gl.STATIC_DRAW);
      this.buffers.set(mesh, b);
    }
    gl.bindVertexArray(b.vao); gl.bindBuffer(gl.ARRAY_BUFFER, b.pos); gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.out);
    return b;
  }

  paint(item, { mask = null, channel = [0, 0, 0, 0], asMask = false } = {}) {
    const gl = this.gl, u = this.u, tex = this.textures.get(item.image);
    if (!tex) return;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    if (mask) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mask); }
    gl.uniform1f(u.alpha, item.alpha); gl.uniform1f(u.masked, mask ? 1 : 0); gl.uniform1f(u.asMask, asMask ? 1 : 0); gl.uniform4fv(u.channel, channel);
    const b = this.upload(item.mesh);
    gl.drawElements(gl.TRIANGLES, b.count, gl.UNSIGNED_SHORT, 0);
  }

  /** Four masks fit in one texture, one per colour channel. */
  maskTarget(i, w, h) {
    const gl = this.gl;
    let m = this.masks[i];
    if (!m || m.w !== w || m.h !== h) {
      if (m) { gl.deleteTexture(m.tex); gl.deleteFramebuffer(m.fbo); }
      m = this.masks[i] = { w, h, tex: gl.createTexture(), fbo: gl.createFramebuffer() };
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, m.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, m.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, m.tex, 0);
    }
    return m;
  }

  /** view = {x, y, w, h}: the piece of the character canvas that fills the screen. */
  draw(list, view, background = null) {
    const gl = this.gl, u = this.u, w = this.canvas.width, h = this.canvas.height;
    gl.viewport(0, 0, w, h); gl.uniform2f(u.screen, w, h);
    const k = Math.min(w / view.w, h / view.h), cx = view.x + view.w / 2, cy = view.y + view.h / 2;
    gl.uniform4f(u.view, 2 * k / w, -2 * k / h, -cx * 2 * k / w, cy * 2 * k / h);
    // 1. masks
    const slots = new Map();
    for (const d of list) if (d.layer.mask) { const key = d.layer.mask.join('+'); if (!slots.has(key)) slots.set(key, slots.size); }
    for (let i = 0; i * 4 < slots.size; i++) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.maskTarget(i, w, h).fbo); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    const channel = n => [0, 1, 2, 3].map(c => (c === n % 4 ? 1 : 0));
    gl.blendEquation(gl.MAX);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); // nobody may read a mask while it is being painted
    for (const [key, n] of slots) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.masks[n >> 2].fbo);
      const names = key.split('+');
      for (const d of list) if (names.includes(d.layer.name)) this.paint({ ...d, alpha: 1 }, { channel: channel(n), asMask: true });
    }
    gl.blendEquation(gl.FUNC_ADD); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    // 2. picture
    const [r, g, b, a] = background || [0, 0, 0, 0];
    gl.clearColor(r * a, g * a, b * a, a); gl.clear(gl.COLOR_BUFFER_BIT);
    for (const d of list) {
      if (d.layer.blend === 'multiply') gl.blendFuncSeparate(gl.DST_COLOR, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      else if (d.layer.blend === 'add') gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
      else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const n = d.layer.mask ? slots.get(d.layer.mask.join('+')) : -1;
      this.paint(d, n < 0 ? {} : { mask: this.masks[n >> 2].tex, channel: channel(n) });
    }
  }
}
