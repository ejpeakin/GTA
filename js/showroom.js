// Great Thief Adventure — inside Sunset Motors: a walk-in showroom with cars on turntables and a sales desk
'use strict';
(() => {
const SR = G.showroom = { tables: [] };
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; };
// lit but never dark: a little glow so the room reads at night (kept low: a light room washes out fast)
const mat = (col, glow = 0.2, map) => {
  const m = new THREE.MeshLambertMaterial({ color: col, map: map || null });
  m.emissive = new THREE.Color(col).multiplyScalar(glow); if (map) { m.emissiveMap = map; m.emissive.setScalar(glow); }
  return m;
};
let room, hemi;
const box = (x0, y0, z0, x1, y1, z1, m) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); const o = new THREE.Mesh(g, m); room.add(o); return o; };
const plane = (w, h, m, x, y, z, ry = 0, rx = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0, 'YXZ'); room.add(o); return o; };
const solid = (x0, z0, x1, z1, h = 2.5) => G.world.addSolid(x0, z0, x1, z1, h);

const tiles = () => tex(256, 256, (g, w, h) => {
  g.fillStyle = '#eef0f2'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffffff'; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) g.fillRect(i * 128, j * 128, 128, 128);
  g.strokeStyle = '#c9ced4'; g.lineWidth = 2; for (let k = 0; k <= 2; k++) { g.beginPath(); g.moveTo(k * 128, 0); g.lineTo(k * 128, h); g.stroke(); g.beginPath(); g.moveTo(0, k * 128); g.lineTo(w, k * 128); g.stroke(); }
});
const wallTex = () => tex(64, 256, (g, w, h) => {
  g.fillStyle = '#f4f1ec'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ff7a00'; g.fillRect(0, h - 66, w, 5);
  g.fillStyle = '#2b2d42'; g.fillRect(0, h - 60, w, 60);
});
const ceilTex = () => tex(128, 128, (g, w, h) => { g.fillStyle = '#f7f7f5'; g.fillRect(0, 0, w, h); g.fillStyle = '#fffbe6'; g.fillRect(14, 54, 100, 20); g.strokeStyle = '#e2e2de'; g.lineWidth = 2; g.strokeRect(1, 1, 126, 126); });
const label = (text, w, h, bg, fg, font = 'Bungee, Impact, sans-serif') => tex(w, h, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let s = h * 0.62; g.font = `${s}px ${font}`; while (g.measureText(text).width > w * 0.9 && s > 8) { s -= 2; g.font = `${s}px ${font}`; }
  g.fillText(text, w / 2, h / 2 + 2);
});
// a price card on a little stand next to each car
const card = (d, price) => tex(256, 160, (g, w, h) => {
  g.fillStyle = '#2b2d42'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff7a00'; g.fillRect(0, 0, w, 10);
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.font = '700 34px Barlow, sans-serif'; g.fillText(d.name, w / 2, 58);
  g.fillStyle = '#8ff0a4'; g.font = '700 40px Barlow, sans-serif'; g.fillText(G.fmt(price), w / 2, 106);
  g.fillStyle = '#c9ced4'; g.font = '600 22px Barlow, sans-serif'; g.fillText(`Top speed ${Math.round(d.top * 2.237)} mph`, w / 2, 142);
});

// the cars on show: type, x offset from the middle, and where along the room (b = from the back wall, f = from the front)
const SHOW = [
  ['compact', -10, 'b', 2.9], ['super', 0, 'b', 2.9], ['muscle', 10, 'b', 2.9],   // back row (the Cruiser LX is sold at the desk)
  ['sports', -9.5, 'f', 3.3], ['roadster', 9.5, 'f', 3.3],                          // front corners
  ['formula', 0, 'f', 5.8],                                                        // the star, the Apex GP race car, set back from the door: a 3 m walkway inside the entrance
  ['scrambler', -5, 'b', 2.9, 1.5], ['chopper', 5, 'b', 2.9, 1.5],                  // the motorcycles on small platforms between the back-row cars
];

