// Great Thief Adventure — vehicles: models, physics, collisions, damage, particles
'use strict';
(() => {
const V = G.veh = { list: [] };
V.TYPES = {
  compact: { name: 'Pipsqueak', len: 3.8, wid: 1.75, hgt: 1.45, top: 34, acc: 9, grip: 7, turn: 2.5, mass: 950, colors: ['#ff8fa3', '#8fd3ff', '#ffe27a', '#b5f28a', '#ffffff'] },
  sedan: { name: 'Cruiser LX', len: 4.5, wid: 1.9, hgt: 1.45, top: 40, acc: 10, grip: 7.5, turn: 2.3, mass: 1300, colors: ['#e9e4da', '#3c6e91', '#8c2f39', '#2f3a40', '#c9a227', '#6a8d73'] },
  sports: { name: 'Viento GT', len: 4.4, wid: 1.95, hgt: 1.15, top: 58, acc: 17, grip: 9, turn: 2.55, mass: 1200, colors: ['#ff3b30', '#ffcc00', '#00b3a4', '#ff7a00', '#f2f2f2'] },
  muscle: { name: 'Bandera SS', len: 4.8, wid: 2.0, hgt: 1.3, top: 50, acc: 14, grip: 6.5, turn: 2.2, mass: 1500, colors: ['#1d1d1f', '#c62d2d', '#2a5db0', '#f28c28'] },
  van: { name: 'Haulmaster', len: 5.2, wid: 2.1, hgt: 2.3, top: 30, acc: 7, grip: 6.5, turn: 2.0, mass: 2200, colors: ['#f4f1ea', '#d9534f', '#5b8c5a', '#4f6d8f'] },
  taxi: { name: 'Sunny Cab', len: 4.5, wid: 1.9, hgt: 1.45, top: 40, acc: 10, grip: 7.5, turn: 2.3, mass: 1300, colors: ['#ffc21a'] },
  super: { name: 'Ghost RS', len: 4.5, wid: 2.0, hgt: 1.1, top: 68, acc: 21, grip: 10, turn: 2.7, mass: 1250, colors: ['#f2f2f2', '#111111', '#00c2a8', '#ff2e63'] },
  armored: { name: 'Vaultline Armored', len: 5.6, wid: 2.3, hgt: 2.4, top: 27, acc: 7, grip: 7, turn: 1.9, mass: 4200, colors: ['#4f5d52'] },
  bus: { name: 'Metro Bus', len: 8.07, wid: 2.42, hgt: 2.3, top: 24, acc: 5.5, grip: 6.5, turn: 1.75, mass: 6500, colors: ['#f7f7f4'] },
  roadster: { name: 'Sol Roadster', len: 4.4, wid: 2.25, hgt: 1.26, top: 62, acc: 19, grip: 9.5, turn: 2.6, mass: 1100, colors: ['#ffd23f', '#e63946', '#2a6fdb', '#1d1d22', '#f1f1ee', '#2bb673', '#ff8c1a', '#7b4bd6'] },
  rusty: { name: 'Old Rust Bucket', len: 5.2, wid: 1.87, hgt: 1.32, top: 31, acc: 6.5, grip: 6, turn: 2.05, mass: 1700, colors: ['#ffffff'] },
  pickup: { name: 'Dune Hauler', len: 5.3, wid: 2.05, hgt: 1.9, top: 43, acc: 11.5, grip: 7.5, turn: 2.15, mass: 2100, colors: ['#c62d2d', '#2f3a40', '#f4f1ea', '#3c6e91', '#6b7f3a', '#d98e2b', '#8a8f94'] },
  // motorcycles (js/motorbikes.js): quick and light, lean into corners; a hard knock throws you off
  scrambler: { name: 'Dust Devil 250', len: 2.1, wid: 0.8, hgt: 1.16, top: 50, acc: 16, grip: 8.5, turn: 3.0, mass: 190, bike: true, seat: [0.80, -0.22], colors: ['#ffffff'] },
  chopper: { name: 'Night Rider', len: 2.15, wid: 0.8, hgt: 1.2, top: 56, acc: 15, grip: 8, turn: 2.6, mass: 280, bike: true, seat: [0.66, -0.3], colors: ['#ffffff'] },
  // the race car (js/racecar.js): the fastest thing on four wheels, and the priciest
  formula: { name: 'Apex GP', len: 4.6, wid: 2.03, hgt: 1.41, top: 78, acc: 25, grip: 11.5, turn: 2.85, mass: 850, colors: ['#c1121f', '#2b2b2b', '#f2f2f2', '#1f6feb', '#ffb703'] },
  // Dex's fishing boat (js/boats.js, loaded with the secret mission's island): it only goes where the water is deep enough
  boat: { name: "Dex's Trawler", len: 9, wid: 3.5, hgt: 2, top: 22, acc: 7, grip: 2.2, turn: 1.15, mass: 3000, boat: true, colors: ['#d5c1aa'] },
  police: { name: 'Patrol Interceptor', len: 4.7, wid: 1.95, hgt: 1.45, top: 46, acc: 11, grip: 8.5, turn: 2.45, mass: 1500, colors: ['#f5f7fa'] },
};
V.trafficMix = ['bus', 'roadster', 'compact', 'compact', 'sedan', 'sedan', 'sedan', 'taxi', 'van', 'pickup', 'pickup', 'muscle', 'sports'];

const matCache = {};
V.mat = (hex, o = {}) => { const k = hex + JSON.stringify(o); return matCache[k] || (matCache[k] = new THREE.MeshLambertMaterial({ color: hex, ...o })); };
const glass = V.glass = new THREE.MeshPhongMaterial({ color: 0x1d2b36, shininess: 90, specular: 0x9fc6e0 });
V.rimM = null;   // set below: the stock rims (js/custom.js swaps them)
const tyre = V.mat('#1b1b1d'), rimM = V.mat('#c9cdd2'), dark = V.mat('#26292d'); V.rimM = rimM; V.dark = dark;
const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 12); wheelGeo.rotateZ(Math.PI / 2);
const rimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.3, 8); rimGeo.rotateZ(Math.PI / 2);
V.hl = V.mat('#fff9e0', { emissive: 0xfff3c4, emissiveIntensity: 0.6 });
V.tl = V.mat('#ff3b30', { emissive: 0xff2010, emissiveIntensity: 0.5 });
V.beamGeo = new THREE.PlaneGeometry(4.6, 10); V.beamGeo.rotateX(-Math.PI / 2); V.beamGeo.rotateY(Math.PI); // bright and narrow at the car, wide and faint ahead
V.beamMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, map: (() => {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128; const g = cv.getContext('2d');
  const gr = g.createLinearGradient(0, 128, 0, 0); gr.addColorStop(0, 'rgba(255,240,200,0.9)'); gr.addColorStop(1, 'rgba(255,240,200,0)');
  g.fillStyle = gr; g.beginPath(); g.moveTo(22, 128); g.lineTo(42, 128); g.lineTo(64, 0); g.lineTo(0, 0); g.closePath(); g.fill();
  return new THREE.CanvasTexture(cv); })() });
