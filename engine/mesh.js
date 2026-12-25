// Turns an image into a grid of triangles, skipping the empty squares.

/** alpha = {width, height, data} with one byte per pixel, or null (then the whole rectangle is used). */
export function buildMesh({ at, size, cell = 30, alpha = null, mirrorAround = null }) {
  const [w, h] = size, cols = Math.max(1, Math.round(w / cell)), rows = Math.max(1, Math.round(h / cell));
  const id = new Int32Array((cols + 1) * (rows + 1)).fill(-1), x = [], y = [], uv = [], index = [];
  const corner = (c, r) => {
    const k = r * (cols + 1) + c;
    if (id[k] < 0) {
      id[k] = x.length;
      const px = at[0] + w * c / cols;
      x.push(mirrorAround === null ? px : 2 * mirrorAround - px); y.push(at[1] + h * r / rows); uv.push(c / cols, r / rows);
    }
    return id[k];
  };
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (alpha && !hasInk(alpha, w * c / cols, h * r / rows, w * (c + 1) / cols, h * (r + 1) / rows)) continue;
    const a = corner(c, r), b = corner(c + 1, r), d = corner(c, r + 1), e = corner(c + 1, r + 1);
    index.push(a, b, d, b, e, d);
  }
  return { x: Float32Array.from(x), y: Float32Array.from(y), uv: Float32Array.from(uv), index: Uint16Array.from(index), out: new Float32Array(x.length * 2) };
}

function hasInk({ width, height, data }, x0, y0, x1, y1) {
  const xe = Math.min(width, Math.ceil(x1) + 1), ye = Math.min(height, Math.ceil(y1) + 1);
  for (let y = Math.max(0, Math.floor(y0) - 1); y < ye; y++) for (let x = Math.max(0, Math.floor(x0) - 1); x < xe; x++) if (data[y * width + x] > 2) return true;
  return false;
}

/** Top and bottom edge of a drawing, column by column. The eyelids use it: nobody types coordinates. */
export function edges({ at, size, alpha = null }) {
  const [w, h] = size, top = new Float32Array(w), bottom = new Float32Array(w);
  let first = w, last = -1;
  for (let x = 0; x < w; x++) {
    let a = -1, b = -1;
    if (alpha) { for (let y = 0; y < h; y++) if (alpha.data[y * w + x] > 127) { if (a < 0) a = y; b = y; } }
    else { const u = (x + .5) / w * 2 - 1, r = Math.sqrt(1 - u * u) * h / 2; a = h / 2 - r; b = h / 2 + r; }
    if (a >= 0) { if (first > x) first = x; last = x; }
    top[x] = at[1] + a; bottom[x] = at[1] + b;
  }
  // At the corners of the eye the edge is almost vertical and would tear the lashes apart, so the lid
  // follows a softened version of it (moving average).
  const reach = Math.max(1, Math.round(w * .16)), column = x => Math.min(Math.max(x, first), last);
  const soften = v => Float32Array.from(v, (_, x) => { let s = 0; for (let i = -reach; i <= reach; i++) s += v[column(column(x) + i)]; return s / (2 * reach + 1); });
  const softTop = soften(top), softBottom = soften(bottom);
  return x => { const k = column(Math.min(Math.max(Math.round(x - at[0]), 0), w - 1)); return [softTop[k], softBottom[k]]; };
}
