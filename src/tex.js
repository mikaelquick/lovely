import * as THREE from 'three';
// ---------- seeded random + tileable noise ----------
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const h2 = (x, y, s) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const sm = t => t * t * (3 - 2 * t);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export function noise(x, y, p = 4096, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = sm(x - xi), fy = sm(y - yi);
  const w = v => ((v % p) + p) % p; const x0 = w(xi), x1 = w(xi + 1), y0 = w(yi), y1 = w(yi + 1);
  return lerp(lerp(h2(x0, y0, s), h2(x1, y0, s), fx), lerp(h2(x0, y1, s), h2(x1, y1, s), fx), fy);
}
export function fbm(u, v, p, oct = 4, s = 0) { let a = .5, r = 0, n = 0; for (let i = 0; i < oct; i++) { r += a * noise(u * p, v * p, p, s + i); n += a; a *= .5; p *= 2; } return r / n; }

function dtex(data, size, srgb) {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
// fn(u,v,o): o = [r,g,b (0..1 sRGB), height, roughness]
export function bake(size, metres, fn, bump = 1, extra = {}) {
  const c = new Uint8Array(size * size * 4), n = new Uint8Array(size * size * 4), r = new Uint8Array(size * size * 4), H = new Float32Array(size * size), o = [0, 0, 0, 0, 1];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    fn(x / size, y / size, o); const i = y * size + x, j = i * 4;
    c[j] = clamp(o[0]) * 255; c[j + 1] = clamp(o[1]) * 255; c[j + 2] = clamp(o[2]) * 255; c[j + 3] = 255; H[i] = o[3];
    r[j] = r[j + 1] = r[j + 2] = clamp(o[4]) * 255; r[j + 3] = 255;
  }
  const k = bump * size / 100;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (H[y * size + (x + size - 1) % size] - H[y * size + (x + 1) % size]) * k, dy = (H[((y + size - 1) % size) * size + x] - H[((y + 1) % size) * size + x]) * k;
    const l = 1 / Math.hypot(dx, dy, 1), j = (y * size + x) * 4;
    n[j] = (dx * l * .5 + .5) * 255; n[j + 1] = (dy * l * .5 + .5) * 255; n[j + 2] = (l * .5 + .5) * 255; n[j + 3] = 255;
  }
  const maps = { map: dtex(c, size, true), normalMap: dtex(n, size), roughnessMap: dtex(r, size) };
  for (const t of Object.values(maps)) t.repeat.set(1 / metres, 1 / metres);
  return new THREE.MeshStandardMaterial({ ...maps, roughness: 1, ...extra });
}
const hex = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
const set = (o, c, k) => { o[0] = c[0] * k; o[1] = c[1] * k; o[2] = c[2] * k; };