V.night = n => { V.beamMat.opacity = n * 0.55; V.hl.emissiveIntensity = 0.6 + n * 1.4; V.tl.emissiveIntensity = 0.5 + n * 0.9; };
const box = (w, h, d, m, x, y, z, parent) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };

// the player's bus model: geometry built once, painted per bus through the material colour
let busGeo = null, busWheels = null, busWheelM = null;
const busModel = (color) => {
  if (!busGeo) {
    const M = G.busModel, g = new THREE.BufferGeometry(), groups = {}, keep = [];
    for (let t = 0; t < M.t.length / 3; t++) {
      let x = 0, z = 0, zmax = -1e9; for (let k = 0; k < 3; k++) { const v = M.t[t * 3 + k]; x += M.v[v * 3]; z += M.v[v * 3 + 2]; zmax = Math.max(zmax, M.v[v * 3 + 2]); }
      if (M.k[t] === '2') { const key = (x > 0 ? 'r' : 'l') + (z > 0 ? 'f' : 'b'); (groups[key] = groups[key] || []).push(t); } else keep.push(t);
    }
    const src = { p: M.v, i: M.t };
    busWheels = Object.values(groups).map(tris => { const w = cutWheel(src, tris), wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(w.o.p, 3)); wg.setIndex(w.o.i); const ng = wg.toNonIndexed(); ng.computeVertexNormals(); return { c: w.c, g: ng }; });
    busWheelM = new THREE.MeshLambertMaterial({ color: 0x1c1c1f });
    g.setAttribute('position', new THREE.Float32BufferAttribute(M.v, 3)); g.setIndex(keep.flatMap(t => [M.t[t * 3], M.t[t * 3 + 1], M.t[t * 3 + 2]]));
    M.kk = keep.map(t => M.k[t]).join('');
    busGeo = g.toNonIndexed(); busGeo.computeVertexNormals();
    const pal = [[1, 1, 1], [0.13, 0.17, 0.22], [0.08, 0.08, 0.09], [0.88, 0.88, 0.86]], col = [];
    for (let i = 0; i < M.kk.length; i++) { const c = pal[+M.kk[i]]; col.push(...c, ...c, ...c); }
    busGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  }
  const m = new THREE.Mesh(busGeo, new THREE.MeshLambertMaterial({ color, vertexColors: true })); m.castShadow = true; m.receiveShadow = true;
  return m;
};
const kitGeo = (o, uv) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3));
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2));
  g.setIndex(o.i); return g;
};
let policeKit = null, roadKit = null;
const bikeKits = {};
let raceKit = null;
// wheels baked into a model: cut their triangles out into their own pieces, centred on the hub, so they can spin and steer
// src {p,n,uv?} flat arrays; tris: triangle numbers (into src.i, or vertex triples when src.i is absent); squashZ rounds out oval wheels
const cutWheel = (src, tris, squashZ = 1) => {
  const I = src.i, vid = (t, k) => I ? I[t * 3 + k] : t * 3 + k, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (const t of tris) for (let k = 0; k < 3; k++) { const v = vid(t, k); for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], src.p[v * 3 + a]); mx[a] = Math.max(mx[a], src.p[v * 3 + a]); } }
  const c = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2], map = new Map(), o = { p: [], n: [], uv: [], i: [] };
  for (const t of tris) for (let k = 0; k < 3; k++) {
    const v = vid(t, k);
    if (!map.has(v)) {
      map.set(v, map.size);
      o.p.push(src.p[v * 3] - c[0], src.p[v * 3 + 1] - c[1], (src.p[v * 3 + 2] - c[2]) * squashZ);
      if (src.n) o.n.push(src.n[v * 3], src.n[v * 3 + 1], src.n[v * 3 + 2]);
      if (src.uv) o.uv.push(src.uv[v * 2], src.uv[v * 2 + 1]);
    }
    o.i.push(map.get(v));
  }
  return { c, o };
};
// triangles that are not in any of the wheel lists
const restTris = (src, wheelTris) => { const skip = new Set(wheelTris.flat()), out = []; for (let t = 0; t < src.i.length / 3; t++) if (!skip.has(t)) out.push(src.i[t * 3], src.i[t * 3 + 1], src.i[t * 3 + 2]); return out; };
const wheelPivots = (root, list, mat) => list.map(k => {
  const piv = new THREE.Group(); piv.position.set(...k.c); const w = new THREE.Mesh(k.g, mat || k.mat); w.castShadow = true; piv.add(w); root.add(piv);
  return { piv, w, front: k.c[2] > 0 };
});
// the roadster's yellow paint, recoloured on its own texture (glass, lights and trim keep their colours)
const roadPaint = {}, roadImg = new Image(); roadImg.src = 'img/city/roadster.jpg';
const paintTex = (hex) => {
  const W = roadImg.naturalWidth, H = roadImg.naturalHeight, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'); g.drawImage(roadImg, 0, 0); const im = g.getImageData(0, 0, W, H), d = im.data, tc = new THREE.Color(hex);
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), s = mx ? (mx - mn) / mx : 0;
    if (s < 0.25 || mx < 0.08) continue;
    let h = 0; if (mx === r) h = ((gg - b) / (mx - mn)) * 60; else if (mx === gg) h = (2 + (b - r) / (mx - mn)) * 60; else h = (4 + (r - gg) / (mx - mn)) * 60; if (h < 0) h += 360;
    if (h < 30 || h > 70) continue; // only the yellow paint
    const w = Math.min(1, (s - 0.25) / 0.25), shade = mx / 0.92, hi = Math.max(0, mn - 0.55) * 0.9; // keep the shine
    d[i] = (r * (1 - w) + Math.min(1, tc.r * shade + hi) * w) * 255; d[i + 1] = (gg * (1 - w) + Math.min(1, tc.g * shade + hi) * w) * 255; d[i + 2] = (b * (1 - w) + Math.min(1, tc.b * shade + hi) * w) * 255;
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
};
const roadMat = (hex, base) => {
  if (!hex || hex.toLowerCase() === '#ffd23f') return base;
  if (roadPaint[hex]) return roadPaint[hex];
  const m = roadPaint[hex] = base.clone();
  const apply = () => { m.map = paintTex(hex); m.needsUpdate = true; };
  if (roadImg.complete && roadImg.naturalWidth) apply(); else roadImg.addEventListener('load', apply);
  return m;
};
const POLICE_ROOF = 1.47;
// the roof lightbar: a black bar with a red and a blue lens, each with a glow that flares when it flashes
// (seen from far off, and washing the road red and blue at night)
const flareTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv); })();
const washGeo = new THREE.PlaneGeometry(9, 9); washGeo.rotateX(-Math.PI / 2);
const lightbar = (body, root, y, extra) => {
  box(1.3, 0.1, 0.34, dark, 0, y - 0.02, -0.2, body);
  for (const [k, x, col, hex] of [['red', -0.34, '#ff2a2a', 0xff2a2a], ['blue', 0.34, '#2a6bff', 0x2a6bff]]) {
    const lens = box(0.56, 0.17, 0.3, new THREE.MeshLambertMaterial({ color: col, emissive: hex, emissiveIntensity: 0.05 }), x, y + 0.1, -0.2, body);
    const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareTex, color: hex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    fl.scale.set(2.6, 2.6, 1); fl.position.set(x, y + 0.15, -0.2); body.add(fl);
    const wash = new THREE.Mesh(washGeo, new THREE.MeshBasicMaterial({ map: flareTex, color: hex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    wash.position.set(x * 6, 0.32, -0.2); root.add(wash);
    extra[k] = lens; extra[k + 'Flare'] = fl; extra[k + 'Wash'] = wash;
  }
};
// 'Old Rusty Car' by Renafox (CC BY-NC 4.0): textured body + glass, shared by every rust bucket
let rustyKit = null;
const rustyModel = () => {
  if (!rustyKit) {
    const M = G.rustyModel, mk = kitGeo;
    const tex = new THREE.TextureLoader().load('img/rusty.jpg'); tex.flipY = false;
    // find the wheels: connected pieces low down at the four corners
    const B = M.body, n = B.p.length / 3, par = [...Array(n).keys()], find = x => par[x] === x ? x : (par[x] = find(par[x])), seen = {};
    for (let v = 0; v < n; v++) { const k = B.p[v * 3].toFixed(3) + ',' + B.p[v * 3 + 1].toFixed(3) + ',' + B.p[v * 3 + 2].toFixed(3); if (seen[k] != null) par[find(v)] = find(seen[k]); else seen[k] = v; }
    for (let t = 0; t < B.i.length; t += 3) { par[find(B.i[t + 1])] = find(B.i[t]); par[find(B.i[t + 2])] = find(B.i[t]); }
    const comp = {}; for (let t = 0; t < B.i.length / 3; t++) (comp[find(B.i[t * 3])] = comp[find(B.i[t * 3])] || []).push(t);
    const wheelTris = Object.values(comp).filter(tris => {
      let ymin = 1e9, ymax = -1e9, ax = 1e9; for (const t of tris) for (let k = 0; k < 3; k++) { const v = B.i[t * 3 + k]; ymin = Math.min(ymin, B.p[v * 3 + 1]); ymax = Math.max(ymax, B.p[v * 3 + 1]); ax = Math.min(ax, Math.abs(B.p[v * 3])); }
      return ymin < 0.02 && ymax < 0.7 && ax > 0.55 && tris.length > 60;
    });
    // these wheels are a little oval (0.75 m long, 0.6 m tall): squash them round so they don't wobble when they turn
    const rw = wheelTris.map(tris => { const w = cutWheel(B, tris, 0.8); return { c: w.c, g: mk(w.o, true) }; });
    rustyKit = { body: mk({ ...B, i: restTris(B, wheelTris) }, true), wheels: rw, glass: mk(M.glass, false), mat: new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }),
      glassMat: new THREE.MeshPhongMaterial({ color: 0x2c3a40, shininess: 60, specular: 0x667788, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }) };
  }
  const g = new THREE.Group(), m = new THREE.Mesh(rustyKit.body, rustyKit.mat); m.castShadow = true; m.receiveShadow = true;
  g.add(m, new THREE.Mesh(rustyKit.glass, rustyKit.glassMat));
  return g;
};
// pickup truck: lifted on big tyres, a long hood, a two-door cab and an open bed that sometimes carries a load
const pickupModel = (root, body, d, color) => {
  const L = d.len, Wd = d.wid, bodyM = V.mat(color), low = 0.55, bh = 0.6, belt = low + bh, chrome = V.mat('#d9dde1'), liner = V.mat('#2a2c30');
  const cabF = L / 2 - 1.55, cabB = -0.6, bedB = -L / 2;
  box(Wd, bh, L, bodyM, 0, low + bh / 2, 0, body).receiveShadow = true;                      // lower body, end to end
  box(Wd * 0.97, 0.16, L / 2 - cabF, bodyM, 0, belt + 0.08, (L / 2 + cabF) / 2, body);          // hood, a little proud of the fenders
  box(Wd * 0.7, 0.03, 0.9, dark, 0, belt + 0.17, L / 2 - 0.9, body);                           // hood scoop line
  // cab: glass all round under a painted roof, a pillar between the doors
  const ch = 0.62, cl = cabF - cabB;
  box(Wd * 0.9, ch, cl, glass, 0, belt + ch / 2, (cabF + cabB) / 2, body);
  box(Wd * 0.92, 0.1, cl * 0.92, bodyM, 0, belt + ch + 0.05, (cabF + cabB) / 2 - 0.03, body);
  for (const sx of [-1, 1]) box(0.04, ch, 0.12, bodyM, sx * Wd * 0.45, belt + ch / 2, (cabF + cabB) / 2 - 0.1, body);
  box(Wd * 0.9, ch, 0.08, bodyM, 0, belt + ch / 2, cabB + 0.04, body);
  // bed: liner floor, side rails, tailgate, and a roll bar behind the cab
  box(Wd - 0.18, 0.04, cabB - bedB - 0.12, liner, 0, belt + 0.01, (cabB + bedB) / 2 - 0.02, body);
  for (const sx of [-1, 1]) { box(0.09, 0.48, cabB - bedB, bodyM, sx * (Wd / 2 - 0.045), belt + 0.24, (cabB + bedB) / 2, body); box(0.13, 0.04, cabB - bedB, dark, sx * (Wd / 2 - 0.06), belt + 0.5, (cabB + bedB) / 2, body); }
  box(Wd, 0.48, 0.09, bodyM, 0, belt + 0.24, bedB + 0.045, body);
  box(Wd * 0.5, 0.12, 0.03, chrome, 0, belt + 0.3, bedB - 0.005, body);
  for (const sx of [-1, 1]) box(0.08, 0.62, 0.08, dark, sx * (Wd / 2 - 0.2), belt + 0.31 + 0.2, cabB - 0.12, body);
  box(Wd - 0.32, 0.08, 0.08, dark, 0, belt + 0.82, cabB - 0.12, body);
  // a load in the bed: crates, a tool chest, or nothing
  const r = Math.random();
  if (r < 0.35) { const cr = V.mat('#a87a4f'); box(0.8, 0.5, 0.7, cr, -0.45, belt + 0.28, bedB + 0.7, body); box(0.7, 0.45, 0.6, cr, 0.4, belt + 0.25, bedB + 1.2, body); box(0.6, 0.4, 0.55, cr, -0.4, belt + 0.73, bedB + 0.75, body); }
  else if (r < 0.6) box(Wd - 0.2, 0.42, 0.5, chrome, 0, belt + 0.72, cabB - 0.32, body);
  // grille, bumpers, lights, fender flares, side steps, mirrors
  box(Wd * 0.72, 0.36, 0.06, dark, 0, belt - 0.2, L / 2 + 0.02, body);
  for (let k = 0; k < 3; k++) box(Wd * 0.7, 0.03, 0.07, chrome, 0, belt - 0.32 + k * 0.12, L / 2 + 0.03, body);
  box(Wd + 0.06, 0.22, 0.16, chrome, 0, low + 0.06, L / 2 + 0.06, body); box(Wd + 0.06, 0.22, 0.16, chrome, 0, low + 0.06, -L / 2 - 0.06, body);
  for (const sx of [-1, 1]) {
    box(0.36, 0.16, 0.06, V.hl, sx * (Wd / 2 - 0.28), belt - 0.14, L / 2 + 0.02, body);
    box(0.12, 0.34, 0.06, V.tl, sx * (Wd / 2 - 0.08), belt + 0.08, -L / 2 - 0.01, body);
    for (const wz of [L / 2 - 0.95, -L / 2 + 1.0]) box(0.12, 0.16, 1.15, dark, sx * (Wd / 2 + 0.03), low + 0.32, wz, body);
    box(0.22, 0.06, 1.7, dark, sx * (Wd / 2 + 0.06), low - 0.05, (cabF + cabB) / 2, body);
    box(0.16, 0.16, 0.08, dark, sx * (Wd / 2 + 0.1), belt + 0.22, cabF - 0.1, body);
  }
  const beam = new THREE.Mesh(V.beamGeo, V.beamMat); beam.position.set(0, 0.06, L / 2 + 5.2); root.add(beam);
  // big off-road tyres
  const wheels = [], wx = Wd / 2 - 0.1, wz = L / 2 - 0.95;
  for (const [x, z] of [[-wx, wz], [wx, wz], [-wx, -wz + 0.05], [wx, -wz + 0.05]]) {
    const piv = new THREE.Group(); piv.position.set(x, 0.46, z);
    const w = new THREE.Mesh(wheelGeo, tyre); w.scale.set(1.25, 1.28, 1.28); w.castShadow = true; piv.add(w); w.add(new THREE.Mesh(rimGeo, rimM));
    root.add(piv); wheels.push({ piv, w, front: z > 0 });
  }
  return { root, body, wheels, extra: {}, bodyM };
};
V.model = (type, color) => {
  const d = V.TYPES[type], root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  if (type === 'police' && G.policeModel) {
    // 'PS1 Police Car' by zufari4 (CC BY 4.0): textured body, wheels that spin and steer, our own flashing lightbar
    if (!policeKit) {
      const M = G.policeModel, tex = new THREE.TextureLoader().load('img/police.png'); tex.flipY = false; tex.magFilter = THREE.NearestFilter;
      policeKit = { body: kitGeo(M.body, true), wheels: M.wheels.map(w => ({ c: w.c, g: kitGeo(w, true) })), mat: new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }) };
    }
    const m = new THREE.Mesh(policeKit.body, policeKit.mat); m.castShadow = true; m.receiveShadow = true; body.add(m);
    const extra = {}, top = POLICE_ROOF;
    lightbar(body, root, top, extra);
    const wheels = policeKit.wheels.map(k => {
      const piv = new THREE.Group(); piv.position.set(...k.c); const w = new THREE.Mesh(k.g, policeKit.mat); w.castShadow = true; piv.add(w); root.add(piv);
      return { piv, w, front: k.c[2] > 0 };
    });
    const beam = new THREE.Mesh(V.beamGeo, V.beamMat); beam.position.set(0, 0.06, d.len / 2 + 5.2); root.add(beam);
    return { root, body, wheels, extra, bodyM: new THREE.MeshLambertMaterial() };
  }
  if (type === 'roadster' && G.cityKit) {
    // the yellow roadster from 'CCity Building Set 1' by Neberkenezer (CC BY 4.0): turned to face +z and shrunk to 4.4 m
    if (!roadKit) {
      // the car sits about 8 degrees off-axis in the set: find its true heading from the four wheel centres and straighten it
      const parts = G.cityKit.roadster.parts, T = parts.Tire.p, W4 = {};
      for (let k = 0; k < T.length; k += 3) { const key = (T[k] > 0 ? 'f' : 'b') + (T[k + 2] > 0 ? 'l' : 'r'), w = W4[key] = W4[key] || [0, 0, 0]; w[0] += T[k]; w[1] += T[k + 2]; w[2]++; }
      const wc = key => [W4[key][0] / W4[key][2], W4[key][1] / W4[key][2]];
      const fx = (wc('fl')[0] + wc('fr')[0]) / 2, fz = (wc('fl')[1] + wc('fr')[1]) / 2, bx = (wc('bl')[0] + wc('br')[0]) / 2, bz = (wc('bl')[1] + wc('br')[1]) / 2;
      const th = Math.atan2(fz - bz, fx - bx), cs = Math.cos(th), sn = Math.sin(th), ox = (fx + bx) / 2, oz = (fz + bz) / 2;
      const rot = (x, z) => [(x - ox) * cs + (z - oz) * sn, -(x - ox) * sn + (z - oz) * cs];
      let lo = 1e9, hi = -1e9; const E = parts.elise.p; for (let k = 0; k < E.length; k += 3) { const r = rot(E[k], E[k + 2])[0]; lo = Math.min(lo, r); hi = Math.max(hi, r); }
      const s = 4.4 / (hi - lo), mid = (hi + lo) / 2;
      roadKit = Object.entries(parts).map(([mn, q]) => {
        const P = [], Nn = [];
        for (let k = 0; k < q.p.length; k += 3) {
          const [x, z] = rot(q.p[k], q.p[k + 2]), nx = q.n[k] * cs + q.n[k + 2] * sn, nz = -q.n[k] * sn + q.n[k + 2] * cs;
          P.push(z * s, q.p[k + 1] * s, -(x - mid) * s); Nn.push(nz / 100, q.n[k + 1] / 100, -nx / 100);
        }
        const tex = new THREE.TextureLoader().load(mn === 'Tire' ? 'img/city/tire.jpg' : 'img/city/roadster.jpg'); tex.flipY = false; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        const mat = new THREE.MeshPhongMaterial({ map: tex, shininess: mn === 'Tire' ? 5 : 60, specular: 0x333333, side: THREE.DoubleSide }), src = { p: P, n: Nn, uv: q.u.map(v => v / 2048), i: q.i };
        if (mn !== 'Tire') return { g: kitGeo(src, true), mat, paint: true };
        // one wheel per corner, by where each tyre triangle sits
        const groups = {};
        for (let t = 0; t < q.i.length / 3; t++) { let x = 0, z = 0; for (let k = 0; k < 3; k++) { x += P[q.i[t * 3 + k] * 3]; z += P[q.i[t * 3 + k] * 3 + 2]; } (groups[(x > 0 ? 'r' : 'l') + (z > 0 ? 'f' : 'b')] = groups[(x > 0 ? 'r' : 'l') + (z > 0 ? 'f' : 'b')] || []).push(t); }
        return { wheels: Object.values(groups).map(tris => { const w = cutWheel(src, tris); return { c: w.c, g: kitGeo(w.o, true), mat }; }) };
      });
    }
    let wheels = [];
    for (const k of roadKit) {
      if (k.wheels) { wheels = wheelPivots(root, k.wheels); continue; }
      const m = new THREE.Mesh(k.g, k.paint ? roadMat(color, k.mat) : k.mat); m.castShadow = true; body.add(m);
    }
    const beam = new THREE.Mesh(V.beamGeo, V.beamMat); beam.position.set(0, 0.06, d.len / 2 + 5.2); root.add(beam);
    return { root, body, wheels, extra: {}, bodyM: new THREE.MeshLambertMaterial() };
  }
  if (type === 'rusty') {
    body.add(rustyModel());
    const wheels = wheelPivots(root, rustyKit.wheels, rustyKit.mat);
    const beam = new THREE.Mesh(V.beamGeo, V.beamMat); beam.position.set(0, 0.06, d.len / 2 + 5.2); root.add(beam);
    // its own paint is the rust: a body material that respray can recolor without touching the shared texture
    return { root, body, wheels, extra: {}, bodyM: new THREE.MeshLambertMaterial() };
  }
  if (type === 'bus') {
    const m = busModel(color); body.add(m);
    const wheels = wheelPivots(root, busWheels, busWheelM);
    const beam = new THREE.Mesh(V.beamGeo, V.beamMat); beam.position.set(0, 0.06, d.len / 2 + 5.2); root.add(beam);
    return { root, body, wheels, extra: {}, bodyM: m.material };
  }
  if (d.bike && G.motoModels && G.motoModels[type]) {
    // the motorcycles: textured body, two wheels that spin (the front one steers)
    if (!bikeKits[type]) {
      const M = G.motoModels[type], tex = new THREE.TextureLoader().load(`img/moto_${type}.jpg`); tex.flipY = false; tex.anisotropy = 4;
      const mats = { tex: new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }), grey: new THREE.MeshLambertMaterial({ color: 0x7a7d80, side: THREE.DoubleSide }) };
      const geo = q => kitGeo({ p: q.p.map(v => v / 1000), n: q.n.map(v => v / 100), uv: q.u.map(v => v / 4096), i: q.i }, true);
      const matOf = q => type === 'scrambler' && q.mat === 1 ? mats.grey : mats.tex;
      bikeKits[type] = { body: M.body.map(q => ({ g: geo(q), m: matOf(q) })), wheels: M.wheels.map(w => ({ c: w.c, parts: w.parts.map(q => ({ g: geo(q), m: matOf(q) })) })) };
    }
    const K = bikeKits[type];
    for (const q of K.body) { const m = new THREE.Mesh(q.g, q.m); m.castShadow = true; body.add(m); }
    const wheels = K.wheels.map(k => {
      const piv = new THREE.Group(); piv.position.set(...k.c); const w = new THREE.Group(); piv.add(w); root.add(piv);
      for (const q of k.parts) { const m = new THREE.Mesh(q.g, q.m); m.castShadow = true; w.add(m); }
      return { piv, w, front: k.c[2] > 0 };
    });
    const beam = new THREE.Mesh(V.beamGeo, V.beamMat); beam.position.set(0, 0.06, d.len / 2 + 5.2); beam.scale.x = 0.6; root.add(beam);
    return { root, body, wheels, extra: {}, bodyM: new THREE.MeshLambertMaterial() };
  }
  if (type === 'formula' && G.raceModel) {
    // 'Race Car Low Poly' by Francisco (CC BY 4.0): flat-coloured parts, the main bodywork takes the car's paint
    if (!raceKit) {
      const geo = q => kitGeo({ p: q.p.map(v => v / 1000), n: q.n.map(v => v / 100), i: q.i }, false);
      raceKit = { body: G.raceModel.body.map(q => ({ g: geo(q), mat: q.mat })), wheels: G.raceModel.wheels.map(w => ({ c: w.c, parts: w.parts.map(q => ({ g: geo(q), mat: q.mat })) })),
        m: { 0: new THREE.MeshPhongMaterial({ color: 0xa8acb0, shininess: 70, specular: 0x666666 }), 1: new THREE.MeshLambertMaterial({ color: 0x141414 }), 2: new THREE.MeshPhongMaterial({ color: 0x0c0c0c, shininess: 40, specular: 0x333333 }),
          3: new THREE.MeshBasicMaterial({ color: 0xff2a1a }), 5: new THREE.MeshBasicMaterial({ color: 0xfff6dc }) } };
    }
    const paint = new THREE.MeshPhongMaterial({ color, shininess: 90, specular: 0x777777, side: THREE.DoubleSide });
    for (const q of raceKit.body) { const m = new THREE.Mesh(q.g, q.mat === 4 ? paint : raceKit.m[q.mat]); m.castShadow = true; body.add(m); }
    const wheels = raceKit.wheels.map(k => {
      const piv = new THREE.Group(); piv.position.set(...k.c); const w = new THREE.Group(); piv.add(w); root.add(piv);
      for (const q of k.parts) { const m = new THREE.Mesh(q.g, raceKit.m[q.mat]); m.castShadow = true; w.add(m); }
      return { piv, w, front: k.c[2] > 0 };
    });
    const beam = new THREE.Mesh(V.beamGeo, V.beamMat); beam.position.set(0, 0.06, d.len / 2 + 5.2); root.add(beam);
    return { root, body, wheels, extra: {}, bodyM: paint };
  }
  if (type === 'boat' && G.boatModels) {
    // 'Ship Low-poly' by GerberArt (CC BY 4.0): flat-coloured, the water line at y=0 (V.sync floats it on the sea)
    const m = G.isle.mesh(G.boatModels.ship.parts, true); body.add(m);
    return { root, body, wheels: [], extra: {}, bodyM: m.children[0].material };
  }
  if (type === 'pickup') return pickupModel(root, body, d, color);
  const L = d.len, Wd = d.wid, bodyM = V.mat(color);
  const sporty = type === 'sports' || type === 'super', boxy = type === 'van' || type === 'armored';
  const low = sporty ? 0.32 : 0.36, bh = boxy ? 1.5 : sporty ? 0.5 : 0.62;
  const base = box(Wd, bh, L, bodyM, 0, low + bh / 2, 0, body);
  base.receiveShadow = true;
  // bumpers
  const bumpF = box(Wd * 0.96, 0.18, 0.12, dark, 0, low + 0.12, L / 2 + 0.04, body), bumpB = box(Wd * 0.96, 0.18, 0.12, dark, 0, low + 0.12, -L / 2 - 0.04, body);
  let cabTop = low + bh;
  if (boxy) {
    box(Wd * 0.92, 0.5, 0.06, glass, 0, low + bh - 0.35, L / 2 + 0.01, body);
    box(Wd + 0.02, 0.35, L * 0.25, glass, 0, low + bh - 0.35, L * 0.3, body);
  } else {
    const ch = sporty ? 0.42 : 0.55, cl = L * (sporty ? 0.42 : 0.5), cz = type === 'muscle' ? -0.35 : -0.15;
    box(Wd * 0.84, ch, cl, glass, 0, low + bh + ch / 2, cz, body);
    box(Wd * 0.86, 0.08, cl * 0.8, bodyM, 0, low + bh + ch + 0.03, cz - cl * 0.05, body);
    cabTop = low + bh + ch + 0.07;
    if (sporty) box(Wd * 0.9, 0.06, 0.35, dark, 0, low + bh + 0.32, -L / 2 + 0.25, body);
  }
  // lights
  const hl = V.hl, tl = V.tl;
  for (const s of [-1, 1]) { box(0.38, 0.14, 0.06, hl, s * (Wd / 2 - 0.3), low + bh - 0.16, L / 2 + 0.01, body); box(0.34, 0.12, 0.06, tl, s * (Wd / 2 - 0.28), low + bh - 0.16, -L / 2 - 0.01, body); }
  const extra = { bumpF, bumpB };
  if (type === 'armored') { box(Wd + 0.02, 0.25, L * 0.9, V.mat('#d4a017'), 0, low + bh * 0.55, 0, body); box(1.2, 0.5, 0.06, V.mat('#d4a017'), 0, low + bh * 0.6, -L / 2 - 0.02, body); }
  const beam = new THREE.Mesh(V.beamGeo, V.beamMat); beam.position.set(0, 0.06, L / 2 + 5.2); root.add(beam);
  if (type === 'taxi') { box(0.7, 0.22, 0.35, V.mat('#ffffff', { emissive: 0xffe9a8, emissiveIntensity: 0.4 }), 0, cabTop + 0.1, -0.3, body); box(Wd + 0.02, 0.12, L * 0.6, V.mat('#222222'), 0, low + bh * 0.55, 0, body); }
  if (type === 'police') {
    box(Wd + 0.01, bh * 0.5, L * 0.42, V.mat('#1b2a4a'), 0, low + bh * 0.42, 0.1, body);
    lightbar(body, root, cabTop + 0.06, extra);
  }
  // wheels
  const wheels = [], wx = Wd / 2 - 0.12, wz = L / 2 - 0.85;
  for (const [x, z] of [[-wx, wz], [wx, wz], [-wx, -wz], [wx, -wz]]) {
    const piv = new THREE.Group(); piv.position.set(x, 0.36, z);
    const w = new THREE.Mesh(wheelGeo, tyre); w.castShadow = true; piv.add(w); w.add(new THREE.Mesh(rimGeo, rimM));
    root.add(piv); wheels.push({ piv, w, front: z > 0 });
  }
  return { root, body, wheels, extra, bodyM };
};

