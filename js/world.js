// Great Thief Adventure — city generation, static meshes, collision
'use strict';
(() => {
const W = G.world = {};
W.GEAR = 1.2;   // the C-17 stands this high on its landing gear (js/flight.js lifts it by the same)
const CELL = W.CELL = 84, N = W.N = 9, ROAD = W.ROAD = 15.4, WALK = W.WALK = 4;   // roads 10% wider than the old 14 m
// traffic drives this far right of the centre line; parked cars sit this far out, by the curb (both scale with the road)
W.LANE = ROAD * 0.1357; W.PARK = ROAD * 0.3857;
const SIZE = W.SIZE = CELL * (N - 1);
const B = W.bounds = { x0: -32, x1: SIZE + 280, z0: -32, z1: SIZE + 72 }; // the east side reaches out to the airport
const rnd = G.rng(20261215);

// ---------- geometry builder ----------
class GeoB {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; }
  _v(v, n, col, uv) { this.p.push(v[0], v[1], v[2]); this.n.push(n[0], n[1], n[2]); this.c.push(col.r, col.g, col.b); this.u.push(uv[0], uv[1]); }
  quad(a, b, c, d, n, col, uv = [0, 0, 1, 0, 1, 1, 0, 1]) {
    const k = this.p.length / 3;
    this._v(a, n, col, [uv[0], uv[1]]); this._v(b, n, col, [uv[2], uv[3]]); this._v(c, n, col, [uv[4], uv[5]]); this._v(d, n, col, [uv[6], uv[7]]);
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  tri(a, b, c, n, col) { const k = this.p.length / 3; this._v(a, n, col, [0, 0]); this._v(b, n, col, [1, 0]); this._v(c, n, col, [.5, 1]); this.i.push(k, k + 1, k + 2); }
  // box; sides: if us/vs given, UVs in meters/us; top: include top face
  box(x0, y0, z0, x1, y1, z1, col, o = {}) {
    const us = o.us || 0, vs = o.vs || 0, uo = o.uo || 0, w = x1 - x0, d = z1 - z0, h = y1 - y0;
    const uv = len => (us ? [uo, 0, uo + len / us, 0, uo + len / us, h / vs, uo, h / vs] : undefined);
    const sc = o.side || col;
    if (o.sides !== false) {
      this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], sc, uv(w));
      this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], sc, uv(w));
      this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], sc, uv(d));
      this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], sc, uv(d));
    }
    if (o.top !== false) (o.topB || this).quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], o.topC || col);
  }
  flat(x0, z0, x1, z1, y, col) { this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], col); }
  gable(x0, y0, z0, x1, z1, rh, col) {
    const zc = (z0 + z1) / 2, y1 = y0 + rh, hd = (z1 - z0) / 2, L = Math.hypot(hd, rh);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, zc], [x1, y1, zc], [0, hd / L, -rh / L], col);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, zc], [x0, y1, zc], [0, hd / L, rh / L], col);
    this.tri([x0, y0, z0], [x0, y0, z1], [x0, y1, zc], [-1, 0, 0], col);
    this.tri([x1, y0, z1], [x1, y0, z0], [x1, y1, zc], [1, 0, 0], col);
  }
  mesh(mat, shadow = true) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setIndex(this.i); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.castShadow = shadow; m.receiveShadow = true; m.matrixAutoUpdate = false;
    return m;
  }
}
W.GeoB = GeoB;
const C = hex => new THREE.Color(hex);