SR.build = (scene, hemiLight) => {
  hemi = hemiLight;
  const S = G.world.showroom; if (!S) return;
  const R = S.R, t = R.wall, cx = R.cx, H = 5.5, x0 = R.x0 + t, x1 = R.x1 - t, z0 = R.z0 + t, z1 = R.z1 - t, W = x1 - x0, D = z1 - z0;
  SR.R = { x0, x1, z0, z1, H, cx, door: R.door, front: R.z1 };
  room = SR.group = new THREE.Group(); scene.add(room);
  // floor, ceiling, walls
  const fl = tiles(); fl.wrapS = fl.wrapT = THREE.RepeatWrapping; fl.repeat.set(W / 3, D / 3);
  const floorM = new THREE.MeshPhongMaterial({ color: '#ffffff', map: fl, shininess: 60, specular: 0x666666, emissive: 0x222222 });
  plane(W, D, floorM, cx, 0.28, (z0 + z1) / 2, 0, -Math.PI / 2);
  const ct = ceilTex(); ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(W / 4, D / 4);
  plane(W, D, mat('#ffffff', 0.45, ct), cx, H, (z0 + z1) / 2, 0, Math.PI / 2);
  const wt = (len) => { const m = wallTex(); m.wrapS = THREE.RepeatWrapping; m.repeat.set(len / 1.2, 1); return mat('#ffffff', 0.3, m); };
  plane(W, H, wt(W), cx, H / 2, z0, 0);
  plane(D, H, wt(D), x0, H / 2, (z0 + z1) / 2, Math.PI / 2);
  plane(D, H, wt(D), x1, H / 2, (z0 + z1) / 2, -Math.PI / 2);
  const fw = W / 2 - R.door, fm = wt(fw), zf = z1 - 0.015;
  plane(fw, H, fm, x0 + fw / 2, H / 2, zf, Math.PI); plane(fw, H, fm, x1 - fw / 2, H / 2, zf, Math.PI);
  plane(R.door * 2, H - 3, wt(R.door * 2), cx, 3 + (H - 3) / 2, zf, Math.PI);
  box(cx - R.door, 3, R.z1 - t - 0.02, cx + R.door, 3.05, R.z1, mat('#f4f1ec', 0.4));
  const orange = new THREE.MeshBasicMaterial({ color: '#ff7a00' });
  for (const z of [R.z1 + 0.03, z1 - 0.03]) { box(cx - R.door - 0.12, 0.2, z - 0.03, cx - R.door, 3.12, z + 0.03, orange); box(cx + R.door, 0.2, z - 0.03, cx + R.door + 0.12, 3.12, z + 0.03, orange); box(cx - R.door - 0.12, 3, z - 0.03, cx + R.door + 0.12, 3.12, z + 0.03, orange); }
  plane(3, 1.5, mat('#2b2d42', 0.15), cx, 0.29, z1 - 1, 0, -Math.PI / 2);
  plane(10, 1.5, new THREE.MeshBasicMaterial({ map: label('SUNSET MOTORS', 512, 76, '#f4f1ec', '#ff7a00') }), cx, 4.4, z0 + 0.02);

  // ---------- the cars, each on a slowly turning platform with a price card ----------
  const prices = G.shops.CAR_PRICES, dealer = G.world.places.find(p => p.type === 'cars');
  const zc = (z0 + z1) / 2;
  for (const [type, ox, from, dist, rr] of SHOW) {
    const d = G.veh.TYPES[type], x = cx + ox, z = from === 'b' ? z0 + dist : z1 - dist, r = rr || 2.7;
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.2, 40), new THREE.MeshPhongMaterial({ color: '#d7dbe0', shininess: 90, specular: 0x999999, emissive: 0x1a1a1a }));
    disc.position.set(x, 0.38, z); room.add(disc);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 6, 48), new THREE.MeshBasicMaterial({ color: '#ff7a00' })); rim.rotation.x = Math.PI / 2; rim.position.set(x, 0.48, z); room.add(rim);
    const spin = new THREE.Group(); spin.position.set(x, 0.48, z); room.add(spin);
    const m = G.veh.model(type, d.colors[0]); m.root.rotation.y = 0; spin.add(m.root);
    m.root.traverse(o => { if (o.isMesh) o.castShadow = false; });
    spin.rotation.y = ox * 0.3 + dist;
    if (d.bike) m.root.rotation.z = 0.13;   // on its side stand
    SR.tables.push({ spin, speed: type === 'formula' ? 0.35 : 0.2 });
    // price card on a post, on the side of the platform facing the door
    const cz = z + r + 0.5, cxp = x + (d.bike ? 0 : ox < 0 ? 1.5 : ox > 0 ? -1.5 : 2.2);
    box(cxp - 0.03, 0.28, cz - 0.03, cxp + 0.03, 1.1, cz + 0.03, mat('#9aa0a6', 0.2));
    plane(0.8, 0.5, new THREE.MeshBasicMaterial({ map: card(d, prices[type]) }), cxp, 1.3, cz + 0.01, 0, -0.35);
    solid(x - r, z - r, x + r, z + r, 1.6);
    // walk up to it to look closer and buy that one
    if (dealer) G.world.places.push({ type: 'cars', name: `${d.name} · ${G.fmt(prices[type])}`, only: type, noMap: true, x, z, r: r + 0.2, spawn: dealer.spawn, b: dealer.b });
  }

  // ---------- the sales desk on the left wall ----------
  const dz = zc;
  box(x0, 0.28, dz - 1.6, x0 + 1.1, 1.1, dz + 1.6, mat('#2b2d42', 0.15));
  box(x0, 1.1, dz - 1.7, x0 + 1.2, 1.17, dz + 1.7, mat('#ff7a00', 0.25));
  box(x0 + 0.2, 1.17, dz - 0.4, x0 + 0.65, 1.5, dz + 0.1, mat('#1d1d22', 0.1)); // a monitor
  box(x0 + 0.62, 1.22, dz - 0.35, x0 + 0.64, 1.46, dz + 0.05, new THREE.MeshBasicMaterial({ color: '#7ee8fa' }));
  solid(x0, dz - 1.7, x0 + 1.2, dz + 1.7, 1.2);
  plane(3.2, 0.5, new THREE.MeshBasicMaterial({ map: label('SALES', 256, 40, '#2b2d42', '#ffffff', '700 28px Barlow, sans-serif') }), x0 + 0.02, 2.6, dz, Math.PI / 2);
  // a couple of chairs for customers and a plant by the door
  for (const k of [-1, 1]) { box(x0 + 1.9, 0.28, dz + k * 0.9 - 0.25, x0 + 2.4, 0.75, dz + k * 0.9 + 0.25, mat('#ff7a00', 0.2)); solid(x0 + 1.85, dz + k * 0.9 - 0.3, x0 + 2.45, dz + k * 0.9 + 0.3, 1); }
  for (const px of [cx - 3.2, cx + 3.2]) {
    const pz = z1 - 0.7, pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.6, 12), mat('#2b2d42', 0.15)); pot.position.set(px, 0.58, pz); room.add(pot);
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), mat('#3a9d5d', 0.15)); leaf.position.set(px, 1.35, pz); leaf.scale.y = 1.3; room.add(leaf);
    solid(px - 0.35, pz - 0.35, px + 0.35, pz + 0.35);
  }
  room.traverse(o => { if (o.isMesh) o.receiveShadow = false; });
};

// ---------- in the room ----------
SR.camLimit = (x, z, dx, dz) => {
  const R = SR.R, m = 0.35; let t = Infinity;
  if (dx > 1e-6) t = Math.min(t, (R.x1 - m - x) / dx); else if (dx < -1e-6) t = Math.min(t, (R.x0 + m - x) / dx);
  if (dz > 1e-6) t = Math.min(t, (R.z1 - m - z) / dz); else if (dz < -1e-6) t = Math.min(t, (R.z0 + m - z) / dz);
  return Math.max(0.3, t);
};
SR.inside = (x, z) => { const R = SR.R; return !!R && x > R.x0 - 0.3 && x < R.x1 + 0.3 && z > R.z0 - 0.3 && z < R.front - 0.1; };
SR.update = (dt) => {
  for (const t of SR.tables) t.spin.rotation.y += dt * t.speed;
  const p = G.player;
  if (hemi && !p.car && SR.inside(p.x, p.z)) hemi.intensity = Math.max(hemi.intensity, 0.85);
};
})();