// contact shadows: a soft dark patch right under people and cars, so they sit on the ground (stronger once the
// game turns real shadows off to keep up its frame rate)
const blobMat = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 4, 32, 32, 31);
  gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.65)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, opacity: 0.42, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
})();
const blobGeo = new THREE.PlaneGeometry(1, 1); blobGeo.rotateX(-Math.PI / 2);
V.blob = (w, d) => { const b = new THREE.Mesh(blobGeo, blobMat); b.scale.set(w, 1, d); b.position.y = 0.04; b.renderOrder = 2; return b; };
G.contactShadows = (strong) => { blobMat.opacity = strong ? 0.62 : 0.42; };
V.spawn = (type, x, z, h, o = {}) => {
  const d = V.TYPES[type], color = o.color || G.pick(d.colors);
  const m = V.model(type, color);
  m.root.position.set(x, 0, z); m.root.rotation.y = h;
  if (!d.boat) m.root.add(m.blob = V.blob(d.wid * 1.25, d.len * 1.12));
  G.scene.add(m.root);
  const car = { type, d, m, mesh: m.root, x, z, h, vx: 0, vz: 0, av: 0, vf: 0, steer: 0, health: 100, driver: o.driver || null, npc: !!o.npc, dead: false, burn: 0, color, spin: 0, y: 0, vy: 0, tilt: 0, pitch: 0, ai: o.ai || null, siren: false, id: Math.random() };
  car.off = d.len / 2 - d.wid / 2; car.r = d.wid / 2 + 0.05;
  car.offs = d.len > 6 ? [car.off, 0, -car.off] : [car.off, -car.off];
  V.list.push(car);
  return car;
};
V.remove = car => { G.scene.remove(car.mesh); const i = V.list.indexOf(car); if (i >= 0) V.list.splice(i, 1); };
V.speed = c => Math.hypot(c.vx, c.vz);