// ---------- textures ----------
function canvasTex(w, h, draw, repeat = true) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4; return t;
}
const BAYS = 8, trnd = G.rng(777);
const WIN = { glass: [3, 6, 58, 54], office: [0, 18, 64, 30], house: [21, 19, 22, 26], shed: [26, 20, 12, 10], marble: [20, 10, 24, 46] };
const bay = {
  glass: (g, x, y) => { g.fillStyle = '#e8eef2'; g.fillRect(x, y, 64, 64); const gr = g.createLinearGradient(x, y, x + 64, y + 64); gr.addColorStop(0, '#7fb2cc'); gr.addColorStop(1, '#35607a'); g.fillStyle = gr; g.fillRect(x + 3, y + 6, 58, 54); g.fillStyle = '#e8eef2'; g.fillRect(x + 31, y + 6, 2, 54); },
  office: (g, x, y) => { g.fillStyle = '#f4ede2'; g.fillRect(x, y, 64, 64); g.fillStyle = '#2f4250'; g.fillRect(x, y + 18, 64, 30); g.fillStyle = '#5d7a8c'; g.fillRect(x, y + 20, 64, 6); g.fillStyle = '#f4ede2'; for (let k = 0; k < 64; k += 16) g.fillRect(x + k, y + 18, 2, 30); },
  house: (g, x, y) => { g.fillStyle = '#fff6ea'; g.fillRect(x, y, 64, 64); g.fillStyle = '#c9b89c'; g.fillRect(x + 18, y + 16, 28, 32); g.fillStyle = '#35505e'; g.fillRect(x + 21, y + 19, 22, 26); g.fillStyle = '#fff6ea'; g.fillRect(x + 31, y + 19, 2, 26); g.fillRect(x + 21, y + 31, 22, 2); },
  shed: (g, x, y) => { g.fillStyle = '#e9e9e9'; g.fillRect(x, y, 64, 64); g.fillStyle = '#c4c4c4'; for (let k = 0; k < 64; k += 8) g.fillRect(x + k, y, 3, 64); },
  marble: (g, x, y) => { g.fillStyle = '#f6f3ec'; g.fillRect(x, y, 64, 64); g.fillStyle = '#e4ddcf'; g.fillRect(x, y + 58, 64, 6); g.fillStyle = '#3f5563'; g.fillRect(x + 20, y + 10, 24, 46); g.beginPath(); g.arc(x + 32, y + 12, 12, Math.PI, 0); g.fill(); },
};
const facade = {}, facadeNight = {}, facadeGlass = {};
// how much of each style's glass mirrors the world (js/game.js renders the reflection), and the glass mask itself:
// white where the windows are, so only the panes reflect and catch the sun
W.REFLECT = { glass: 0.5, office: 0.42, house: 0.25, shed: 0, marble: 0.3 };
for (const k in bay) {
  facadeGlass[k] = canvasTex(64 * BAYS, 64 * BAYS, g => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 64 * BAYS, 64 * BAYS); g.fillStyle = '#fff'; const w = WIN[k];
    for (let i = 0; i < BAYS; i++) for (let j = 0; j < BAYS; j++) {
      g.fillRect(i * 64 + w[0], j * 64 + w[1], w[2], w[3]);
      g.fillStyle = '#000'; if (k === 'glass') g.fillRect(i * 64 + 31, j * 64 + 6, 2, 54); if (k === 'office') for (let q = 0; q < 64; q += 16) g.fillRect(i * 64 + q, j * 64 + 18, 2, 30);
      if (k === 'house') { g.fillRect(i * 64 + 31, j * 64 + 19, 2, 26); g.fillRect(i * 64 + 21, j * 64 + 31, 22, 2); } g.fillStyle = '#fff';
    }
  });
  facade[k] = canvasTex(64 * BAYS, 64 * BAYS, g => { for (let i = 0; i < BAYS; i++) for (let j = 0; j < BAYS; j++) bay[k](g, i * 64, j * 64); });
  facadeNight[k] = canvasTex(64 * BAYS, 64 * BAYS, g => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 64 * BAYS, 64 * BAYS);
    const w = WIN[k], chance = k === 'shed' ? 0.12 : 0.42;
    for (let i = 0; i < BAYS; i++) for (let j = 0; j < BAYS; j++) if (trnd() < chance) {
      g.fillStyle = G.pick(['#ffd27a', '#ffe3a3', '#ffc46b', '#d9ecff'], trnd);
      g.fillRect(i * 64 + w[0], j * 64 + w[1], w[2], w[3]);
    }
  });
}
// asphalt: worn grey-brown tarmac with light and dark aggregate and soft blotches, 12 m to a tile; the same grain
// drives a bump map so low sunlight catches it unevenly
const arnd = G.rng(4141), aGrain = [];
for (let i = 0; i < 9000; i++) aGrain.push([arnd() * 256, arnd() * 256, arnd() < 0.5 ? 1 : 2, arnd()]);
const asphalt = canvasTex(256, 256, (g) => {
  g.fillStyle = '#56585c'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 26; i++) {   // soft lighter and darker patches: wear, old repairs
    const x = arnd() * 256, y = arnd() * 256, r = 18 + arnd() * 50, gr = g.createRadialGradient(x, y, 0, x, y, r), d = arnd() < 0.5;
    gr.addColorStop(0, d ? 'rgba(30,30,32,0.18)' : 'rgba(120,118,112,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    for (const [ox, oy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) { g.save(); g.translate(ox, oy); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); }
  }
  for (const [x, y, s, v] of aGrain) { const c = v < 0.55 ? 66 + v * 20 | 0 : 86 + v * 22 | 0; g.fillStyle = `rgba(${c},${c - 1},${c - 3},0.7)`; g.fillRect(x, y, s, s); }
});
const asphaltBump = canvasTex(256, 256, (g) => {
  g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
  for (const [x, y, s, v] of aGrain) { g.fillStyle = v < 0.55 ? '#5a5a5a' : '#b4b4b4'; g.fillRect(x, y, s, s); }
});
for (const t of [asphalt, asphaltBump]) t.repeat.set((B.x1 - B.x0) / 12, (B.z1 - B.z0) / 12);
// concrete for sidewalks and lots: fine speckle (red channel) and slab joints every 1.5 m (green); the ground shader
// applies the joints only to grey paving, so grass and sand just get the speckle
const concrete = canvasTex(256, 256, (g) => {
  g.fillStyle = 'rgb(128,0,0)'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 7000; i++) { const v = 70 + arnd() * 120 | 0; g.fillStyle = `rgb(${v},0,0)`; g.fillRect(arnd() * 256, arnd() * 256, 1 + (arnd() < 0.3), 1); }
  for (let i = 0; i < 14; i++) { const x = arnd() * 256, y = arnd() * 256, r = 10 + arnd() * 30, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(60,0,0,0.35)'); gr.addColorStop(1, 'rgba(60,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgb(0,255,0)';
  for (const k of [0, 128]) { g.fillRect(k, 0, 2, 256); g.fillRect(0, k, 256, 2); }
});
W.tex = { facade, concrete };
// ---------- road grime: oil drips where cars wait, tyre wear along the wheel paths, skid marks, dirty gutters, patches ----------
// one merged mesh of decals over the asphalt (under the paint), from a 2x2 atlas: 0 oil, 1 tyre streak, 2 dirt, 3 patch
const grimeAtlas = canvasTex(512, 512, (g) => {
  const r = G.rng(8181);
  // 0 oil stain: dark, blotchy, a darker core
  for (let i = 0; i < 9; i++) { const x = 128 + (r() - 0.5) * 90, y = 128 + (r() - 0.5) * 60, rad = 22 + r() * 50, gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, 'rgba(14,13,12,0.5)'); gr.addColorStop(0.6, 'rgba(14,13,12,0.22)'); gr.addColorStop(1, 'rgba(14,13,12,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }
  // 1 tyre streak: a soft dark band across the cell (stretched along the lane)
  { const gr = g.createLinearGradient(256, 0, 512, 0); gr.addColorStop(0, 'rgba(18,18,20,0)'); gr.addColorStop(0.5, 'rgba(18,18,20,0.3)'); gr.addColorStop(1, 'rgba(18,18,20,0)'); g.fillStyle = gr; g.fillRect(256, 0, 256, 256);
    g.fillStyle = 'rgba(10,10,10,0.12)'; for (let i = 0; i < 40; i++) g.fillRect(340 + r() * 80, r() * 256, 1, 4 + r() * 30); }
  // 2 dirt: brownish grime with grit
  for (let i = 0; i < 14; i++) { const x = 128 + (r() - 0.5) * 140, y = 384 + (r() - 0.5) * 140, rad = 30 + r() * 60, gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, 'rgba(78,66,50,0.4)'); gr.addColorStop(1, 'rgba(78,66,50,0)'); g.fillStyle = gr; g.fillRect(0, 256, 256, 256); }
  g.fillStyle = 'rgba(60,52,40,0.45)'; for (let i = 0; i < 500; i++) g.fillRect(20 + r() * 216, 276 + r() * 216, 1.5, 1.5);
  // 3 patch: a darker square of newer tarmac with a crack along one edge
  g.fillStyle = 'rgba(24,25,28,0.5)'; g.fillRect(276, 276, 216, 216);
  g.strokeStyle = 'rgba(12,12,12,0.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(276, 300); for (let x = 276; x < 492; x += 12) g.lineTo(x, 296 + r() * 10); g.stroke();
}, false);
const roadGrime = () => {
  const P = [], U = [], r = G.rng(5150), h = ROAD / 2, lanes = [W.LANE, ROAD / 4 + 1.6];
  // a decal: centre, length along / across, heading (0: along x), atlas cell, raised a hair over the road
  const quad = (cx, cz, len, wid, ang, cell, y = 0.012) => {
    const c = Math.cos(ang), s = Math.sin(ang), u0 = (cell % 2) * 0.5, v0 = 0.5 - Math.floor(cell / 2) * 0.5;
    const pts = [[-len / 2, -wid / 2], [len / 2, -wid / 2], [len / 2, wid / 2], [-len / 2, wid / 2]].map(([a, b]) => [cx + a * c - b * s, cz + a * s + b * c]);
    const uv = [[u0, v0], [u0 + 0.5, v0], [u0 + 0.5, v0 + 0.5], [u0, v0 + 0.5]];
    for (const k of [0, 2, 1, 0, 3, 2]) { P.push(pts[k][0], y, pts[k][1]); U.push(uv[k][0], uv[k][1]); }
  };
  for (let k = 0; k < N; k++) for (let s = 0; s < N - 1; s++) for (const ax of [0, 1]) {
    const a = s * CELL + h, b = (s + 1) * CELL - h, c = k * CELL, len = b - a;
    // a point on this segment: t metres along, o across (from the centre line)
    const at = (t, o) => ax ? [c + o, a + t] : [a + t, c + o], ang = ax ? Math.PI / 2 : 0;
    for (const side of [-1, 1]) {
      // tyre wear: two darker bands per lane where the wheels run
      for (const w of [-0.8, 0.8]) { const [x, z] = at(len / 2, side * (W.LANE + w)); quad(x, z, len - 2, 0.8, ang, 1, 0.011); }
      // grime collects along the gutter
      { const [x, z] = at(len / 2, side * (h - 0.5)); quad(x, z, len, 1.1, ang, 2, 0.011); }
      // oil drips where cars wait at the lights, and a few along the way
      for (const ln of lanes) {
        const stopT = side > 0 ? 6 : len - 6;   // traffic on this side runs toward one junction
        for (let i = 0; i < 3; i++) { const [x, z] = at(stopT + (r() - 0.5) * 8, side * ln + (r() - 0.5) * 0.6); quad(x, z, 1 + r() * 1.4, 0.8 + r() * 1, ang + r() * 3, 0, 0.013); }
        if (r() < 0.5) { const [x, z] = at(10 + r() * (len - 20), side * ln); quad(x, z, 0.8 + r(), 0.7 + r() * 0.6, r() * 3, 0, 0.013); }
      }
      // now and then a skid mark, a pair of black streaks
      if (r() < 0.35) { const t = 12 + r() * (len - 30), o = side * (W.LANE + (r() - 0.5)), sl = 5 + r() * 10, tw = (r() - 0.5) * 0.12;
        for (const w of [-0.8, 0.8]) { const [x, z] = at(t, o + w); quad(x, z, sl, 0.35, ang + tw, 1, 0.014); } }
      // an old repair patch
      if (r() < 0.3) { const [x, z] = at(8 + r() * (len - 16), side * (1 + r() * (h - 2))); quad(x, z, 2 + r() * 4, 1.5 + r() * 2.5, ang, 3, 0.012); }
    }
  }
  // junctions: oil and turning wear in the middle of each crossing
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { quad(i * CELL + (r() - 0.5) * 4, j * CELL + (r() - 0.5) * 4, 3 + r() * 2, 2.5 + r() * 2, r() * 3, 0, 0.012); quad(i * CELL, j * CELL, ROAD * 0.9, ROAD * 0.9, r() * 3, 2, 0.011); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: grimeAtlas, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  m.receiveShadow = true; m.renderOrder = 1; return m;
};
W.nightMats = []; W.signs = []; W.places = [];

// ---------- layout ----------
W.solids = []; W.blocks = []; W.columns = []; W.porticos = []; W.awnings = []; W.buildings = []; W.circles = []; W.trees = []; W.palms = []; W.lamps = []; W.parking = []; W.specials = {}; W.rustySpots = []; W.lakes = []; W.wharves = [];
const PLACES = {
  '4,3': { type: 'bank', name: 'Palmera National Bank', sign: 'BANK', bg: '#e9c46a', fg: '#3a2a00', col: '#f3eee3', vault: [9000, 15000] },
  '1,6': { type: 'bank', name: 'Coastline Savings', sign: 'COASTLINE SAVINGS', bg: '#2f6f8f', fg: '#ffffff', col: '#ece6da', vault: [1500, 3000] },
  '5,6': { type: 'store', name: 'Quick Stop', sign: 'QUICK STOP', bg: '#e63946', fg: '#ffffff', col: '#fff1d6' },
  '6,2': { type: 'store', name: 'Quick Stop', sign: 'QUICK STOP', bg: '#e63946', fg: '#ffffff', col: '#f2e2b1' },
  '0,4': { type: 'store', name: 'Quick Stop', sign: 'QUICK STOP', bg: '#e63946', fg: '#ffffff', col: '#bfe1d0' },
  '3,5': { type: 'clothes', name: 'Threads', sign: 'THREADS', bg: '#ff5d8f', fg: '#ffffff', col: '#f7f3ee' },
  '5,7': { type: 'cars', name: 'Sunset Motors', sign: 'SUNSET MOTORS', bg: '#ff7a00', fg: '#ffffff', col: '#e8f1f4' },
  '7,4': { type: 'home', name: 'Hilltop Villa', price: 30000, sign: 'HILLTOP VILLA', bg: '#2a9d8f', fg: '#ffffff', col: '#fbfaf6' },
  '3,7': { type: 'home', name: 'Sea Breeze Motel', price: 2500, motel: true, sign: 'SEA BREEZE MOTEL', bg: '#ff6f91', fg: '#ffffff', col: '#f3e3c3' },
  '1,7': { type: 'home', name: 'Beach Condo', price: 12000, sign: 'BEACH CONDOS', bg: '#118ab2', fg: '#ffffff', col: '#ffd6a5' },
  '1,4': { type: 'arcade', name: 'Pixel Palace', sign: 'PIXEL PALACE ARCADE', bg: '#7b2ff7', fg: '#ffe66d', col: '#2b2340' },
  '2,4': { type: 'bar', name: 'The Velvet Lounge', sign: 'THE VELVET LOUNGE', bg: '#5a1030', fg: '#ffcf6b', col: '#3a2430' },
  '6,6': { type: 'biz', name: 'Bubbles Car Wash', price: 15000, income: 1200, sign: 'CAR WASH', bg: '#4cc9f0', fg: '#08304a', col: '#e0f4fb' },
};
const sign = (text, x, y, z, w, bg, fg, h = 2.2, ry = 0) => W.signs.push({ text, x, y, z, w, h, bg, fg, ry });
const addPlace = (pl, x, z, extra = {}) => { const o = { ...pl, x, z, r: 2.8, ...extra }; W.places.push(o); return o; };
function buildPlace(pl, blk, L, cx) {
  const t = pl.type;
  const bigBank = !!pl.vault && pl.vault[0] > 2000;
  const dims = { bank: [bigBank ? 50 : 36, 22, bigBank ? 20 : 13, 'marble', 5], store: [20, 12, 6, 'office', 2], clothes: [30, 16, 11, 'glass', 2], cars: [34, 16, 8, 'glass', 14], home: [28, 16, 4.6, 'glass', 12], biz: [24, 12, 5.5, 'shed', 2], arcade: [30, 16, 8, 'office', 2], bar: [24, 15, 7, 'office', 2] }[t];
  const [w, d, h, style, back] = pl.motel ? [46, 12, 7.6, 'house', 5] : t === 'home' && pl.price < 20000 ? [26, 18, 26, 'office', 3] : dims;   // the motel: a long two-storey strip
  const fz = L.z1 - back, b = addBuilding(cx - w / 2, fz - d, cx + w / 2, fz, h, style, pl.col);
  let mz = fz + 2.6;
  if (t === 'bank') { // portico with columns
    for (let k = 0; k < 6; k++) { const x = cx - w * 0.36 + k * (w * 0.72 / 5); W.columns.push({ x, z: fz + 2.6, h: h * 0.62 }); W.circles.push({ x, z: fz + 2.6, r: 0.75 }); }
    W.porticos.push({ x0: cx - w * 0.42, x1: cx + w * 0.42, z0: fz, z1: fz + 3.6, y: h * 0.62 });
    mz = fz + 4.8;
    // walk in under the portico: a marble hall with the teller counter, and the vault door at the back
    const half = bigBank ? 17 : 12, deep = 18, door = 2;
    b.hollow = true; b.door = door; b.doorH = 4.2;
    const R = { x0: cx - half, x1: cx + half, z0: fz - deep, z1: fz, cx, door, wall: 0.3, H: bigBank ? 8 : 7 };
    (W.banks = W.banks || []).push(b.bankRec = { b, R });
    for (const [x0, z0, x1, z1] of [[b.x0, b.z0, R.x0 + 0.3, b.z1], [R.x1 - 0.3, b.z0, b.x1, b.z1], [R.x0, b.z0, R.x1, R.z0 + 0.3], [R.x0, fz - 0.3, cx - door, fz], [cx + door, fz - 0.3, R.x1, fz]]) W.solids.push({ x0, z0, x1, z1, h });
    mz = R.z0 + 2.6;   // crack the vault standing in front of it
  }
  if (t === 'arcade' || t === 'clothes' || t === 'cars' || t === 'bar') { // Pixel Palace, Threads, Sunset Motors and the Velvet Lounge are hollow: a room behind an open front door
    const half = { arcade: 10, clothes: 11, cars: 15, bar: 9 }[t], deep = t === 'cars' ? 15 : 12;
    b.hollow = true; b.door = 1.6;
    const R = { x0: cx - half, x1: cx + half, z0: fz - deep, z1: fz, cx, door: 1.6, wall: 0.3 };
    if (t === 'arcade') W.palace = { b, R }; else if (t === 'clothes') W.boutique = { b, R }; else if (t === 'bar') W.barRoom = { b, R }; else W.showroom = { b, R };
    for (const [x0, z0, x1, z1] of [[b.x0, b.z0, R.x0 + 0.3, b.z1], [R.x1 - 0.3, b.z0, b.x1, b.z1], [R.x0, b.z0, R.x1, R.z0 + 0.3], [R.x0, fz - 0.3, cx - 1.6, fz], [cx + 1.6, fz - 0.3, R.x1, fz]]) W.solids.push({ x0, z0, x1, z1, h });
    if (t === 'clothes') mz = R.z0 + 3.2; // pay at the counter inside
    if (t === 'bar') mz = R.z0 + 4.2;     // order at the bar, by the stools
    if (t === 'cars') mz = R.z0 + 7.5;    // the sales desk inside, on the left wall
  }
  if (t === 'store' || t === 'clothes' || t === 'biz' || t === 'arcade' || t === 'bar' || pl.motel) W.awnings.push({ x0: cx - w / 2 + 1, x1: cx + w / 2 - 1, z: fz, c: pl.bg });
  if (t === 'home' && pl.price > 20000) { addBuilding(cx - 9, fz - d + 2, cx + 9, fz - 3, 8.8, 'glass', '#ffffff', { y0: 4.6 }); blk.pools = [{ x: cx + 18, z: fz + 5 }]; W.palms.push({ x: cx - 18, z: fz + 6 }, { x: cx + 24, z: fz - 4 }); }
  sign(pl.sign, cx, Math.min(h - 1.4, t === 'bank' ? h * 0.62 + 2 : 4.6), (t === 'bank' ? fz + 3.65 : fz) + 0.06, Math.min(w * 0.8, pl.sign.length * 1.25 + 2), pl.bg, pl.fg);
  const place = addPlace(pl, t === 'cars' ? cx - 15 + 2.9 : cx, mz, { b });
  if (t === 'cars') place.spawn = { x: cx, z: blk.z1 + 1.6, h: Math.PI / 2 };
  if (b.bankRec) b.bankRec.pl = place;   // the hall's vault follows this place's robberies
  // fill the back of the block with ordinary buildings
  const back2 = { x0: L.x0, z0: L.z0, x1: L.x1, z1: fz - d - 5 };
  if (back2.z1 - back2.z0 > 10) for (const p of parcels(back2, 2, 1, 5)) addBuilding(p.x0 + 1, p.z0 + 1, p.x1 - 1, p.z1 - 1, t === 'bank' ? 30 + rnd() * 30 : 8 + rnd() * 14, 'office', G.pick(offices, rnd));
}
// parcel index (bottom row = 2, 5, 8) of the house with the rusty car, per outskirts block
const RUSTY = { '0,2': 5, '7,5': 2 };
const SPECIAL = { '1,2': 'police', '6,5': 'hospital', '2,5': 'park', '5,1': 'lake', '4,6': 'paint', '6,3': 'lot', '2,3': 'garage' };
W.blockAt = (x, z) => { const bi = Math.floor(x / CELL), bj = Math.floor(z / CELL); return (bi >= 0 && bj >= 0 && bi < N - 1 && bj < N - 1) ? W.blocks[bj * (N - 1) + bi] : null; };

function districtOf(bi, bj) {
  const d = Math.max(Math.abs(bi - 3.5), Math.abs(bj - 3.5));
  if (bj === 0) return 'docks';
  if (bi >= 5 && bj >= 1 && bj <= 3) return 'hood';   // every building from the city building set lives here, in one piece
  if (d < 1) return 'downtown';
  if (d < 2) return 'midtown';
  if (bj === N - 2) return 'beachfront';
  if (d < 3) return 'shops';
  return 'heights';
}
W.zoneName = (x, z) => {
  if (z > SIZE + 8) return 'Sunset Beach';
  if (x > SIZE + 30) return 'Palmera Bay Airport';
  const b = W.blockAt(x, z); if (!b) return x < 0 || x > SIZE ? 'Bayside Promenade' : 'Harbor Line';
  if (b.special === 'lake') return 'Palmera Lake';
  return { docks: 'The Docks', downtown: 'Downtown', midtown: 'Midtown', beachfront: 'Ocean Drive', shops: 'Market District', hood: 'The Hood', heights: 'Palm Heights' }[b.district];
};

const pastel = ['#f7c8a6', '#f2e2b1', '#bfe1d0', '#f5b5a8', '#cfd8ea', '#f0d4e6', '#ffe9c9', '#d9efc1'];
const towers = ['#cfe4ef', '#a9cbd9', '#d8e6e9', '#bcd3e4', '#e3efe9'];
const offices = ['#f3e6d3', '#e7d7c4', '#efe0cf', '#d8cfc2', '#f6efe4'];

function addBuilding(x0, z0, x1, z1, h, style, col, extra = {}) {
  const b = { x0, z0, x1, z1, h, style, col: C(col), ...extra };
  W.buildings.push(b); return b;
}
// buildings from the city building set (js/citykit.js): footprint in metres, front turned to face the street
const KIT1 = ['paramount', 'liquor', 'housing', 'walkup', 'laundry', 'pawn'];
function kitAdd(key, cx, cz, rot) {
  const k = G.cityKit[key], side = Math.abs(Math.sin(rot)) > 0.5, w = (side ? k.d : k.w) / 100, d = (side ? k.w : k.d) / 100;
  return addBuilding(cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2, k.h / 100, 'office', '#a59d92', { kit: key, rot, cx, cz });
}
// one row of up to three buildings along the south (front > 0, facing +z) or north edge of a lot
function kitRow(L, front, force) {
  const sw = (L.x1 - L.x0) / 3; let s = 0, deep = 0;
  while (s < 3) {
    const r = rnd(); let key, n = 1;
    if (force && s === 0) { key = force; n = 3; }
    else if (s === 0 && r < 0.14) { key = rnd() < 0.5 ? 'projects' : 'factory'; n = 3; }
    else if (s < 2 && r < 0.3) { key = rnd() < 0.5 ? 'clinic' : 'gunshop'; n = 2; }
    else key = KIT1[Math.floor(rnd() * KIT1.length)];
    const d = G.cityKit[key].d / 100; deep = Math.max(deep, d);
    kitAdd(key, L.x0 + sw * (s + n / 2), front > 0 ? L.z1 - d / 2 : L.z0 + d / 2, front > 0 ? 0 : Math.PI);
    if (key === 'gunshop') addPlace({ type: 'guns', name: 'Bay Arms' }, L.x0 + sw * (s + n / 2), front > 0 ? L.z1 + 1.4 : L.z0 - 1.4);
    s += n;
  }
  return deep;
}
function parcels(L, nx, nz, gap) {
  const out = [], w = (L.x1 - L.x0 - gap * (nx - 1)) / nx, d = (L.z1 - L.z0 - gap * (nz - 1)) / nz;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) out.push({ x0: L.x0 + i * (w + gap), z0: L.z0 + j * (d + gap), x1: L.x0 + i * (w + gap) + w, z1: L.z0 + j * (d + gap) + d });
  return out;
}

for (let bj = 0; bj < N - 1; bj++) for (let bi = 0; bi < N - 1; bi++) {
  const x0 = bi * CELL + ROAD / 2, z0 = bj * CELL + ROAD / 2, x1 = (bi + 1) * CELL - ROAD / 2, z1 = (bj + 1) * CELL - ROAD / 2;
  const blk = { bi, bj, x0, z0, x1, z1, district: districtOf(bi, bj), special: SPECIAL[bi + ',' + bj] };
  W.blocks.push(blk);
  const L = { x0: x0 + WALK, z0: z0 + WALK, x1: x1 - WALK, z1: z1 - WALK };
  blk.lot = L;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  // lamps along sidewalk
  // (the staggered lamp on the far side must stay on this block's sidewalk, not out in the next intersection)
  for (let t = x0 + 8; t < x1 - 4; t += 26) { W.lamps.push({ x: t, z: z0 + 0.8, r: Math.PI }); if (t + 13 < x1 - 4) W.lamps.push({ x: t + 13, z: z1 - 0.8, r: 0 }); }
  for (let t = z0 + 14; t < z1 - 4; t += 26) { W.lamps.push({ x: x0 + 0.8, z: t, r: -Math.PI / 2 }); if (t + 6 < z1 - 4) W.lamps.push({ x: x1 - 0.8, z: t + 6, r: Math.PI / 2 }); }
  const sp = blk.special;
  if (sp === 'lake') {
    // Palmera Lake: water with two wooden docks reaching out from the south shore
    blk.ground = '#7fbf6a';
    const lk = { x0: L.x0 + 5, z0: L.z0 + 5, x1: L.x1 - 5, z1: L.z1 - 9 };
    W.lakes.push(lk);
    const WS = 1.6, holes = [];
    for (const dx of [-13, 13]) {
      // dock turned so its T-head points north into the water; walkway starts 1 m onto the grass
      const wx = cx + dx, zEnd = lk.z1 + 1, zc = zEnd - 4.3 * WS;
      W.wharves.push({ x: wx, z: zc, rot: Math.PI, s: WS });
      holes.push({ x0: wx - 0.97 * WS, x1: wx + 1.03 * WS, z0: zEnd - 6.5 * WS, z1: lk.z1 + 0.5 });
      holes.push({ x0: wx - 2.13 * WS, x1: wx + 2.13 * WS, z0: zEnd - 8.6 * WS, z1: zEnd - 6.5 * WS + 0.3 });
    }
    // the water blocks walkers and cars everywhere except on the docks
    let water = [lk];
    for (const h of holes) water = water.flatMap(r => {
      if (h.x1 <= r.x0 || h.x0 >= r.x1 || h.z1 <= r.z0 || h.z0 >= r.z1) return [r];
      const out = [];
      if (h.z0 > r.z0) out.push({ x0: r.x0, z0: r.z0, x1: r.x1, z1: h.z0 });
      if (h.z1 < r.z1) out.push({ x0: r.x0, z0: h.z1, x1: r.x1, z1: r.z1 });
      const z0 = Math.max(r.z0, h.z0), z1 = Math.min(r.z1, h.z1);
      if (h.x0 > r.x0) out.push({ x0: r.x0, z0, x1: h.x0, z1 });
      if (h.x1 < r.x1) out.push({ x0: h.x1, z0, x1: r.x1, z1 });
      return out;
    });
    for (const r of water) addBuilding(r.x0, r.z0, r.x1, r.z1, 0.4, 'office', '#3a8fb0', { hidden: true });
    for (const [tx, tz] of [[L.x0 + 2.5, L.z0 + 2.5], [L.x1 - 2.5, L.z0 + 2.5], [L.x0 + 2.5, L.z1 - 4], [L.x1 - 2.5, L.z1 - 4], [cx, L.z1 - 3.5], [L.x0 + 2.5, cz], [L.x1 - 2.5, cz]]) W.trees.push({ x: tx, z: tz, s: 0.8 + rnd() * 0.5 });
    continue;
  }
  if (sp === 'park') {
    blk.ground = '#7fbf6a';
    for (let k = 0; k < 26; k++) { const tx = G.lerp(L.x0 + 3, L.x1 - 3, rnd()), tz = G.lerp(L.z0 + 3, L.z1 - 3, rnd()); if (Math.abs(tx - cx) < 9 && Math.abs(tz - cz) < 9) continue; W.trees.push({ x: tx, z: tz, s: 0.8 + rnd() * 0.7 }); }
    blk.fountain = { x: cx, z: cz };
    W.circles.push({ x: cx, z: cz, r: 4.2 });
    continue;
  }
  if (sp === 'lot') {
    // Palmera County Courthouse at the back, columns and steps facing its car park; busted, this is where you face the judge
    blk.ground = '#6b6e74';
    const w = Math.min(54, L.x1 - L.x0 - 6), fz = L.z0 + 27, b = addBuilding(cx - w / 2, L.z0 + 3, cx + w / 2, fz, 15, 'marble', '#ece6d6');
    for (let k = 0; k < 8; k++) { const x = cx - w * 0.4 + k * (w * 0.8 / 7); W.columns.push({ x, z: fz + 2.8, h: 10 }); W.circles.push({ x, z: fz + 2.8, r: 0.75 }); }
    W.porticos.push({ x0: cx - w * 0.45, x1: cx + w * 0.45, z0: fz, z1: fz + 3.8, y: 10 });
    sign('PALMERA COUNTY COURTHOUSE', cx, 12.7, fz + 3.86, 30, '#efe9dc', '#3b3226', 2.2);
    W.specials.court = { x: cx, z: fz + 5, name: 'Courthouse', b };   // you walk out onto the steps
    W.places.push({ type: 'court', name: 'Courthouse cashier', noMap: true, x: cx, z: fz + 4.5, r: 3 });   // pay off a court fine here (only shows while you owe one)
    for (let r = 3; r < 4; r++) for (let k = 0; k < 9; k++) W.parking.push({ x: L.x0 + 5 + k * 6.4, z: L.z0 + 7 + r * 15, h: r % 2 ? Math.PI : 0 });
    continue;
  }
  if (sp === 'police') {
    blk.ground = '#c9c6bd';
    const b = addBuilding(L.x0 + 4, L.z0 + 6, L.x1 - 4, L.z1 - 16, 16, 'office', '#e8f0f7', { stripe: '#2b5fd9' });
    W.specials.police = { x: cx, z: z1 - 2, name: 'Police HQ', b }; sign('POLICE', cx, 11, L.z1 - 16 + 0.06, 14, '#2b5fd9', '#ffffff');
    continue;
  }
  if (sp === 'hospital') {
    blk.ground = '#c9c6bd';
    const b = addBuilding(L.x0 + 4, L.z0 + 4, L.x1 - 4, L.z1 - 14, 24, 'office', '#ffffff', { cross: true });
    W.specials.hospital = { x: cx, z: z1 - 2, name: 'Mercy General', b }; sign('MERCY GENERAL', cx, 18, L.z1 - 14 + 0.06, 20, '#e0372b', '#ffffff');
    addPlace({ type: 'hospital', name: 'Mercy General', noMap: true }, cx, L.z1 - 11.5, { r: 3.2 });   // the front desk at the entrance
    continue;
  }
  if (sp === 'paint') {
    blk.ground = '#b9b3a7';
    addBuilding(L.x0 + 2, L.z0 + 2, L.x1 - 2, L.z1 - 22, 9, 'shed', '#ffcf6e', { sign: 'paint' });
    W.specials.paint = { x: cx, z: L.z1 - 9, name: 'Quick Coat Paint' }; sign('QUICK COAT PAINT', cx, 7.2, L.z1 - 22 + 0.36, 18, '#ffb000', '#3a2400');
    continue;
  }
  if (sp === 'garage') {
    blk.ground = '#b9b3a7';
    addBuilding(L.x0 + 2, L.z0 + 2, L.x1 - 2, L.z1 - 22, 8, 'shed', '#9fd4c6', { sign: 'garage' });
    W.specials.garage = { x: cx, z: L.z1 - 9, name: "Dex's Garage" }; sign("DEX'S GARAGE", cx, 6.7, L.z1 - 22 + 0.36, 16, '#1d7a6b', '#ffffff');
    addPlace({ type: 'mods', name: "Dex's Garage" }, cx, L.z1 - 9, { r: 4.5 });
    continue;
  }
  const pl = PLACES[bi + ',' + bj];
  if (pl) { blk.ground = blk.district === 'heights' ? '#8cc477' : '#d8cfbf'; buildPlace(pl, blk, L, cx); continue; }
  const dist = blk.district;
  if (dist === 'downtown') {
    blk.ground = '#cfc8bb';
    const ps = rnd() < 0.3 ? [L] : parcels(L, 2, 2, 6);
    for (const p of ps) addBuilding(p.x0 + 1, p.z0 + 1, p.x1 - 1, p.z1 - 1, ps.length === 1 ? 120 + rnd() * 40 : 45 + rnd() * 75, 'glass', G.pick(towers, rnd));
  } else if (dist === 'midtown') {
    blk.ground = '#cfc8bb';
    for (const p of parcels(L, rnd() < 0.5 ? 2 : 3, 2, 5)) addBuilding(p.x0 + 1, p.z0 + 1, p.x1 - 1, p.z1 - 1, 18 + rnd() * 30, rnd() < 0.5 ? 'office' : 'glass', rnd() < 0.5 ? G.pick(offices, rnd) : G.pick(towers, rnd));
  } else if (dist === 'docks') {
    blk.ground = '#a9a39a';
    for (const p of parcels(L, 2, 1, 8)) addBuilding(p.x0 + 1, p.z0 + 4, p.x1 - 1, p.z1 - 12, 10 + rnd() * 4, 'shed', G.pick(['#e9d6b8', '#c9dbe0', '#d6c2c2'], rnd));
  } else if (dist === 'shops' || dist === 'beachfront') {
    blk.ground = '#d8cfbf';
    for (const p of parcels(L, 3, 3, 4)) { if (rnd() < 0.15) { W.trees.push({ x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2, s: 1 }); continue; } addBuilding(p.x0, p.z0, p.x1, p.z1, 7 + rnd() * 14, 'office', G.pick(pastel, rnd)); }
  } else if (dist === 'hood') {
    blk.ground = '#bdb6aa';
    // The Hood: street-facing rows of the set's buildings, a ball court or trees in the yard between them
    const hn = W.hoodBlocks = (W.hoodBlocks || 0) + 1;
    const dz = kitRow(L, 1, hn === 1 ? 'factory' : hn === 3 ? 'projects' : null), dn = kitRow(L, -1, hn === 5 ? 'factory' : null), mid = (L.z0 + dn + L.z1 - dz) / 2;
    if (L.z1 - dz - (L.z0 + dn) > 18.4 && rnd() < 0.5) kitAdd('court', (L.x0 + L.x1) / 2, mid, Math.PI / 2).walk = true;
    else for (let t = L.x0 + 6; t < L.x1 - 4; t += 12) W.trees.push({ x: t + rnd() * 3, z: mid + (rnd() - 0.5) * 4, s: 0.8 + rnd() * 0.4 });
  } else {
    blk.ground = '#8cc477';
    // two out-of-town houses keep an old rust bucket in the front yard
    const rustyAt = RUSTY[bi + ',' + bj];
    parcels(L, 3, 3, 3).forEach((p, k) => {
      const w = p.x1 - p.x0, d = p.z1 - p.z0, rusty = k === rustyAt;
      addBuilding(p.x0 + w * 0.15, p.z0 + d * 0.2, p.x1 - w * 0.15, p.z1 - d * 0.25, 5 + rnd() * 2.5, 'house', G.pick(pastel, rnd), { gable: true });
      if (rusty) { W.rustySpots.push({ x: (p.x0 + p.x1) / 2 + 1.5, z: p.z1 - d * 0.125, h: Math.PI / 2 + 0.12 }); rnd(); rnd(); return; }
      if (rnd() < 0.7) W.trees.push({ x: p.x0 + 2, z: p.z1 - 2, s: 0.7 + rnd() * 0.5 });
      if (rnd() < 0.25) blk.pools = (blk.pools || []).concat([{ x: p.x1 - 4, z: p.z1 - 3 }]);
    });
  }
}
// traffic lights on the four corners of every city intersection
W.stoplights = [];
for (let i = 1; i < N - 1; i++) for (let j = 1; j < N - 1; j++) {
  const x = i * CELL, z = j * CELL; W.stoplights.push({ x, z, rot: (Math.floor(rnd() * 4)) * Math.PI / 2 });
  for (const [a, b] of [[-9, -9], [-9, 9], [9, -9], [9, 9]]) W.circles.push({ x: x + a, z: z + b, r: 0.3 });
}
// promenade palms + beach
for (let t = -20; t < SIZE + 20; t += 18) {
  W.palms.push({ x: t, z: -22 }); W.palms.push({ x: -22, z: t + 9 }); W.palms.push({ x: SIZE + 22, z: t });
  W.palms.push({ x: t + 9, z: SIZE + 14 + rnd() * 6 });
}
for (let k = 0; k < 18; k++) W.palms.push({ x: rnd() * SIZE, z: SIZE + 26 + rnd() * 30 });
const kiosk = (x, z) => { addBuilding(x - 2.6, z - 2, x + 2.6, z + 2, 3.2, 'office', '#fff4d6'); W.awnings.push({ x0: x - 2.6, x1: x + 2.6, z: z + 2, c: '#2a9d8f' }); sign('TACO LOCO', x, 2.6, z + 2.06, 4.6, '#2a9d8f', '#fff4d6', 0.9);
  addPlace({ type: 'food', name: 'Taco Loco', price: 6000, income: 500 }, x, z + 4.2);
  W.trees = W.trees.filter(t => G.d2(t.x, t.z, x, z) > 30); W.palms = W.palms.filter(t => G.d2(t.x, t.z, x, z) > 30); };
{ const pk = W.blocks.find(b => b.bi === 2 && b.bj === 5); kiosk((pk.x0 + pk.x1) / 2 + 12, pk.lot.z1 - 7); kiosk(SIZE * 0.42, SIZE + ROAD / 2 + 16); }
// ---------- the beach: boardwalks, lifeguard towers, a volleyball court, umbrellas with towels and loungers ----------
// Only where things stand and what you bump into lives here; js/beach.js builds how they look.
{
  const br = G.rng(4242), z0 = SIZE + ROAD / 2 + 5, BE = W.beach = { z0, z1: B.z1, walks: [], towers: [], spots: [], rocks: [], castles: [], boards: [] };
  const kx = SIZE * 0.42, clear = (x, z, r) => G.d2(x, z, kx, z0 + 11) > 144 && W.palms.every(t => G.d2(x, z, t.x, t.z) > r * r);
  const post = (x, z, r) => W.circles.push({ x, z, r });
  for (const x of [60, 200, 380, 520, 660, 800]) { BE.walks.push({ x, z1: z0 + 28 }); post(x + 2.6, z0 + 27, 0.15); post(x - 2.6, z0 + 5, 0.35); }
  for (const x of [130, 450, 750]) {
    const z = B.z1 - 22; BE.towers.push({ x, z }); W.solids.push({ x0: x - 1.6, z0: z - 1.6, x1: x + 1.6, z1: z + 1.6, h: 4.6 });
    for (let k = 0; k < 3; k++) { BE.boards.push({ x: x + 4.2, z: z - 1.2 + k * 1.2, c: k }); post(x + 4.2, z - 1.2 + k * 1.2, 0.3); }
  }
  BE.court = { x: 590, z: z0 + 28 }; post(590, z0 + 24, 0.15); post(590, z0 + 32, 0.15);
  const near = (x, z) => BE.walks.some(w => Math.abs(x - w.x) < 6 && z < w.z1 + 3) || BE.towers.some(t => G.d2(x, z, t.x, t.z) < 100) || (Math.abs(x - 590) < 12 && Math.abs(z - BE.court.z) < 8);
  for (let x = -14; x < 840; x += 8 + br() * 8) {
    const z = z0 + 16 + br() * 30, kind = br();
    if (near(x, z) || !clear(x, z, 3.5)) continue;
    const spot = { x, z, c: Math.floor(br() * 5), kind: kind < 0.45 ? 'towels' : kind < 0.8 ? 'loungers' : 'cooler', ball: br() < 0.25 };
    BE.spots.push(spot); post(x, z, 0.15);
    if (spot.kind === 'loungers') for (const dx of [-1.1, 1.1]) W.solids.push({ x0: x + dx - 0.35, z0: z + 0.4, x1: x + dx + 0.35, z1: z + 2.4, h: 0.8 });
  }
  for (const [cx, n] of [[-22, 9], [850, 6]]) for (let k = 0; k < n; k++) { const r = { x: cx + (br() - 0.5) * 16, z: z0 + 18 + br() * 38, r: 0.7 + br() * 1.4, a: br() * 6 }; BE.rocks.push(r); post(r.x, r.z, r.r * 0.9); }
  for (const x of [240, 505, 690]) BE.castles.push({ x, z: B.z1 - 6 });
}
for (const t of W.trees) W.circles.push({ x: t.x, z: t.z, r: 0.5 });
for (const t of W.palms) W.circles.push({ x: t.x, z: t.z, r: 0.4 });
for (const l of W.lamps) W.circles.push({ x: l.x, z: l.z, r: 0.25 });

// ---------- Palmera Bay Airport, east of the city: terminal with jet bridges, tower, hangar, fire station, fuel farm, runway ----------
// Only the layout and what you bump into live here; js/airport.js builds how it all looks.
{
  const ax = SIZE + 40; // west edge of the apron
  const AP = W.airport = {
    road: { x0: SIZE + ROAD / 2, z0: 300 - ROAD / 2, x1: ax, z1: 300 + ROAD / 2 },   // from the city's east road onto the apron
    apron: { x0: ax, z0: 200, x1: ax + 130, z1: 470 },
    taxi: { x0: ax + 130, z0: 380, x1: SIZE + 200, z1: 400 },
    run: { x0: SIZE + 200, z0: 30, x1: SIZE + 245, z1: 650 },
    plane: { x: ax + 78, z: 300, h: 0 },
    // landside: a road up the west side to the drop-off curb in front of the terminal, and the car park
    roads: [{ x0: ax - 28, z0: 128, x1: ax - 14, z1: 300 }, { x0: ax - 28, z0: 128, x1: ax + 124, z1: 146 }],
    curb: { x0: ax + 8, z0: 146, x1: ax + 122, z1: 160 },
    lot: { x0: ax + 6, z0: 62, x1: ax + 124, z1: 124 },
    term: { x0: ax + 8, z0: 160, x1: ax + 122, z1: 196 },
    gates: [{ x: ax + 32, n: 1 }, { x: ax + 96, n: 2 }],          // jet bridges; an airliner parked at each
    tower: { x: ax - 7, z: 236 },        // between the landside road and the apron
    hangar: { x0: ax + 18, z0: 480, x1: ax + 98, z1: 540 },
    fire: { x0: ax + 134, z0: 412, x1: ax + 158, z1: 436 },
    tanks: [{ x: ax - 15, z: 426 }, { x: ax - 15, z: 444 }, { x: ax - 15, z: 462 }],
    radar: { x: SIZE + 263, z: 560 }, sock: { x: SIZE + 262, z: 330 },
    masts: [[ax + 4, 204], [ax + 126, 204], [ax + 4, 466], [ax + 126, 466], [ax + 4, 335], [ax + 126, 335]],
  };
  // the terminal: glass front on the apron, the name on the city side over the drop-off
  addBuilding(AP.term.x0, AP.term.z0, AP.term.x1, AP.term.z1, 14, 'glass', '#e8f1f4', { own: true });
  sign('PALMERA BAY AIRPORT', (AP.term.x0 + AP.term.x1) / 2, 10.6, AP.term.z0 - 0.06, 44, '#1d4e89', '#ffffff', 3.4, Math.PI);
  sign('PALMERA BAY', (AP.term.x0 + AP.term.x1) / 2, 11.2, AP.term.z1 + 0.06, 26, '#1d4e89', '#ffffff', 2.8);
  for (const g of AP.gates) sign('GATE ' + g.n, g.x + 9, 9.2, AP.term.z1 + 0.07, 9, '#f2c230', '#1b1b1b', 1.7);
  // the drop-off canopy's posts, and the posts holding up the roof's overhang over the apron
  for (let x = AP.curb.x0 + 4; x < AP.curb.x1; x += 12) W.circles.push({ x, z: AP.curb.z0 + 1.2, r: 0.3 });
  for (let x = AP.term.x0 + 4; x < AP.term.x1; x += 12) W.circles.push({ x, z: AP.term.z1 + 4, r: 0.35 });
  // jet bridges stand on a rotunda post and a wheeled leg; airliners parked nose-in at each gate
  AP.jets = [];
  for (const g of AP.gates) {
    const jet = { x: g.x, z: AP.term.z1 + 37, h: Math.PI }; AP.jets.push(jet);
    W.circles.push({ x: g.x + 10, z: AP.term.z1 + 8, r: 2.2 }, { x: g.x + 5.4, z: AP.term.z1 + 18.9, r: 0.8 });
    // fuselage, the two engines and the main gear, in the jet's frame (nose toward +z), turned to face the terminal
    for (const [x0, z0, x1, z1] of [[-2, -19, 2, 21], [-7.2, 1, -4.8, 6], [4.8, 1, 7.2, 6]]) W.solids.push({ x0: jet.x - x1, z0: jet.z - z1, x1: jet.x - x0, z1: jet.z - z0, h: 5 });
  }
  const T = AP.tower; addBuilding(T.x - 6, T.z - 6, T.x + 6, T.z + 6, 6, 'office', '#e9e6df', { own: true });
  const H = AP.hangar; addBuilding(H.x0, H.z0, H.x1, H.z1, 18, 'shed', '#c9ccd0', { own: true });
  sign('HANGAR 1', (H.x0 + H.x1) / 2, 14.2, H.z0 - 0.06, 18, '#f2c230', '#1b1b1b', 2.6, Math.PI);
  const F = AP.fire; addBuilding(F.x0, F.z0, F.x1, F.z1, 8, 'office', '#b23a32', { own: true });
  sign('AIRPORT FIRE', (F.x0 + F.x1) / 2, 7.2, F.z0 - 0.06, 14, '#ffffff', '#b23a32', 1.4, Math.PI);
  for (const t of AP.tanks) W.circles.push({ x: t.x, z: t.z, r: 6.2 });
  W.circles.push({ x: AP.radar.x, z: AP.radar.z, r: 2.2 }, { x: AP.sock.x, z: AP.sock.z, r: 0.3 });
  for (const [x, z] of AP.masts) W.circles.push({ x, z, r: 0.45 });
  // the promenade palms stand back from the airport's roads
  const onRoad = (x, z) => [AP.road, ...AP.roads].some(r => x > r.x0 - 1.5 && x < r.x1 + 1.5 && z > r.z0 - 1.5 && z < r.z1 + 1.5);
  W.palms = W.palms.filter(t => !onRoad(t.x, t.z)); W.circles = W.circles.filter(c => !(c.r === 0.4 && onRoad(c.x, c.z)));
  // street lamps along the landside roads and the road in from the city
  const lamp = (x, z, r) => { W.lamps.push({ x, z, r }); W.circles.push({ x, z, r: 0.25 }); };
  for (let z = 140; z < 292; z += 26) if (Math.abs(z - T.z) > 12) lamp(AP.roads[0].x1 + 0.8, z, -Math.PI / 2);
  for (let x = AP.roads[1].x0 + 20; x < AP.roads[1].x1 - 4; x += 26) lamp(x, AP.roads[1].z0 - 0.8, 0);
  // car park bays: cars park nose-in on both sides of an aisle
  const L = AP.lot;
  for (let x = L.x0 + 5; x < L.x1 - 4; x += 6.4) for (const [z, h] of [[L.z0 + 7, Math.PI], [L.z0 + 22, 0], [L.z0 + 40, Math.PI], [L.z0 + 55, 0]]) W.parking.push({ x, z, h, airport: true });
  // the C-17's footprint at walking height (fuselage, belly pods, the four low engines), in its own frame: nose toward +z
  const P = AP.plane, foot = [[-3.5, -17, 3.5, 21], [-5.3, -10, 5.3, 2], [-16.3, 0, -13.4, 7.4], [13.4, 0, 16.3, 7.4], [-9.8, 5.2, -7.6, 10.1], [7.6, 5.2, 9.8, 10.1]];
  AP.planeSolids = [];   // js/flight.js switches these off while the plane is away from its spot
  for (const [x0, z0, x1, z1] of foot) { const o = { x0: P.x + x0, z0: P.z + z0, x1: P.x + x1, z1: P.z + z1, h: 6 }; o.home = [o.x0, o.z0, o.x1, o.z1]; W.solids.push(o); AP.planeSolids.push(o); }
  // static ground vehicles on the apron: baggage tug and carts, a fuel truck, a stairs truck with its platform at the C-17's door (x, z, heading, length, width)
  AP.props = [{ k: 'tug', x: ax + 46, z: 248, h: Math.PI / 2 }, { k: 'carts', x: ax + 54, z: 248, h: Math.PI / 2 }, { k: 'fuel', x: ax + 56, z: 322, h: 0 }, { k: 'stairs', x: ax + 70, z: 318, h: -Math.PI / 2 }];
  const PROP = { tug: [3.2, 1.8], carts: [11, 1.8], fuel: [9, 2.6], stairs: [7, 2.4] };
  for (const q of AP.props) { const [l, w] = PROP[q.k], s = Math.abs(Math.sin(q.h)) > 0.5; W.solids.push({ x0: q.x - (s ? l : w) / 2, z0: q.z - (s ? w : l) / 2, x1: q.x + (s ? l : w) / 2, z1: q.z + (s ? w : l) / 2, h: 2.5 }); }
}

// ---------- spatial grid ----------
const GS = 16, gw = Math.ceil((B.x1 - B.x0) / GS), gh = Math.ceil((B.z1 - B.z0) / GS);
const grid = Array.from({ length: gw * gh }, () => []);
const gAdd = (x0, z0, x1, z1, item) => {
  const i0 = Math.max(0, Math.floor((x0 - B.x0) / GS)), i1 = Math.min(gw - 1, Math.floor((x1 - B.x0) / GS));
  const j0 = Math.max(0, Math.floor((z0 - B.z0) / GS)), j1 = Math.min(gh - 1, Math.floor((z1 - B.z0) / GS));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) grid[j * gw + i].push(item);
};
for (const b of W.buildings) if (!b.walk && !b.hollow) gAdd(b.x0, b.z0, b.x1, b.z1, b);
for (const o of W.solids) gAdd(o.x0, o.z0, o.x1, o.z1, o);
W.addSolid = (x0, z0, x1, z1, h = 2.5) => { const o = { x0, z0, x1, z1, h }; W.solids.push(o); gAdd(x0, z0, x1, z1, o); return o; };
for (const c of W.circles) { c.circle = true; gAdd(c.x - c.r, c.z - c.r, c.x + c.r, c.z + c.r, c); }
W.near = (x, z) => { const i = Math.floor((x - B.x0) / GS), j = Math.floor((z - B.z0) / GS); return (i < 0 || j < 0 || i >= gw || j >= gh) ? [] : grid[j * gw + i]; };