export function plaster(col, metres = 3, grime = .16, bump = .5) {
  const c = hex(col);
  return bake(512, metres, (u, v, o) => { const f = fbm(u, v, 48, 3, 3), g = fbm(u, v, 3, 4, 9); set(o, c, 1 - grime * g * 1.3 + (f - .5) * .08); o[3] = f * .7; o[4] = .86 + f * .1; }, bump * .3);
}
export function brick(a, b, mortar) {
  const A = hex(a), B = hex(b), M = hex(mortar);
  return bake(512, 1.0, (u, v, o) => { // 4 stones x 13 rows per metre
    const row = Math.floor(v * 14), fy = v * 14 - row, uu = u * 4 + (row % 2) * .5, col = ((Math.floor(uu) % 4) + 4) % 4, fx = uu - Math.floor(uu);
    const e = Math.min(Math.min(fx, 1 - fx) * 3.4, Math.min(fy, 1 - fy)), m = sstep(.05, .13, e + (noise(u * 64, v * 64, 64, 2) - .5) * .05);
    const t = h2(col, row, 5), n = fbm(u, v, 40, 3, 1), k = .72 + .4 * h2(col, row, 8) + (n - .5) * .3;
    for (let i = 0; i < 3; i++) o[i] = lerp(M[i] * (.8 + n * .3), lerp(A[i], B[i], t) * k, m);
    o[3] = m * .8 + n * .2; o[4] = .82 + n * .15;
  }, .9);
}
export function wood(col, dark, metres = 1, rough = .5, vertical = true) {
  const A = hex(col), B = hex(dark);
  return bake(512, metres, (u, v, o) => { if (!vertical) [u, v] = [v, u]; const w = fbm(u, v, 2, 3, 4) * .5; const g = noise((u + w * .12) * 42, v * 2, 1024, 3), f = noise(u * 180, v * 6, 1024, 7), t = clamp(g * .55 + f * .4 - .1);
    for (let i = 0; i < 3; i++) o[i] = lerp(A[i], B[i], t); o[3] = 1 - t; o[4] = rough + t * .15; }, .15);
}
export function parquet() { // herringbone-ish staves
  const A = hex(0xb98350), B = hex(0x6e4423);
  return bake(1024, 1.6, (u, v, o) => {
    const col = Math.floor(u * 20), off = h2(col, 1, 2), vv = v * 4 + off * 4, row = ((Math.floor(vv) % 4) + 4) % 4, fx = u * 20 - col, fy = vv - Math.floor(vv);
    const s = h2(col, row, 6), g = noise(u * 300 + s * 50, v * 9 + s * 30, 4096, 3), f = noise(u * 90 + s * 9, v * 4, 4096, 5);
    const gap = Math.min(sstep(0, .06, Math.min(fx, 1 - fx)), sstep(0, .012, Math.min(fy, 1 - fy)));
    const t = clamp(s * .5 + g * .25 + f * .3); for (let i = 0; i < 3; i++) o[i] = lerp(A[i], B[i], t) * lerp(.3, 1, gap);
    o[3] = gap + g * .06; o[4] = .32 + g * .14 + (1 - gap) * .4;
  }, .18);
}
export function terrazzo(base = 0x9a9890) {
  const R = rng(4), G = 26, pts = []; for (let i = 0; i < G * G; i++) pts.push([R(), R(), R(), R()]);
  const b = hex(base), pal = [0xd8d4c8, 0x5a5650, 0xb8a78e, 0x3c3b3a, 0xc9c6bd, 0x8b6e58].map(hex);
  return bake(512, .55, (u, v, o) => {
    const gx = u * G, gy = v * G, ix = Math.floor(gx), iy = Math.floor(gy); let d1 = 9, d2 = 9, id = 0;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const k = ((iy + j + G) % G) * G + (ix + i + G) % G, p = pts[k], d = Math.hypot(ix + i + p[0] - gx, iy + j + p[1] - gy); if (d < d1) { d2 = d1; d1 = d; id = k; } else if (d < d2) d2 = d; }
    const m = sstep(.1, .2, (d2 - d1) * (.4 + pts[id][3])), c = pal[Math.floor(pts[id][2] * 6)], n = fbm(u, v, 30, 3, 2);
    for (let i = 0; i < 3; i++) o[i] = lerp(b[i] * (.85 + n * .2), c[i], m * .8); o[3] = .5; o[4] = .28 + n * .22;
  }, 0);
}
export function tiles(col, grout, n = 8, metres = 1.2, rough = .2) {
  const A = hex(col), M = hex(grout);
  return bake(512, metres, (u, v, o) => { const x = u * n, y = v * n, fx = x % 1, fy = y % 1, e = Math.min(fx, 1 - fx, fy, 1 - fy), m = sstep(.02, .05, e), k = .92 + .1 * h2(Math.floor(x), Math.floor(y), 2); for (let i = 0; i < 3; i++) o[i] = lerp(M[i], A[i] * k, m); o[3] = m; o[4] = lerp(.9, rough, m); }, .5);
}
export function fabric(col, metres = .4, bump = 1, col2) {
  const A = hex(col), B = hex(col2 ?? col);
  return bake(256, metres, (u, v, o) => { const a = Math.sin(u * 6.2832 * 32) * .5 + .5, b = Math.sin(v * 6.2832 * 32) * .5 + .5, n = fbm(u, v, 24, 3, 2), ch = (Math.floor(u * 32) + Math.floor(v * 32)) % 2, h = (ch ? a : b) * .6 + n * .5; for (let i = 0; i < 3; i++) o[i] = lerp(A[i], B[i], n) * (.62 + h * .45); o[3] = h; o[4] = .95; }, bump);
}
export function concrete(col = 0x77787a) { const c = hex(col); return bake(512, 2, (u, v, o) => { const n = fbm(u, v, 5, 5, 1), f = noise(u * 200, v * 200, 200, 4); set(o, c, .75 + n * .4 + (f - .5) * .1); o[3] = n * .5 + f * .3; o[4] = .85; }, .5); }
export function brushed(col = 0xb9bcc0, rough = .32) { const c = hex(col); return bake(256, .5, (u, v, o) => { const f = noise(u * 256, v * 3, 256, 4); set(o, c, .9 + f * .12); o[3] = f * .1; o[4] = rough + f * .15; }, .1, { metalness: 1 }); }
export function birchBark() { return bake(512, 1, (u, v, o) => { const l = noise(u * 5, v * 60, 60, 3), b = noise(u * 7, v * 9, 63, 8), k = l > .74 && b > .42 ? .22 : 1, p = b > .8 ? .3 : 1, n = fbm(u, v, 20, 3, 2), m = Math.min(k, p) * (.75 + n * .25); o[0] = .86 * m; o[1] = .83 * m; o[2] = .78 * m; o[3] = m; o[4] = .85; }, .5); }

export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
export function glowTex() { return canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(.2, 'rgba(255,255,255,.45)'); r.addColorStop(.5, 'rgba(255,255,255,.1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }); }