// arcade driving model; input {f:-1..1, s:-1..1, hb}
V.drive = (c, inp, dt) => {
  const d = c.d, fx = Math.sin(c.h), fz = Math.cos(c.h), rx = -fz, rz = fx;
  let vf = c.vx * fx + c.vz * fz, vr = c.vx * rx + c.vz * rz;
  const mine = c.driver === 'player', up = (mine && G.game && G.game.up) || {};
  const boost = mine && inp.nitro && up.nitro && G.game.nitro > 0 ? 1 : 0;
  const chase = c.ai && c.ai.cop ? 1.15 : 1;   // cruisers in a chase run hotter than a stolen one
  const top = d.top * (c.health < 30 ? 0.7 : 1) * (1 + 0.12 * (up.engine || 0)) * (boost ? 1.35 : 1) * chase, acc = d.acc * (1 + 0.15 * (up.engine || 0)) * (boost ? 2.2 : 1) * chase;
  c.boost = boost;
  if (c.dead) inp = { f: 0, s: 0, hb: true };
  if (inp.f > 0) { if (vf < -0.5) vf += 22 * dt; else vf += acc * Math.max(inp.f, boost) * (1 - Math.max(0, vf) / top) * dt * 1.6; }
  else if (boost) vf += acc * (1 - Math.max(0, vf) / top) * dt * 1.6;
  else if (inp.f < 0) { if (vf > 0.5) vf -= 22 * dt; else vf = Math.max(-top * 0.35, vf - acc * 0.6 * dt); }
  else vf -= vf * 0.5 * dt;
  vf -= vf * Math.abs(vf) * 0.0012 * dt * 10;
  if (inp.hb) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 6 * dt);
  const wg = G.weather ? (c === G.player.car ? G.weather.grip : 1 - (1 - G.weather.grip) * 0.4) : 1;   // wet roads (js/weather.js)
  const grip = inp.hb ? 1.4 : d.grip * (c.health < 15 ? 0.7 : 1) * (1 + 0.15 * (up.grip || 0)) * wg;
  vr -= vr * Math.min(1, grip * dt);
  c.steer = G.lerp(c.steer, inp.s, Math.min(1, dt * 8));
  const sp = Math.abs(vf), turn = d.turn * c.steer * Math.min(1, sp / 5) * (1 - Math.min(0.45, sp / top * 0.45)) * (inp.hb ? 1.35 : 1);
  c.h += (turn * Math.sign(vf || 1)) * dt + c.av * dt;
  c.av -= c.av * Math.min(1, dt * 4);
  const nfx = Math.sin(c.h), nfz = Math.cos(c.h), nrx = -nfz, nrz = nfx;
  c.vx = nfx * vf + nrx * vr; c.vz = nfz * vf + nrz * vr;
  c.vf = vf; c.slip = Math.abs(vr);
  c.x += c.vx * dt; c.z += c.vz * dt;
  // body motion for juice
  c.tilt = G.lerp(c.tilt, -c.steer * Math.min(1, sp / 20) * 0.06 - vr * 0.006, Math.min(1, dt * 6));
  c.pitch = G.lerp(c.pitch, (inp.f > 0 ? -0.02 : inp.f < 0 && vf > 1 ? 0.035 : 0), Math.min(1, dt * 5));
  c.spin += vf * dt / 0.36;
};