// push circle (p.x,p.z,r) out of static geometry; returns deepest contact normal or null
W.collide = (p, r, swim) => {
  let hit = null;
  const i0 = Math.floor((p.x - r - B.x0) / GS), i1 = Math.floor((p.x + r - B.x0) / GS), j0 = Math.floor((p.z - r - B.z0) / GS), j1 = Math.floor((p.z + r - B.z0) / GS);
  const seen = new Set();
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    if (i < 0 || j < 0 || i >= gw || j >= gh) continue;
    for (const o of grid[j * gw + i]) {
      if (seen.has(o)) continue; seen.add(o);
      if (p.jy && o.h != null && p.jy > o.h - 0.05) continue;   // jumping clear over something low
      let nx, nz, pen;
      if (o.circle) {
        const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), rr = r + o.r;
        if (d >= rr || d < 1e-6) continue; nx = dx / d; nz = dz / d; pen = rr - d;
      } else {
        const cx = G.clamp(p.x, o.x0, o.x1), cz = G.clamp(p.z, o.z0, o.z1), dx = p.x - cx, dz = p.z - cz, dd = dx * dx + dz * dz;
        if (dd >= r * r) continue;
        if (dd > 1e-8) { const d = Math.sqrt(dd); nx = dx / d; nz = dz / d; pen = r - d; }
        else { const l = p.x - o.x0, rr = o.x1 - p.x, t = p.z - o.z0, bt = o.z1 - p.z, m = Math.min(l, rr, t, bt);
          if (m === l) { nx = -1; nz = 0; pen = l + r; } else if (m === rr) { nx = 1; nz = 0; pen = rr + r; } else if (m === t) { nx = 0; nz = -1; pen = t + r; } else { nx = 0; nz = 1; pen = bt + r; } }
      }
      p.x += nx * pen; p.z += nz * pen;
      if (!hit || pen > hit.pen) hit = { nx, nz, pen, o };
    }
  }
  // swimmers can go off the edge into the sea, out to a limit
  if (swim) {
    const ih = G.isle && G.isle.collide(p, r); if (ih) hit = ih;
    const L = W.SEA_OUT, x = G.clamp(p.x, B.x0 - L, B.x1 + L), z = G.clamp(p.z, B.z0 - L, B.z1 + L);
    if (x !== p.x || z !== p.z) { const nx = Math.sign(x - p.x), nz = Math.sign(z - p.z); p.x = x; p.z = z; hit = { nx, nz, pen: 0.1, edge: true }; }
    return hit;
  }
  // island edge (sea wall)
  const e = [[p.x - r - B.x0 - 2, 1, 0], [B.x1 - 2 - p.x - r, -1, 0], [p.z - r - B.z0 - 2, 0, 1], [B.z1 - 2 - p.z - r, 0, -1]];
  for (const [d, nx, nz] of e) if (d < 0) { p.x -= nx * d; p.z -= nz * d; if (!hit || -d > hit.pen) hit = { nx, nz, pen: -d, edge: true }; }
  return hit;
};
// is a straight line between two points free of buildings (coarse)
W.clearLine = (ax, az, bx, bz) => {
  const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / 6);
  for (let s = 1; s < steps; s++) { const x = G.lerp(ax, bx, s / steps), z = G.lerp(az, bz, s / steps); for (const o of W.near(x, z)) if (!o.circle && x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1) return false; }
  return true;
};
W.onRoad = (x, z) => {
  if (x < -ROAD / 2 || z < -ROAD / 2 || x > SIZE + ROAD / 2 || z > SIZE + ROAD / 2) return false;
  const dx = Math.abs(x - Math.round(x / CELL) * CELL), dz = Math.abs(z - Math.round(z / CELL) * CELL);
  return dx < ROAD / 2 || dz < ROAD / 2;
};
// the sea around the island: surface height, how far out from land a point is, and the sea floor there.
// Off the beach (south) the sand slopes gently into the water; off the sea walls it's deep right away.
W.SEA_Y = -1.2; W.SEA_OUT = 420; W.FLOOR = -14;
W.seaAt = (x, z) => {
  const dx = Math.max(B.x0 - x, 0, x - B.x1), dz = Math.max(B.z0 - z, 0, z - B.z1), d = Math.hypot(dx, dz);
  if (d <= 0) return { d: 0, floor: 0, land: true };
  const isle = G.isle && G.isle.groundAt(x, z);   // the secret mission's island, way out past the beach
  if (isle != null) return { d: 0, floor: isle, land: false, depth: W.SEA_Y - isle, isle: true };
  const beach = z > B.z1 && x > B.x0 && x < B.x1;
  const floor = Math.max(W.FLOOR, beach ? 0.13 - (z - B.z1) * 0.25 : W.SEA_Y - 3 - d * 0.25);
  return { d, floor, land: false, depth: W.SEA_Y - floor };
};
W.nodePos = (i, j) => ({ x: i * CELL, z: j * CELL });
W.nearestNode = (x, z) => ({ i: G.clamp(Math.round(x / CELL), 0, N - 1), j: G.clamp(Math.round(z / CELL), 0, N - 1) });
// a random sidewalk point (for peds / pickups)
W.sidewalkPoint = (r = Math.random) => {
  const b = W.blocks[Math.floor(r() * W.blocks.length)], side = Math.floor(r() * 4), t = r();
  const x = side < 2 ? G.lerp(b.x0 + 2, b.x1 - 2, t) : side === 2 ? b.x0 + 1.6 : b.x1 - 1.6;
  const z = side >= 2 ? G.lerp(b.z0 + 2, b.z1 - 2, t) : side === 0 ? b.z0 + 1.6 : b.z1 - 1.6;
  return { x, z, b };
};