V.collideStatic = (c, onHit) => {
  const fx = Math.sin(c.h), fz = Math.cos(c.h);
  if (c.d.boat) {
    // a boat runs aground where the water gets shallow (the beach, the island) and bumps off rocks: back to where it last floated
    let ground = false;
    for (const o of c.offs) {
      const p = { x: c.x + fx * o, z: c.z + fz * o }, s = W().seaAt(p.x, p.z);
      if (s.land || s.depth < 0.7) ground = true;
      if (G.isle && G.isle.collide(p, c.r * 0.8)) ground = true;
    }
    if (ground && c.flX != null) {
      const imp = V.speed(c); c.x = c.flX; c.z = c.flZ; c.vx *= -0.25; c.vz *= -0.25; c.av = 0;
      if (imp > 4) onHit && onHit(c, 3 + imp * 0.4, null);
    } else { c.flX = c.x; c.flZ = c.z; }
    const p = { x: c.x, z: c.z }; if (W().collide(p, c.r, true)) { c.x = p.x; c.z = p.z; c.vx *= 0.5; c.vz *= 0.5; }   // the edge of the map
    return;
  }
  for (const o of c.offs) {
    const ox = fx * o, oz = fz * o, p = { x: c.x + ox, z: c.z + oz };
    const hit = W().collide(p, c.r);
    if (!hit) continue;
    c.x += p.x - (c.x + ox); c.z += p.z - (c.z + oz);
    const vn = c.vx * hit.nx + c.vz * hit.nz;
    if (vn < 0) {
      const j = -(1.3) * vn;
      c.vx += hit.nx * j; c.vz += hit.nz * j;
      c.vx *= 0.92; c.vz *= 0.92;
      c.av += (oz * hit.nx - ox * hit.nz) * j * 0.12;
      if (-vn > 3) onHit && onHit(c, -vn, hit);
    }
  }
};
const W = () => G.world;

V.collidePair = (a, b, onHit) => {
  if (G.d2(a.x, a.z, b.x, b.z) > 49 + (a.offs.length + b.offs.length > 4 ? 60 : 0)) return;
  const fa = [Math.sin(a.h), Math.cos(a.h)], fb = [Math.sin(b.h), Math.cos(b.h)];
  for (const sa of a.offs) for (const sb of b.offs) {
    const ax = a.x + fa[0] * sa, az = a.z + fa[1] * sa, bx = b.x + fb[0] * sb, bz = b.z + fb[1] * sb;
    const dx = bx - ax, dz = bz - az, dist = Math.hypot(dx, dz), rr = a.r + b.r;
    if (dist >= rr || dist < 1e-4) continue;
    const nx = dx / dist, nz = dz / dist, pen = rr - dist, ma = a.d.mass * (a.parked ? 1.5 : 1), mb = b.d.mass * (b.parked ? 1.5 : 1), tot = ma + mb;
    a.x -= nx * pen * mb / tot; a.z -= nz * pen * mb / tot; b.x += nx * pen * ma / tot; b.z += nz * pen * ma / tot;
    const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
    if (rv < 0) {
      const j = -(1.3) * rv / (1 / ma + 1 / mb);
      a.vx -= nx * j / ma; a.vz -= nz * j / ma; b.vx += nx * j / mb; b.vz += nz * j / mb;
      const rax = ax - a.x, raz = az - a.z, rbx = bx - b.x, rbz = bz - b.z;
      a.av += (raz * -nx - rax * -nz) * j / ma * 0.15; b.av += (rbz * nx - rbx * nz) * j / mb * 0.15;
      if (-rv > 2.5) onHit && onHit(a, b, -rv, nx, nz, ax + nx * a.r, az + nz * a.r);
    }
  }
};