// ---------- build meshes ----------
W.build = (scene) => {
  // sea
  // see-through enough to spot what swims under it; a dark sea floor below, and the beach sloping down to it
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshPhongMaterial({ color: 0x1f8fa3, shininess: 80, specular: 0x88ccdd, transparent: true, opacity: 0.8 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(SIZE / 2, W.SEA_Y, SIZE / 2); sea.receiveShadow = true; sea.renderOrder = 1; scene.add(sea); W.sea = sea;
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshLambertMaterial({ color: 0x15414d }));
  bed.rotation.x = -Math.PI / 2; bed.position.set(SIZE / 2, W.FLOOR, SIZE / 2); scene.add(bed);
  // wet sand slopes down under the water
  { const run = (0.13 - W.FLOOR) / 0.25, g = new THREE.BufferGeometry(), y0 = 0.13, y1 = W.FLOOR, z0 = B.z1, z1 = B.z1 + run;
    g.setAttribute('position', new THREE.Float32BufferAttribute([B.x0, y0, z0, B.x0, y1, z1, B.x1, y1, z1, B.x0, y0, z0, B.x1, y1, z1, B.x1, y0, z0], 3)); g.computeVertexNormals();
    const slope = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x9c8558 })); slope.receiveShadow = true; scene.add(slope); }
  // land base (asphalt) + beach
  const land = new THREE.Mesh(new THREE.PlaneGeometry(B.x1 - B.x0, B.z1 - B.z0), W.roadMat = new THREE.MeshPhongMaterial({ map: asphalt, bumpMap: asphaltBump, bumpScale: 0.12, specular: 0x000000, shininess: 70 }));   // wet roads shine (js/weather.js)
  land.rotation.x = -Math.PI / 2; land.position.set((B.x0 + B.x1) / 2, 0, (B.z0 + B.z1) / 2); land.receiveShadow = true; scene.add(land);
  const ground = new GeoB(), marks = new GeoB();
  // land edge walls (sides of the island)
  ground.box(B.x0, W.FLOOR, B.z0, B.x1, 0, B.z1, C('#8d8a80'), { top: false });
  // outer strip: promenade (grass) and beach
  const grass = C('#7aa862'), sand = C('#dcc896'), walk = C('#aaa497');   // muted: real grass, sand and concrete are greyer than paint
  ground.flat(B.x0, B.z0, B.x1, -ROAD / 2 - 0.01, 0.12, grass);
  ground.flat(B.x0, -ROAD / 2, -ROAD / 2, SIZE + ROAD / 2, 0.12, grass);
  ground.flat(SIZE + ROAD / 2, -ROAD / 2, B.x1, SIZE + ROAD / 2, 0.12, grass);
  ground.flat(B.x0, SIZE + ROAD / 2, B.x1, SIZE + ROAD / 2 + 5, 0.14, walk);
  ground.flat(B.x0, SIZE + ROAD / 2 + 5, B.x1, B.z1, 0.13, sand);
  // airport: concrete apron and taxiway, an access road, the runway and its paint
  const AP = W.airport;
  if (AP) {
    const conc = C('#b3b0a8'), tar = C('#4a4e55'), paint = C('#f4f1e6'), yel = C('#f2c230'), R = AP.run, rc = (R.x0 + R.x1) / 2;
    for (const r of [AP.apron, AP.taxi]) ground.flat(r.x0, r.z0, r.x1, r.z1, 0.15, conc);
    ground.flat(AP.road.x0, AP.road.z0, AP.road.x1, AP.road.z1, 0.15, tar);
    ground.flat(R.x0, R.z0, R.x1, R.z1, 0.16, tar);
    for (let z = R.z0 + 70; z < R.z1 - 80; z += 45) marks.flat(rc - 0.5, z, rc + 0.5, z + 24, 0.18, paint);         // centre line
    for (const x of [R.x0 + 1, R.x1 - 1.6]) marks.flat(x, R.z0 + 3, x + 0.6, R.z1 - 3, 0.18, paint);                    // edge lines
    for (const [za, zb] of [[R.z0 + 8, R.z0 + 38], [R.z1 - 38, R.z1 - 8]]) for (let k = 0; k < 8; k++) {             // threshold piano keys
      const x = k < 4 ? R.x0 + 4 + k * 4 : R.x1 - 4 - (8 - k) * 4 + 1.8; marks.flat(x, za, x + 1.8, zb, 0.18, paint);
    }
    const tc = (AP.taxi.z0 + AP.taxi.z1) / 2; marks.flat(AP.taxi.x0 - 40, tc - 0.25, R.x0, tc + 0.25, 0.17, yel); // taxi line onto the runway
    const P = AP.plane; marks.flat(P.x - 0.25, P.z - 60, P.x + 0.25, AP.taxi.z0 - 2, 0.17, yel);                       // lead-in line to the parked plane
    marks.flat(P.x - 0.25, AP.taxi.z0 - 2, AP.taxi.x0 - 40, AP.taxi.z0 - 1.5, 0.17, yel);
    marks.flat(AP.taxi.x0 - 40, AP.taxi.z0 - 2, AP.taxi.x0 - 39.5, tc, 0.17, yel);
  }
  // blocks: sidewalk box + lot surface
  for (const b of W.blocks) {
    ground.box(b.x0, 0, b.z0, b.x1, 0.2, b.z1, C('#a39e94'), { side: C('#86827a') });   // a mid warm-grey sidewalk, not near-white
    ground.flat(b.lot.x0, b.lot.z0, b.lot.x1, b.lot.z1, 0.24, C(b.ground).multiplyScalar(0.86));
    if (b.pools) for (const p of b.pools) ground.flat(p.x - 2.5, p.z - 1.6, p.x + 2.5, p.z + 1.6, 0.27, C('#3fc6e0'));
    if (b.special === 'park') { ground.flat(b.lot.x0, (b.z0 + b.z1) / 2 - 1.5, b.lot.x1, (b.z0 + b.z1) / 2 + 1.5, 0.26, C('#e3d6b8')); ground.flat((b.x0 + b.x1) / 2 - 1.5, b.lot.z0, (b.x0 + b.x1) / 2 + 1.5, b.lot.z1, 0.26, C('#e3d6b8')); }
    if (b.fountain) { const f = b.fountain; ground.box(f.x - 4, 0.2, f.z - 4, f.x + 4, 0.9, f.z + 4, C('#e8e1d3')); ground.flat(f.x - 3.3, f.z - 3.3, f.x + 3.3, f.z + 3.3, 0.92, C('#57c7de')); ground.box(f.x - 0.5, 0.9, f.z - 0.5, f.x + 0.5, 2.6, f.z + 0.5, C('#e8e1d3')); }
    if (b.special === 'lot') for (const p of W.parking) if (W.blockAt(p.x, p.z) === b) marks.flat(p.x - 3.15, p.z - 2.6, p.x - 3.0, p.z + 2.6, 0.27, C('#f5f5f0'));
  }
  // road markings
  const white = C('#d6d5cf'), yellow = C('#c9a548');   // worn road paint: off-white and a dusty yellow
  for (let k = 0; k < N; k++) for (let s = 0; s < N - 1; s++) {
    const a = s * CELL + ROAD / 2 + 1, b2 = (s + 1) * CELL - ROAD / 2 - 1, c = k * CELL;
    // horizontal road (along x) at z=c ; vertical road (along z) at x=c
    marks.flat(a, c - 0.35, b2, c - 0.2, 0.02, yellow); marks.flat(a, c + 0.2, b2, c + 0.35, 0.02, yellow);
    marks.flat(c - 0.35, a, c - 0.2, b2, 0.02, yellow); marks.flat(c + 0.2, a, c + 0.35, b2, 0.02, yellow);
    for (let t = a + 1; t < b2 - 3; t += 7) for (const o of [-ROAD / 4, ROAD / 4]) { marks.flat(t, c + o - 0.1, t + 3, c + o + 0.1, 0.02, white); marks.flat(c + o - 0.1, t, c + o + 0.1, t + 3, 0.02, white); }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = i * CELL, z = j * CELL, h = ROAD / 2;
    for (let t = -h + 1; t < h - 0.5; t += 1.6) {
      marks.flat(x + t, z - h - 3, x + t + 0.8, z - h - 0.3, 0.02, white); marks.flat(x + t, z + h + 0.3, x + t + 0.8, z + h + 3, 0.02, white);
      marks.flat(x - h - 3, z + t, x - h - 0.3, z + t + 0.8, 0.02, white); marks.flat(x + h + 0.3, z + t, x + h + 3, z + t + 0.8, 0.02, white);
    }
  }
  const gm = ground.mesh(W.groundMat = new THREE.MeshLambertMaterial({ vertexColors: true }), false); scene.add(gm);
  // the ground has no UVs: sample the concrete texture by world position instead (speckle everywhere, slab joints on grey paving)
  W.groundMat.onBeforeCompile = (sh) => {
    sh.uniforms.concreteMap = { value: W.tex.concrete };
    sh.vertexShader = 'varying vec3 vGPos;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vGPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'uniform sampler2D concreteMap;\nvarying vec3 vGPos;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec4 cg = texture2D(concreteMap, vGPos.xz / 3.0), cb = texture2D(concreteMap, vGPos.xz / 41.0 + 0.37);
      float sat = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b) - min(min(diffuseColor.r, diffuseColor.g), diffuseColor.b);
      float paved = 1.0 - smoothstep(0.05, 0.13, sat);
      diffuseColor.rgb *= (0.86 + cg.r * 0.28) * (0.9 + cb.r * 0.2) * (1.0 - cg.g * 0.3 * paved);`);
  };
  const mm = marks.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), false); mm.receiveShadow = true; scene.add(mm);
  scene.add(roadGrime());

  // buildings
  const fac = {}, roof = new GeoB();
  for (const k in facade) fac[k] = new GeoB();
  const roofC = C('#8a8f96'), tile = C('#c8664a');
  for (const b of W.buildings) {
    if (b.kit || b.hidden || b.own) continue;   // own: js/airport.js draws it
    const dims = { glass: [4, 3.8], office: [4, 3.4], house: [3.2, 3.2], shed: [5, 10], marble: [4, 5] }[b.style];
    const fo = { us: dims[0] * BAYS, vs: dims[1] * BAYS, uo: Math.floor(rnd() * BAYS) / BAYS, top: false };
    if (b.hollow) { // thin outer walls with a doorway in the middle of the front
      const cx = (b.x0 + b.x1) / 2, t = 0.3, dw = b.door, F = fac[b.style];
      for (const [x0, y0, z0, x1, y1, z1] of [[b.x0, 0.2, b.z0, b.x1, b.h, b.z0 + t], [b.x0, 0.2, b.z0, b.x0 + t, b.h, b.z1], [b.x1 - t, 0.2, b.z0, b.x1, b.h, b.z1], [b.x0, 0.2, b.z1 - t, cx - dw, b.h, b.z1], [cx + dw, 0.2, b.z1 - t, b.x1, b.h, b.z1], [cx - dw, b.doorH || 3, b.z1 - t, cx + dw, b.h, b.z1]]) F.box(x0, y0, z0, x1, y1, z1, b.col, fo);
    } else fac[b.style].box(b.x0, b.y0 || 0.2, b.z0, b.x1, b.h, b.z1, b.col, fo);
    if (b.gable) { roof.gable(b.x0 - 0.4, b.h, b.z0 - 0.4, b.x1 + 0.4, b.z1 + 0.4, 2.4, tile); continue; }
    const rc = b.style === 'glass' ? C('#6f7a84') : roofC;
    roof.flat(b.x0, b.z0, b.x1, b.z1, b.h, rc);
    roof.box(b.x0, b.h, b.z0, b.x1, b.h + 0.8, b.z0 + 0.5, C('#a7adb3')); roof.box(b.x0, b.h, b.z1 - 0.5, b.x1, b.h + 0.8, b.z1, C('#a7adb3'));
    roof.box(b.x0, b.h, b.z0, b.x0 + 0.5, b.h + 0.8, b.z1, C('#a7adb3')); roof.box(b.x1 - 0.5, b.h, b.z0, b.x1, b.h + 0.8, b.z1, C('#a7adb3'));
    if (b.h > 14) { const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2; roof.box(cx - 3, b.h, cz - 2, cx + 1, b.h + 2.2, cz + 2, C('#c4c8cc')); roof.box(cx + 2, b.h, cz - 1, cx + 4, b.h + 1.4, cz + 1, C('#b0b5ba')); }
    if (b.stripe) roof.box(b.x0 - 0.05, 3.2, b.z0 - 0.05, b.x1 + 0.05, 4.4, b.z1 + 0.05, C(b.stripe), { top: false });
    if (b.cross) { const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2; roof.flat(cx - 6, cz - 1.8, cx + 6, cz + 1.8, b.h + 0.05, C('#e0372b')); roof.flat(cx - 1.8, cz - 6, cx + 1.8, cz + 6, b.h + 0.06, C('#e0372b')); }
    if (b.sign) { const cx = (b.x0 + b.x1) / 2; roof.box(cx - 7, 0.2, b.z1, cx + 7, 5.5, b.z1 + 0.3, C('#3a3a3a')); }
  }
  // bank porticos, columns, shop awnings
  for (const c of W.columns) roof.box(c.x - 0.6, 0.2, c.z - 0.6, c.x + 0.6, c.h, c.z + 0.6, C('#f4f0e6'));
  for (const p of W.porticos) { roof.box(p.x0, p.y, p.z0, p.x1, p.y + 1.6, p.z1, C('#efe9dc')); roof.box(p.x0 - 1, 0.2, p.z1 - 0.2, p.x1 + 1, 0.55, p.z1 + 1.6, C('#e2dccd')); }
  for (const a of W.awnings) roof.box(a.x0, 3.1, a.z, a.x1, 3.4, a.z + 1.8, C(a.c));
  for (const k in fac) {
    // windows mirror the sky and the street across from them (W.envMap, filled in by js/game.js) and glint in the sun;
    // the safe graphics setting keeps the plain material
    const mat = G.gfx && G.gfx.safe ? new THREE.MeshLambertMaterial({ map: facade[k], vertexColors: true, emissive: 0xffffff, emissiveMap: facadeNight[k], emissiveIntensity: 0 })
      : new THREE.MeshPhongMaterial({ map: facade[k], vertexColors: true, emissive: 0xffffff, emissiveMap: facadeNight[k], emissiveIntensity: 0,
        specularMap: facadeGlass[k], specular: 0x8a8a8a, shininess: 90, combine: THREE.MixOperation, reflectivity: 0 });
    mat.userData.reflect = W.REFLECT[k]; (W.glassMats = W.glassMats || []).push(mat);
    W.nightMats.push(mat); scene.add(fac[k].mesh(mat));
  }
  // materials for the city building set; *GLOW textured parts are windows that light up at night
  const KTEX = { Paramount: 'paramount', FillerBuildings1: 'filler', Basketball: 'court', Clinic: 'clinic', LMProjects: 'projects', Laundrymat: 'laundry', FishFactory: 'factory', Pawnshop: 'pawn', CityProps: 'props' }, kitTex = {}, kitMats = {};
  const kitMat = mn => kitMats[mn] || (kitMats[mn] = (() => {
    const solid = { RedGLOW: 0xff2a1a, GreenGlow: 0x22ff44 }[mn];
    if (solid) return new THREE.MeshBasicMaterial({ color: solid });
    if (/^WhiteGlow/.test(mn)) { const m = new THREE.MeshLambertMaterial({ color: 0xe8e4d8, emissive: 0xfff1c9, emissiveIntensity: 0 }); W.nightMats.push(m); return m; }
    const file = KTEX[Object.keys(KTEX).find(k => mn.startsWith(k))];
    const tex = kitTex[file] || (kitTex[file] = (() => { const t = new THREE.TextureLoader().load('img/city/' + file + '.jpg'); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; })());
    if (!/GLOW$/.test(mn)) return new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide });
    const m = new THREE.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0, side: THREE.DoubleSide }); W.nightMats.push(m); return m;
  })());
  const kitGeo = (part, s) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(part.p.map(v => v / 100 * s), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(part.n.map(v => v / 100), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(part.u.map(v => v / 2048), 2)); g.setIndex(part.i); return g;
  };
  // city building set: one merged mesh per material; the *GLOW parts are the windows that light up at night
  {
    const groups = {}, items = W.buildings.filter(b => b.kit).concat(W.stoplights.map(t => ({ kit: 'stoplights', cx: t.x, cz: t.z, rot: t.rot, s: 1.2 })));
    for (const b of items) for (const [mn, part] of Object.entries(G.cityKit[b.kit].parts)) (groups[mn] = groups[mn] || []).push([b, part]);
    for (const [mn, list] of Object.entries(groups)) {
      let nv = 0, ni = 0; for (const [, q] of list) { nv += q.p.length / 3; ni += q.i.length; }
      const P = new Float32Array(nv * 3), Nn = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = new Uint32Array(ni);
      let v = 0, ii = 0;
      for (const [b, q] of list) {
        const c = Math.cos(b.rot), sn = Math.sin(b.rot), base = v, hs = b.s || 1;
        for (let k = 0; k < q.p.length; k += 3, v++) {
          const x = q.p[k] / 100 * hs, z = q.p[k + 2] / 100 * hs, nx = q.n[k] / 100, nz = q.n[k + 2] / 100;
          P[v * 3] = b.cx + x * c + z * sn; P[v * 3 + 1] = q.p[k + 1] / 100 + 0.21; P[v * 3 + 2] = b.cz - x * sn + z * c;
          Nn[v * 3] = nx * c + nz * sn; Nn[v * 3 + 1] = q.n[k + 1] / 100; Nn[v * 3 + 2] = -nx * sn + nz * c;
          U[v * 2] = q.u[k / 3 * 2] / 2048; U[v * 2 + 1] = q.u[k / 3 * 2 + 1] / 2048;
        }
        for (const t of q.i) I[ii++] = base + t;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(I, 1));
      const mat = kitMat(mn), m = new THREE.Mesh(g, mat); m.castShadow = !mat.emissiveMap; m.receiveShadow = true; scene.add(m);
    }
  }
  // lakes: a sandy rim and the water, both with rounded corners; then the wooden docks
  const rounded = (l, pad, rad) => { const x0 = l.x0 - pad, x1 = l.x1 + pad, z0 = l.z0 - pad, z1 = l.z1 + pad, sh = new THREE.Shape();
    sh.moveTo(x0 + rad, z0); sh.lineTo(x1 - rad, z0); sh.quadraticCurveTo(x1, z0, x1, z0 + rad); sh.lineTo(x1, z1 - rad); sh.quadraticCurveTo(x1, z1, x1 - rad, z1);
    sh.lineTo(x0 + rad, z1); sh.quadraticCurveTo(x0, z1, x0, z1 - rad); sh.lineTo(x0, z0 + rad); sh.quadraticCurveTo(x0, z0, x0 + rad, z0);
    const g = new THREE.ShapeGeometry(sh, 6); g.rotateX(Math.PI / 2); return g; };
  W.waterMat = new THREE.MeshPhongMaterial({ color: 0x2f8fb5, shininess: 90, specular: 0x9fd8ff, transparent: true, opacity: 0.92, side: THREE.DoubleSide });
  for (const l of W.lakes) {
    const rim = new THREE.Mesh(rounded(l, 1.6, 9), new THREE.MeshLambertMaterial({ color: 0xd9c9a0, side: THREE.DoubleSide })); rim.position.y = 0.29; rim.receiveShadow = true; scene.add(rim);
    const wat = new THREE.Mesh(rounded(l, 0, 8), W.waterMat); wat.position.y = 0.32; wat.receiveShadow = true; scene.add(wat);
  }
  if (W.buildBeach) W.buildBeach(scene);
  // the parked C-17 (js/plane.js): positions in cm, normals x100, uv x4096
  if (W.airport && G.planeModel) {
    const tex = new THREE.TextureLoader().load('img/plane.jpg'); tex.flipY = false; tex.anisotropy = 4;
    const mat = new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }), P = W.airport.plane;
    P.obj = new THREE.Group(); P.obj.position.set(P.x, 0.15 + W.GEAR, P.z); P.obj.rotation.y = P.h; scene.add(P.obj);   // one group, so the plane can be flown
    for (const part of ['body', 'door']) {
      const M = G.planeModel[part], g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(M.p.map(v => v / 100), 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(M.n.map(v => v / 100), 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(M.u.map(v => v / 4096), 2)); g.setIndex(M.i);
      const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; P.obj.add(m);
    }
    // landing gear: twin nose wheels and two four-wheel bogies under each side pod; the plane stands W.GEAR higher on them
    const gear = new THREE.Group(), base = -0.15 - W.GEAR, R = 0.62;
    const tyreG = new THREE.CylinderGeometry(R, R, 0.42, 14); tyreG.rotateZ(Math.PI / 2);
    const hubG = new THREE.CylinderGeometry(R * 0.5, R * 0.5, 0.44, 10); hubG.rotateZ(Math.PI / 2);
    const tyreM = new THREE.MeshLambertMaterial({ color: 0x1c1c1e }), hubM = new THREE.MeshLambertMaterial({ color: 0xb9bdc2 }), strutM = new THREE.MeshLambertMaterial({ color: 0x8d9298 });
    const wheel = (x, z) => { for (const [G2, M2] of [[tyreG, tyreM], [hubG, hubM]]) { const w = new THREE.Mesh(G2, M2); w.position.set(x, base + R, z); w.castShadow = true; gear.add(w); } };
    const strut = (x, z, top, w = 0.22) => { const s = new THREE.Mesh(new THREE.BoxGeometry(w, top - base - R, w), strutM); s.position.set(x, (top + base + R) / 2, z); s.castShadow = true; gear.add(s); };
    for (const x of [-0.3, 0.3]) wheel(x, 15.6);
    strut(0, 15.6, 0.2, 0.3);
    const axle = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 0.14), strutM); axle.position.set(0, base + R, 15.6); gear.add(axle);
    for (const sx of [-1, 1]) for (const z of [-4.4, -2.9, 1.9, 3.4]) { wheel(sx * 3.45, z); wheel(sx * 4.4, z); }
    for (const sx of [-1, 1]) for (const z of [-3.65, 2.65]) {
      strut(sx * 3.92, z, 0.3, 0.32);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 1.9), strutM); beam.position.set(sx * 3.92, base + R + 0.1, z); gear.add(beam);
    }
    P.obj.add(gear); P.gear = gear;
  }
  if (W.wharves.length && G.wharfModel) {
    const M = G.wharfModel, tex = new THREE.TextureLoader().load('img/wharf.jpg'); tex.flipY = false; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    const mat = new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide });
    for (const w of W.wharves) {
      const g = new THREE.BufferGeometry();
      // deck top (270 cm in the model) sits just above the ground; the legs sink into the lake
      g.setAttribute('position', new THREE.Float32BufferAttribute(M.p.map((v, k) => k % 3 === 1 ? (v - 270) / 100 * w.s + 0.46 : v / 100 * w.s), 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(M.n.map(v => v / 100), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(M.u.map(v => v / 2048), 2)); g.setIndex(M.i);
      const m = new THREE.Mesh(g, mat); m.position.set(w.x, 0, w.z); m.rotation.y = w.rot; m.castShadow = true; m.receiveShadow = true; scene.add(m);
    }
  }
  // signs with lettering (glow at night)
  for (const sg of W.signs) {
    const tex = canvasTex(512, 128, (g) => {
      g.fillStyle = sg.bg; g.fillRect(0, 0, 512, 128); g.strokeStyle = sg.fg; g.lineWidth = 6; g.strokeRect(8, 8, 496, 112);
      g.fillStyle = sg.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
      let fs = 72; do { g.font = `900 ${fs}px Impact, "Arial Black", sans-serif`; fs -= 4; } while (g.measureText(sg.text).width > 460 && fs > 20);
      g.fillText(sg.text, 256, 68);
    }, false);
    const mat = new THREE.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.05 });
    W.signMats = W.signMats || []; W.signMats.push(mat);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sg.w, sg.h), mat); m.position.set(sg.x, sg.y, sg.z); m.rotation.y = sg.ry || 0; scene.add(m);
  }
  scene.add(roof.mesh(new THREE.MeshLambertMaterial({ vertexColors: true })));

  // trees, palms, lamps (instanced)
  const dummy = new THREE.Object3D();
  const inst = (geo, mat, list, fn) => {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((it, k) => { dummy.position.set(it.x, 0, it.z); dummy.rotation.set(0, it.r || 0, 0); dummy.scale.set(1, 1, 1); fn && fn(it, dummy); dummy.updateMatrix(); m.setMatrixAt(k, dummy.matrix); });
    m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
  };
  const trunk = new THREE.CylinderGeometry(0.22, 0.32, 3, 6); trunk.translate(0, 1.5, 0);
  const crown = new THREE.IcosahedronGeometry(2.4, 0); crown.translate(0, 4.4, 0);
  const brown = new THREE.MeshLambertMaterial({ color: 0x7a5236 });
  inst(trunk, brown, W.trees, (t, d) => d.scale.setScalar(t.s));
  inst(crown, new THREE.MeshPhongMaterial({ color: 0x4f9a46, flatShading: true, shininess: 0 }), W.trees, (t, d) => { d.scale.setScalar(t.s); d.rotation.y = t.x; });
  // palms: the player's "palmera" model, one mesh with a colour per part
  const palmGeo = (() => {
    const P = [], C = [], col = new THREE.Color();
    for (const part of G.palmModel.parts) { col.set(part.c); for (let i = 0; i < part.p.length; i += 3) { P.push(part.p[i] / 100, part.p[i + 1] / 100, part.p[i + 2] / 100); C.push(col.r, col.g, col.b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
  })();
  inst(palmGeo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), W.palms, (t, d) => { d.rotation.set(Math.sin(t.z) * 0.06, t.x * 1.7 + t.z, Math.sin(t.x) * 0.06); d.scale.setScalar(0.85 + (Math.sin(t.x * 3.1 + t.z) * 0.5 + 0.5) * 0.3); });
  // street lamps: the building set's lamp at 70% size (pole at the origin, arm along +z)
  const LP = G.cityKit.lamp.parts;
  inst(kitGeo(LP.CityProps, 0.7), kitMat('CityProps'), W.lamps);
  W.lampHeads = inst(kitGeo(LP.WhiteGlow, 0.7), new THREE.MeshLambertMaterial({ color: 0xfff1c9, emissive: 0xffe2a0, emissiveIntensity: 0 }), W.lamps);
  // pools of lamp light on the ground, shown at night
  const glowTex = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,220,150,1)'); gr.addColorStop(0.5, 'rgba(255,200,120,0.35)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }, false);
  const glowGeo = new THREE.PlaneGeometry(10, 10); glowGeo.rotateX(-Math.PI / 2);
  W.lampGlow = new THREE.InstancedMesh(glowGeo, new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }), W.lamps.length);
  W.lamps.forEach((l, k) => { dummy.position.set(l.x + Math.sin(l.r) * 2, 0.32, l.z + Math.cos(l.r) * 2); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); W.lampGlow.setMatrixAt(k, dummy.matrix); });
  W.lampGlow.visible = false; scene.add(W.lampGlow);
  W.lampHeads.castShadow = false;
  if (W.buildAirport) W.buildAirport(scene);
  W.minimap();
};

// ---------- minimap base image ----------
W.minimap = () => {
  const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'), sc = S / (B.x1 - B.x0 + 160), ox = B.x0 - 80, oz = B.z0 - 80 - ((B.x1 - B.x0) - (B.z1 - B.z0)) / 2;
  W.mapT = { sc, ox, oz, S };
  const X = x => (x - ox) * sc, Z = z => (z - oz) * sc;
  g.fillStyle = '#1f8fa3'; g.fillRect(0, 0, S, S);
  g.fillStyle = '#86c06e'; g.fillRect(X(B.x0), Z(B.z0), (B.x1 - B.x0) * sc, (B.z1 - B.z0) * sc);
  g.fillStyle = '#f1dca6'; g.fillRect(X(B.x0), Z(SIZE + ROAD / 2 + 5), (B.x1 - B.x0) * sc, (B.z1 - SIZE - ROAD / 2 - 5) * sc);
  g.fillStyle = '#4a4e55';
  for (let k = 0; k < N; k++) { g.fillRect(X(-ROAD / 2), Z(k * CELL - ROAD / 2), (SIZE + ROAD) * sc, ROAD * sc); g.fillRect(X(k * CELL - ROAD / 2), Z(-ROAD / 2), ROAD * sc, (SIZE + ROAD) * sc); }
  for (const b of W.blocks) { g.fillStyle = '#c8c2b6'; g.fillRect(X(b.x0), Z(b.z0), (b.x1 - b.x0) * sc, (b.z1 - b.z0) * sc); g.fillStyle = b.ground; g.fillRect(X(b.lot.x0), Z(b.lot.z0), (b.lot.x1 - b.lot.x0) * sc, (b.lot.z1 - b.lot.z0) * sc); }
  for (const l of W.lakes) { g.fillStyle = '#4fb3d4'; g.fillRect(X(l.x0), Z(l.z0), (l.x1 - l.x0) * sc, (l.z1 - l.z0) * sc); }
  const AP = W.airport;
  if (AP) {
    const R = AP.run, P = AP.plane;
    g.fillStyle = '#b3b0a8'; for (const r of [AP.apron, AP.taxi]) g.fillRect(X(r.x0), Z(r.z0), (r.x1 - r.x0) * sc, (r.z1 - r.z0) * sc);
    g.fillStyle = '#4a4e55'; for (const r of [AP.road, R, ...AP.roads, AP.lot]) g.fillRect(X(r.x0), Z(r.z0), (r.x1 - r.x0) * sc, (r.z1 - r.z0) * sc);
    g.fillStyle = '#f4f4f4'; for (const j of AP.jets) { g.fillRect(X(j.x - 2), Z(j.z - 20), 4 * sc, 40 * sc); g.fillRect(X(j.x - 15), Z(j.z - 2), 30 * sc, 5 * sc); g.fillRect(X(j.x - 6), Z(j.z + 15), 12 * sc, 3 * sc); }
    g.fillStyle = '#ffffff'; for (let z = R.z0 + 70; z < R.z1 - 80; z += 45) g.fillRect(X((R.x0 + R.x1) / 2 - 0.8), Z(z), 1.6 * sc, 24 * sc);
    g.fillStyle = '#5b6470'; g.fillRect(X(P.x - 3.2), Z(P.z - 38), 6.4 * sc, 60 * sc); g.fillRect(X(P.x - 30), Z(P.z), 60 * sc, 6 * sc); g.fillRect(X(P.x - 9), Z(P.z - 36), 18 * sc, 4 * sc); // the plane, from above
  }
  for (const b of W.buildings) { if (b.hidden) continue; g.fillStyle = b.walk ? '#7aa384' : b.gable ? '#c8664a' : b.style === 'glass' ? '#7d93a6' : '#a59d92'; g.fillRect(X(b.x0), Z(b.z0), (b.x1 - b.x0) * sc, (b.z1 - b.z0) * sc); }
  W.mapCanvas = cv;
};

// ---------- the big map (M): a detailed aerial-style picture of the land, cropped to it ----------
// Asphalt with kerbs, lane lines and crosswalks, shaded roofs with shadows, parks with their trees, shoreline,
// beach, the airport's runway markings and district names. Built the first time the map is opened.
W.bigMap = () => {
  const M = 26, PX = 2, x0 = B.x0 - M, z0 = B.z0 - M, w = (B.x1 - B.x0 + 2 * M) * PX, h = (B.z1 - B.z0 + 2 * M) * PX;
  const cv = document.createElement('canvas'); cv.width = Math.round(w); cv.height = Math.round(h);
  const g = cv.getContext('2d'), X = x => (x - x0) * PX, Z = z => (z - z0) * PX, L = m => m * PX;
  const rect = (x0_, z0_, x1_, z1_, c) => { g.fillStyle = c; g.fillRect(X(x0_), Z(z0_), L(x1_ - x0_), L(z1_ - z0_)); };
  W.bigT = { ox: x0, oz: z0, sc: PX, w: cv.width, h: cv.height };
  // the sea: deep offshore, lighter over the shallows near the land
  g.fillStyle = '#1d6f93'; g.fillRect(0, 0, cv.width, cv.height);
  g.save(); g.shadowColor = '#5cc3d8'; g.shadowBlur = L(22); rect(B.x0, B.z0, B.x1, B.z1, '#3fa3bf'); g.restore();
  rect(B.x0 - 3, B.z0 - 3, B.x1 + 3, B.z1 + 3, '#7fd0dc');                                       // surf line
  // land, and the beach fading from dry sand to wet sand at the water
  rect(B.x0, B.z0, B.x1, B.z1, '#9cc17f');
  const bz = SIZE + ROAD / 2 + 5, sand = g.createLinearGradient(0, Z(bz), 0, Z(B.z1));
  sand.addColorStop(0, '#efdcae'); sand.addColorStop(0.75, '#e8d19c'); sand.addColorStop(1, '#cdb889');
  g.fillStyle = sand; g.fillRect(X(B.x0), Z(bz), L(B.x1 - B.x0), L(B.z1 - bz));
  // the promenade ring and blocks: pavement, then each lot's ground
  rect(-ROAD / 2 - WALK, -ROAD / 2 - WALK, SIZE + ROAD / 2 + WALK, SIZE + ROAD / 2 + WALK, '#cfcac0');
  for (const b of W.blocks) {
    rect(b.x0, b.z0, b.x1, b.z1, '#d6d1c7');
    g.strokeStyle = '#b9b3a8'; g.lineWidth = L(0.35); g.strokeRect(X(b.x0), Z(b.z0), L(b.x1 - b.x0), L(b.z1 - b.z0));
    if (b.lot) rect(b.lot.x0, b.lot.z0, b.lot.x1, b.lot.z1, b.ground || '#d8cfbf');
    if (b.special === 'park' && b.lot) { const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2; rect(b.lot.x0, cz - 1.5, b.lot.x1, cz + 1.5, '#e3d6b8'); rect(cx - 1.5, b.lot.z0, cx + 1.5, b.lot.z1, '#e3d6b8'); }
    if (b.special === 'lot') { g.strokeStyle = '#f2f2ea'; g.lineWidth = L(0.18); for (const q of W.parking) if (W.blockAt(q.x, q.z) === b) { g.beginPath(); g.moveTo(X(q.x - 3.1), Z(q.z - 2.6)); g.lineTo(X(q.x - 3.1), Z(q.z + 2.6)); g.stroke(); } }
    if (b.pools) for (const q of b.pools) { rect(q.x - 2.9, q.z - 2, q.x + 2.9, q.z + 2, '#f4f1ea'); rect(q.x - 2.5, q.z - 1.6, q.x + 2.5, q.z + 1.6, '#41c7e2'); }
  }
  // lakes, with a lighter edge where it's shallow
  for (const l of W.lakes) { rect(l.x0 - 1, l.z0 - 1, l.x1 + 1, l.z1 + 1, '#8fd3e0'); rect(l.x0, l.z0, l.x1, l.z1, '#3c9fc4'); rect(l.x0 + 4, l.z0 + 4, l.x1 - 4, l.z1 - 4, '#3592b8'); }
  // roads: asphalt, a double yellow centre line, white lane dashes, and crosswalks at the junctions
  const asphalt = '#3d4148', E = SIZE + ROAD / 2;
  for (let k = 0; k < N; k++) { const t = k * CELL; rect(-ROAD / 2, t - ROAD / 2, E, t + ROAD / 2, asphalt); rect(t - ROAD / 2, -ROAD / 2, t + ROAD / 2, E, asphalt); }
  const junction = v => { const r = ((v % CELL) + CELL) % CELL; return r < ROAD / 2 + 2.5 || r > CELL - ROAD / 2 - 2.5; };
  for (let k = 0; k < N; k++) {
    const t = k * CELL;
    for (let u = -ROAD / 2; u < E; u += 0.5) {
      if (junction(u)) continue;
      rect(u, t - 0.32, u + 0.5, t - 0.12, '#f2c94c'); rect(u, t + 0.12, u + 0.5, t + 0.32, '#f2c94c');   // along x
      rect(t - 0.32, u, t - 0.12, u + 0.5, '#f2c94c'); rect(t + 0.12, u, t + 0.32, u + 0.5, '#f2c94c');   // along z
      if ((u % 6 + 6) % 6 < 3) for (const o of [-ROAD / 4, ROAD / 4]) { rect(u, t + o - 0.1, u + 0.5, t + o + 0.1, '#e9e9e3'); rect(t + o - 0.1, u, t + o + 0.1, u + 0.5, '#e9e9e3'); }
    }
    for (let m = 0; m < N; m++) {   // zebra crossings on the four sides of junction (k, m)
      const cx = k * CELL, cz = m * CELL;
      for (let s = -ROAD / 2 + 0.6; s < ROAD / 2 - 0.4; s += 1.4) {
        for (const d of [-1, 1]) {
          const a = cx + d * (ROAD / 2 + 1.4), b = cz + d * (ROAD / 2 + 1.4);
          if (a > -ROAD / 2 && a < E) rect(a - 1, cz + s, a + 1, cz + s + 0.7, '#ecece6');
          if (b > -ROAD / 2 && b < E) rect(cx + s, b - 1, cx + s + 0.7, b + 1, '#ecece6');
        }
      }
    }
  }
  // the airport: apron and taxiway in concrete, the access road, and a marked runway
  const AP = W.airport;
  if (AP) {
    const R = AP.run, P = AP.plane;
    for (const r of [AP.apron, AP.taxi]) rect(r.x0, r.z0, r.x1, r.z1, '#b9b6ae');
    for (const r of [AP.road, ...AP.roads, AP.lot]) rect(r.x0, r.z0, r.x1, r.z1, asphalt);
    rect(R.x0 - 4, R.z0 - 4, R.x1 + 4, R.z1 + 4, '#8fae74'); rect(R.x0, R.z0, R.x1, R.z1, '#34383e');
    const rc = (R.x0 + R.x1) / 2;
    rect(R.x0 + 1, R.z0 + 1, R.x0 + 1.6, R.z1 - 1, '#f0f0ea'); rect(R.x1 - 1.6, R.z0 + 1, R.x1 - 1, R.z1 - 1, '#f0f0ea');
    for (let z = R.z0 + 70; z < R.z1 - 80; z += 45) rect(rc - 0.8, z, rc + 0.8, z + 24, '#f0f0ea');
    for (const [za, dir] of [[R.z0 + 6, 1], [R.z1 - 6, -1]]) {
      for (let x = R.x0 + 4; x < R.x1 - 4; x += 3.2) if (Math.abs(x - rc) > 3) rect(x, Math.min(za, za + dir * 30), x + 1.8, Math.max(za, za + dir * 30), '#f0f0ea');   // threshold bars
      g.save(); g.translate(X(rc), Z(za + dir * 44)); if (dir < 0) g.rotate(Math.PI); g.fillStyle = '#f0f0ea'; g.font = `bold ${L(11)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(dir > 0 ? '36' : '18', 0, 0); g.restore();
    }
    g.strokeStyle = '#f2c94c'; g.lineWidth = L(0.5); g.beginPath(); const tx = (AP.taxi.x0 + AP.taxi.x1) / 2; g.moveTo(X(tx), Z(AP.taxi.z0)); g.lineTo(X(tx), Z(AP.taxi.z1)); g.stroke();
    g.save(); g.fillStyle = '#00000033'; g.translate(X(P.x + 2), Z(P.z + 2));
    g.fillRect(L(-3.2), L(-38), L(6.4), L(60)); g.fillRect(L(-30), 0, L(60), L(6)); g.fillRect(L(-9), L(-36), L(18), L(4)); g.restore();
    g.fillStyle = '#dfe3e8'; g.fillRect(X(P.x - 3.2), Z(P.z - 38), L(6.4), L(60)); g.fillRect(X(P.x - 30), Z(P.z), L(60), L(6)); g.fillRect(X(P.x - 9), Z(P.z - 36), L(18), L(4));
  }
  // trees and palms where they stand: a soft shadow, then the crown
  for (const t of W.trees) { const r = 2.3 * (t.s || 1); g.fillStyle = '#00000026'; g.beginPath(); g.arc(X(t.x + 0.9), Z(t.z + 0.9), L(r), 0, 7); g.fill(); g.fillStyle = '#4c8a3f'; g.beginPath(); g.arc(X(t.x), Z(t.z), L(r), 0, 7); g.fill(); g.fillStyle = '#62a350'; g.beginPath(); g.arc(X(t.x - r * 0.25), Z(t.z - r * 0.25), L(r * 0.55), 0, 7); g.fill(); }
  for (const t of W.palms) { g.fillStyle = '#00000022'; g.beginPath(); g.arc(X(t.x + 1), Z(t.z + 1), L(2), 0, 7); g.fill(); g.strokeStyle = '#3f8f3a'; g.lineWidth = L(0.7); for (let a = 0; a < 6; a++) { g.beginPath(); g.moveTo(X(t.x), Z(t.z)); g.lineTo(X(t.x + Math.cos(a + t.x) * 2.4), Z(t.z + Math.sin(a + t.x) * 2.4)); g.stroke(); } }
  // buildings: a shadow cast toward the south-east by height, then the roof with a lit edge
  const shade = (c, k) => '#' + c.clone().multiplyScalar(k).getHexString();
  for (const b of W.buildings) { if (b.hidden) continue; const o = Math.min(9, (b.h || 6) * 0.22); g.fillStyle = '#0000002e'; g.fillRect(X(b.x0 + o), Z(b.z0 + o), L(b.x1 - b.x0), L(b.z1 - b.z0)); }
  for (const b of W.buildings) {
    if (b.hidden) continue;
    const wx = L(b.x1 - b.x0), wz = L(b.z1 - b.z0), col = b.col || new THREE.Color('#a59d92');
    const roof = b.walk ? new THREE.Color('#7aa384') : b.gable ? new THREE.Color('#b9593f') : b.style === 'glass' ? new THREE.Color('#8ea6ba').lerp(col, 0.25) : new THREE.Color('#b7b2aa').lerp(col, 0.35);
    g.fillStyle = '#' + roof.getHexString(); g.fillRect(X(b.x0), Z(b.z0), wx, wz);
    if (b.gable) { g.fillStyle = shade(roof, 0.8); if (wx > wz) g.fillRect(X(b.x0), Z(b.z0) + wz / 2, wx, wz / 2); else g.fillRect(X(b.x0) + wx / 2, Z(b.z0), wx / 2, wz); }
    else if (b.style === 'glass') { const gr = g.createLinearGradient(X(b.x0), Z(b.z0), X(b.x1), Z(b.z1)); gr.addColorStop(0, '#ffffff55'); gr.addColorStop(0.5, '#ffffff00'); gr.addColorStop(1, '#00000022'); g.fillStyle = gr; g.fillRect(X(b.x0), Z(b.z0), wx, wz); }
    else if (wx > L(8) && wz > L(8)) { g.fillStyle = shade(roof, 0.9); g.fillRect(X(b.x0) + L(1.2), Z(b.z0) + L(1.2), wx - L(2.4), wz - L(2.4)); g.fillStyle = shade(roof, 0.75); g.fillRect(X(b.x0) + wx * 0.6, Z(b.z0) + wz * 0.25, L(2.2), L(2.2)); }   // parapet and a roof unit
    g.strokeStyle = shade(roof, 0.62); g.lineWidth = L(0.3); g.strokeRect(X(b.x0), Z(b.z0), wx, wz);
  }
  // district names, faint and spaced out, over the middle of each district
  const dist = {};
  for (const b of W.blocks) { const n = W.zoneName((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2); (dist[n] = dist[n] || []).push(b); }
  const label = (txt, x, z, size) => { g.save(); g.font = `800 ${L(size)}px Barlow, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; if (g.letterSpacing !== undefined) g.letterSpacing = `${L(size * 0.18)}px`; g.lineWidth = L(size * 0.16); g.strokeStyle = '#ffffffb0'; g.strokeText(txt.toUpperCase(), X(x), Z(z)); g.fillStyle = '#2b2f36c8'; g.fillText(txt.toUpperCase(), X(x), Z(z)); g.restore(); };
  // each name goes on one of its own blocks, the one nearest the district's middle whose road edge is free
  const used = [];
  for (const [n, bl] of Object.entries(dist).sort((a, b) => b[1].length - a[1].length)) {
    if (n === 'Palmera Lake') continue;
    let mx = 0, mz = 0; for (const b of bl) { mx += (b.x0 + b.x1) / 2; mz += (b.z0 + b.z1) / 2; } mx /= bl.length; mz /= bl.length;
    const order = bl.slice().sort((a, b) => Math.hypot((a.x0 + a.x1) / 2 - mx, (a.z0 + a.z1) / 2 - mz) - Math.hypot((b.x0 + b.x1) / 2 - mx, (b.z0 + b.z1) / 2 - mz));
    for (const b of order) {
      const x = (b.x0 + b.x1) / 2, z = b.z1 + ROAD / 2 + 0.5, half = n.length * 6.2;   // on the road along the block's south edge
      if (used.some(u => Math.abs(u.x - x) < half + u.half && Math.abs(u.z - z) < 12)) continue;
      used.push({ x, z, half }); label(n, x, z, 10); break;
    }
  }
  label('Sunset Beach', SIZE / 2, (bz + B.z1) / 2, 13);
  if (AP) label('Palmera Bay Airport', (AP.lot.x0 + AP.lot.x1) / 2, AP.lot.z0 - 10, 10);
  label('Palmera Bay', (B.x0 + B.x1) / 2, B.z0 - M / 2, 9);
  W.bigMapCanvas = cv;
};
})();