V.damage = (c, amt) => {
  if (c.dead || amt <= 0) return;
  if (c.driver === 'player' && G.game.up) amt *= 1 - 0.2 * (G.game.up.armor || 0);
  if (c.type === 'armored') amt *= 0.45;
  c.health -= amt;
  if (c.type === 'armored' && c.health <= 0) { c.health = 0; c.dead = true; G.crime.burst(c); return; }
  if (c.health <= 0) { c.health = 0; if (!c.burn) c.burn = 0.001; }
};

V.sync = (c, dt) => {
  c.mesh.position.set(c.x, c.y, c.z); c.mesh.rotation.y = c.h;
  c.m.body.rotation.z = c.tilt; c.m.body.rotation.x = c.pitch;
  // a motorcycle leans into its turns (the whole bike, wheels too); parked, it rests on its side stand
  if (c.d.bike) {
    const sp = V.speed(c), want = c.driver ? -c.steer * G.clamp(sp / 10, 0, 1) * 0.5 : c.dead ? 1.35 : 0.13;
    c.lean = G.lerp(c.lean || 0, want, Math.min(1, dt * (c.driver ? 5 : 3))); c.mesh.rotation.z = c.lean; c.m.body.rotation.z = 0;
  }
  if (c.d.boat) {
    // it floats: a slow bob and roll, the bow lifts with speed, and white water off the hull
    const sp = V.speed(c), t = G.time + c.id % 7;
    c.y = W().SEA_Y + Math.sin(t * 1.3) * 0.07 + Math.min(0.2, sp * 0.01); c.mesh.position.y = c.y;
    c.m.body.rotation.x = -Math.min(0.07, sp * 0.004) + Math.sin(t * 1.1) * 0.012; c.m.body.rotation.z = c.tilt * 2 + Math.sin(t * 0.9) * 0.02;
    if (sp > 2 && Math.random() < dt * Math.min(24, sp * 1.5)) {
      const fx = Math.sin(c.h), fz = Math.cos(c.h), side = Math.random() < 0.5 ? -1 : 1, back = Math.random() < 0.5;
      const x = back ? c.x - fx * 4.8 : c.x + fx * 3 + fz * side * 1.6, z = back ? c.z - fz * 4.8 : c.z + fz * 3 - fx * side * 1.6;
      V.fx.puff(x, W().SEA_Y + 0.2, z, 0xffffff, 0, back ? 1.8 : 1.1, 0.7);
    }
  }
  for (const w of c.m.wheels) { w.w.rotation.x = c.spin; if (w.front) w.piv.rotation.y = c.steer * 0.45; }
  if (c.m.extra.red) {
    // red and blue take turns, each with a quick double flash; brighter flares and a wash on the road at night
    const on = c.siren && !c.dead, ph = (G.time * 2.2 + (c.lightPh = c.lightPh || Math.random())) % 1, night = G.tod && G.tod.isNight && G.tod.isNight();
    const flash = (a) => on && ph >= a && ph < a + 0.5 && ((ph - a) % 0.25) < 0.16;
    for (const [k, a] of [['red', 0], ['blue', 0.5]]) {
      const lit = flash(a), e = c.m.extra;
      e[k].material.emissiveIntensity = lit ? 2.2 : on ? 0.35 : 0.05;
      if (e[k + 'Flare']) { e[k + 'Flare'].material.opacity = lit ? (night ? 1 : 0.85) : 0; e[k + 'Wash'].material.opacity = lit && night ? 0.55 : 0; }
    }
  }
  // smoke / fire
  if (!c.dead && c.health < 40 && Math.random() < dt * (c.health < 15 ? 30 : 10)) V.fx.puff(c.x + Math.sin(c.h) * c.d.len * 0.4, 1.2, c.z + Math.cos(c.h) * c.d.len * 0.4, c.health < 15 ? 0x333333 : 0x999999, c.burn ? 1 : 0);
  if (c.dead && Math.random() < dt * 4) V.fx.puff(c.x, 1, c.z, 0x222222, 0);
};

// crash damage you can see: the hit end of the body crumples, the frame twists a little, and bits fly off
V.crumple = (c, dx, dz, imp) => {
  if (!c.m || !c.m.body) return;
  const fx = Math.sin(c.h), fz = Math.cos(c.h), along = dx * fx + dz * fz, side = dx * fz - dz * fx, k = Math.min(1, (imp - 3) / 22);
  if (k <= 0) return;
  c.dent = c.dent || { f: 0, b: 0, s: 0 };
  if (along > 0.5) c.dent.f = Math.min(1, c.dent.f + k * 0.6); else if (along < -0.5) c.dent.b = Math.min(1, c.dent.b + k * 0.6);
  else c.dent.s = G.clamp(c.dent.s + Math.sign(side) * k * 0.5, -1, 1);
  const D = c.dent, L = c.d.len, b = c.m.body;
  b.scale.z = 1 - 0.16 * (D.f + D.b) / 2 - 0.04 * Math.abs(D.s);
  b.scale.x = 1 - 0.07 * Math.abs(D.s); b.scale.y = 1 - 0.05 * Math.max(D.f, D.b, Math.abs(D.s));
  b.position.z = (D.b - D.f) * 0.08 * L / 2;
  b.rotation.y = D.s * 0.06 + (D.f - D.b) * 0.02;
  if (V.dented) V.dented(c, k);   // broken glass, lights and bumpers (js/custom.js)
};
V.wreck = c => {
  c.dead = true; c.burn = 0; c.health = 0;
  c.m.body.traverse(o => { if (o.isMesh && o.material !== glass) o.material = V.mat('#2b2523'); });
  V.fx.boom(c.x, c.z);
};

// ---------- particles ----------
V.fx = {
  pool: [], booms: [],
  init() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    this.tex = new THREE.CanvasTexture(cv);
    for (let i = 0; i < 140; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, transparent: true, depthWrite: false, opacity: 0 }));
      s.visible = false; G.scene.add(s); this.pool.push({ s, life: 0 });
    }
  },
  puff(x, y, z, color, fire, size = 1.4, vy = 2.2) {
    const p = this.pool.find(q => q.life <= 0); if (!p) return;
    p.life = p.max = 1.2 + Math.random(); p.s.position.set(x, y, z); p.s.visible = true; p.vy = vy;
    p.vx = (Math.random() - 0.5) * 1.5; p.vz = (Math.random() - 0.5) * 1.5; p.size = size;
    p.s.material.color.setHex(fire && Math.random() < 0.6 ? 0xff7a1a : color); p.s.material.blending = fire ? THREE.AdditiveBlending : THREE.NormalBlending;
  },
  bits: [],
  debris(x, y, z, color, n, power) {
    if (!this.bitGeo) { this.bitGeo = new THREE.BoxGeometry(1, 1, 1); this.glassM = new THREE.MeshLambertMaterial({ color: 0xbfe3f2, transparent: true, opacity: 0.8 }); this.darkM = V.mat('#2a2a2a'); }
    for (let i = 0; i < n; i++) {
      let b = this.bits.find(q => q.life <= 0);
      if (!b) { if (this.bits.length > 60) return; b = { m: new THREE.Mesh(this.bitGeo, this.darkM), life: 0 }; b.m.castShadow = true; G.scene.add(b.m); this.bits.push(b); }
      const r = Math.random(), sz = 0.08 + Math.random() * 0.22;
      b.m.material = r < 0.45 ? V.mat(color) : r < 0.75 ? this.glassM : this.darkM;
      b.m.scale.set(sz * (1 + Math.random() * 1.5), sz * 0.35, sz); b.m.position.set(x, y, z); b.m.visible = true;
      const a = Math.random() * 6.28, sp = power * (0.3 + Math.random() * 0.7);
      b.vx = Math.cos(a) * sp; b.vz = Math.sin(a) * sp; b.vy = 2 + Math.random() * power * 0.6; b.spin = (Math.random() - 0.5) * 20; b.life = 2.5 + Math.random() * 2;
    }
  },
  boom(x, z) {
    for (let i = 0; i < 26; i++) this.puff(x + (Math.random() - 0.5) * 3, 1 + Math.random() * 2, z + (Math.random() - 0.5) * 3, i % 2 ? 0xffa030 : 0x333333, i % 2, 3 + Math.random() * 3, 3 + Math.random() * 5);
    // a big bright fireball instead of a light (adding a light makes every shader recompile: a stutter on each blast)
    for (let i = 0; i < 4; i++) this.puff(x + (Math.random() - 0.5) * 2, 1.5 + i * 0.8, z + (Math.random() - 0.5) * 2, 0xffc060, true, 7 + Math.random() * 3, 1.5);
    G.audio.sfx('boom'); G.shake = 1.2;
  },
  update(dt) {
    for (const p of this.pool) {
      if (p.life <= 0) continue;
      p.life -= dt; const k = 1 - p.life / p.max;
      p.s.position.x += p.vx * dt; p.s.position.y += p.vy * dt; p.s.position.z += p.vz * dt;
      p.s.scale.setScalar(p.size * (0.6 + k * 2)); p.s.material.opacity = Math.max(0, 0.7 * (1 - k));
      if (p.life <= 0) p.s.visible = false;
    }
    for (const b of this.bits) {
      if (b.life <= 0) continue;
      b.life -= dt; b.vy -= 18 * dt; b.m.position.x += b.vx * dt; b.m.position.y += b.vy * dt; b.m.position.z += b.vz * dt;
      if (b.m.position.y < 0.24) { b.m.position.y = 0.24; b.vy = Math.abs(b.vy) * 0.3; b.vx *= 0.6; b.vz *= 0.6; b.spin *= 0.6; }
      b.m.rotation.x += b.spin * dt; b.m.rotation.z += b.spin * 0.7 * dt;
      if (b.life <= 0) b.m.visible = false;
    }
    for (const b of this.booms) { b.t -= dt; b.l.intensity = Math.max(0, b.t * 10); if (b.t <= 0) G.scene.remove(b.l); }
    this.booms = this.booms.filter(b => b.t > 0);
  },
};
})();
