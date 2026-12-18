// Great Thief Adventure — inside the banks: a marble hall with pillars, the teller counter,
// and a round vault door at the back that spins while you crack it and swings open on the gold
'use strict';
(() => {
const BK = G.bank = { rooms: [] };
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; };
// lit but never dark: the colour glows a little so the hall reads at night
const mat = (col, glow = 0.2, map) => {
  const m = new THREE.MeshLambertMaterial({ color: col, map: map || null });
  m.emissive = new THREE.Color(col).multiplyScalar(glow); if (map) { m.emissiveMap = map; m.emissive.setScalar(glow); }
  return m;
};
const mats = {}, M = (col, glow = 0.2) => mats[col + glow] || (mats[col + glow] = mat(col, glow));
const shiny = (col, glow = 0.15) => { const m = new THREE.MeshPhongMaterial({ color: col, shininess: 80, specular: 0x888888 }); m.emissive = new THREE.Color(col).multiplyScalar(glow); return m; };
let room, hemi;
const box = (x0, y0, z0, x1, y1, z1, m, par = room) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); const o = new THREE.Mesh(g, m); par.add(o); return o; };
const plane = (w, h, m, x, y, z, ry = 0, rx = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0, 'YXZ'); room.add(o); return o; };
const solid = (x0, z0, x1, z1, h = 2.5) => G.world.addSolid(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), h);

// ---------- textures ----------
const marble = () => tex(256, 256, (g, w, h) => {
  const r = G.rng(77);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#d8cfbd' : '#3b3f46'; g.fillRect(i * 128, j * 128, 128, 128); }
  g.globalAlpha = 0.18; g.strokeStyle = '#ffffff'; g.lineWidth = 1.5;
  for (let k = 0; k < 26; k++) { g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let s = 0; s < 5; s++) { x += (r() - 0.5) * 50; y += (r() - 0.3) * 40; g.lineTo(x, y); } g.stroke(); }
  g.globalAlpha = 1; g.strokeStyle = '#c9a227'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
});
const wallTex = () => tex(64, 256, (g, w, h) => {
  g.fillStyle = '#f3ecdc'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#e4d9c1'; g.fillRect(0, 0, w, 18);                 // cornice
  g.fillStyle = '#c9a227'; g.fillRect(0, h - 74, w, 4);             // brass rail
  g.fillStyle = '#7a5a3a'; g.fillRect(0, h - 70, w, 70);            // wood panelling
  g.fillStyle = '#6a4c30'; g.fillRect(w / 2 - 1, h - 70, 2, 70);
  g.fillStyle = '#00000010'; g.fillRect(0, 0, 2, h);
});
const ceilTex = () => tex(128, 128, (g, w, h) => {
  g.fillStyle = '#f6f1e6'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d9cdb3'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
  g.strokeStyle = '#e8dfcc'; g.lineWidth = 3; g.strokeRect(22, 22, w - 44, h - 44);
});
const label = (text, w, h, bg, fg, font = 'Bungee, Impact, sans-serif') => tex(w, h, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let s = h * 0.62; g.font = `${s}px ${font}`; while (g.measureText(text).width > w * 0.92 && s > 8) { s -= 2; g.font = `${s}px ${font}`; }
  g.fillText(text, w / 2, h / 2 + 2);
});
const clockTex = () => tex(128, 128, (g, w) => {
  g.fillStyle = '#c9a227'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); g.fillStyle = '#fffdf6'; g.beginPath(); g.arc(64, 64, 54, 0, 7); g.fill();
  g.fillStyle = '#2b2b2b'; for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; g.fillRect(64 + Math.sin(a) * 46 - 2, 64 - Math.cos(a) * 46 - 2, 4, 4); }
});

// ---------- one bank hall ----------
const buildRoom = ({ b, R: R0, pl }) => {
  const t = R0.wall, cx = R0.cx, H = R0.H, x0 = R0.x0 + t, x1 = R0.x1 - t, z0 = R0.z0 + t, z1 = R0.z1 - t, W = x1 - x0, D = z1 - z0, big = W > 28;
  const R = { x0, x1, z0, z1, H, cx, door: R0.door, front: R0.z1, pl };
  // floor, ceiling and walls
  const fl = marble(); fl.wrapS = fl.wrapT = THREE.RepeatWrapping; fl.repeat.set(W / 2.4, D / 2.4);
  plane(W, D, new THREE.MeshPhongMaterial({ color: '#ffffff', map: fl, shininess: 90, specular: 0x555555, emissive: 0x141414 }), cx, 0.27, (z0 + z1) / 2, 0, -Math.PI / 2);
  const ct = ceilTex(); ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(W / 4, D / 4);
  plane(W, D, mat('#ffffff', 0.4, ct), cx, H, (z0 + z1) / 2, 0, Math.PI / 2);
  const wt = (len, hh = H) => { const m = wallTex(); m.wrapS = THREE.RepeatWrapping; m.repeat.set(len / 1.4, 1); m.repeat.y = 1; return mat('#ffffff', 0.3, m); };
  plane(D, H, wt(D), x0, H / 2, (z0 + z1) / 2, Math.PI / 2);
  plane(D, H, wt(D), x1, H / 2, (z0 + z1) / 2, -Math.PI / 2);
  // front wall around the tall doorway
  const dw = R0.door, dh = b.doorH || 4.2, fw = W / 2 - dw, zf = z1 - 0.015;
  plane(fw, H, wt(fw), x0 + fw / 2, H / 2, zf, Math.PI); plane(fw, H, wt(fw), x1 - fw / 2, H / 2, zf, Math.PI);
  plane(dw * 2, H - dh, M('#f3ecdc', 0.35), cx, dh + (H - dh) / 2, zf, Math.PI);
  const brass = shiny('#b8923a', 0.12);
  for (const z of [R0.z1 + 0.03, z1 - 0.03]) { box(cx - dw - 0.15, 0.2, z - 0.04, cx - dw, dh + 0.15, z + 0.04, brass); box(cx + dw, 0.2, z - 0.04, cx + dw + 0.15, dh + 0.15, z + 0.04, brass); box(cx - dw - 0.15, dh, z - 0.04, cx + dw + 0.15, dh + 0.15, z + 0.04, brass); }
  box(cx - dw, 0.2, R0.z1 - t, cx + dw, 0.27, R0.z1, M('#d8cfbd', 0.3));   // the threshold
  plane(3.2, 2, M('#8c2f39', 0.2), cx, 0.28, z1 - 1.4, 0, -Math.PI / 2);    // the doormat

  // ---------- the back wall, with a square opening for the vault ----------
  const vw = 2.3, vh = 4.8, vy = 0.27;   // half-width and height of the vault opening
  const bw = (x1 - x0) / 2 - vw;
  plane(bw, H, wt(bw), x0 + bw / 2, H / 2, z0, 0); plane(bw, H, wt(bw), x1 - bw / 2, H / 2, z0, 0);
  plane(vw * 2, H - vh, M('#f3ecdc', 0.35), cx, vh + (H - vh) / 2, z0, 0);
  // the vault room behind: steel walls, shelves of gold and cash
  const steel = shiny('#8d949c', 0.2), dark = M('#4a4f56', 0.25), gold = shiny('#f2c230', 0.45);
  const vz = z0 - 3.2;
  box(cx - vw, 0.2, vz, cx + vw, 0.27, z0, dark); box(cx - vw, vh, vz, cx + vw, vh + 0.1, z0, dark);
  box(cx - vw - 0.1, 0.2, vz, cx - vw, vh, z0, steel); box(cx + vw, 0.2, vz, cx + vw + 0.1, vh, z0, steel); box(cx - vw, 0.2, vz - 0.1, cx + vw, vh, vz, steel);
  for (const [sx, sy] of [[-1, 0.3], [-1, 1.4], [-1, 2.5], [1, 0.3], [1, 1.4], [1, 2.5]]) {
    const xa = sx < 0 ? cx - vw : cx + vw - 1.1, xb = xa + 1.1;
    box(xa, sy + 0.25, vz + 0.1, xb, sy + 0.3, z0 - 0.3, steel);
    for (let k = 0; k < 4; k++) box(xa + 0.1 + (k % 2) * 0.45, sy + 0.3, vz + 0.4 + Math.floor(k / 2) * 0.9, xa + 0.5 + (k % 2) * 0.45, sy + 0.5, vz + 0.75 + Math.floor(k / 2) * 0.9, gold);
  }
  for (let k = 0; k < 6; k++) { const gx = cx - 1 + (k % 3) * 0.7, gz = vz + 0.6 + Math.floor(k / 3) * 0.9; box(gx - 0.28, 0.27, gz - 0.16, gx + 0.28, 0.45, gz + 0.16, gold); }
  // the frame and the great round door, hinged on the left
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.22, 10, 40), steel); ring.position.set(cx, vy + 2.4, z0 + 0.05); room.add(ring);
  box(cx - vw - 0.35, 0.2, z0, cx - vw, vh + 0.3, z0 + 0.25, steel); box(cx + vw, 0.2, z0, cx + vw + 0.35, vh + 0.3, z0 + 0.25, steel); box(cx - vw - 0.35, vh, z0, cx + vw + 0.35, vh + 0.3, z0 + 0.25, steel);
  const hinge = new THREE.Group(); hinge.position.set(cx - 2.25, vy + 2.4, z0 + 0.35); room.add(hinge);
  const doorG = new THREE.Group(); doorG.position.x = 2.25; hinge.add(doorG);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.55, 40), steel); disc.rotation.x = Math.PI / 2; doorG.add(disc);
  const face = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.6, 40), shiny('#a3aab2', 0.25)); face.rotation.x = Math.PI / 2; doorG.add(face);
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.66, 8), brass); bolt.rotation.x = Math.PI / 2; bolt.position.set(Math.cos(a) * 1.9, Math.sin(a) * 1.9, 0); doorG.add(bolt); }
  const wheel = new THREE.Group(); wheel.position.z = 0.42; doorG.add(wheel);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.2, 16), brass); hub.rotation.x = Math.PI / 2; wheel.add(hub);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.06, 8, 32), brass); wheel.add(rim);
  for (let k = 0; k < 3; k++) { const s = box(-0.05, -0.85, -0.04, 0.05, 0.85, 0.04, brass, wheel); s.rotation.z = k * Math.PI / 3; }
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 20), M('#1d1d22', 0.2)); dial.rotation.x = Math.PI / 2; dial.position.set(1.15, 0.9, 0.36); doorG.add(dial);
  // a lamp by the frame: red while locked, flashing while you crack it, green once it's open
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff3b30' })); lamp.position.set(cx + vw + 0.75, vy + 3.2, z0 + 0.12); room.add(lamp);
  plane(4.6, 0.6, new THREE.MeshBasicMaterial({ map: label('VAULT', 256, 34, '#1d1d22', '#f2c230') }), cx, vh + 0.6, z0 + 0.02);
  solid(cx - vw - 0.4, z0, cx + vw + 0.4, z0 + 0.8, 4);   // the door (open or shut) stays out of reach

  // ---------- the teller counter across the hall, split by a walk-through gate in the middle, straight in line with the door and the vault ----------
  const cz = z0 + 6.2, gate = 1.7;
  const wood = M('#6a4528', 0.22), top = shiny('#ece4d2', 0.3);
  const glass = new THREE.MeshPhongMaterial({ color: '#bfe3ef', transparent: true, opacity: 0.25, shininess: 100, specular: 0xffffff, depthWrite: false });
  const tellers = [];
  let tk = 0;
  for (const [a, e] of [[x0, cx - gate], [cx + gate, x1]]) {
    box(a, 0.27, cz - 0.45, e, 1.15, cz + 0.45, wood);
    box(a, 1.15, cz - 0.55, e, 1.22, cz + 0.55, top);
    box(a, 0.27, cz + 0.42, e, 0.4, cz + 0.48, brass); box(a, 0.98, cz + 0.42, e, 1.04, cz + 0.48, brass);   // kick plate and rail
    for (let x = a + 1.5; x < e - 0.5; x += 3) box(x - 0.6, 0.5, cz + 0.45, x + 0.6, 0.9, cz + 0.47, M('#5a3a20', 0.2));   // panels
    box(a, 1.22, cz - 0.03, e, 2.55, cz + 0.03, glass);
    box(a, 2.55, cz - 0.08, e, 2.7, cz + 0.08, brass);
    const windows = Math.max(2, Math.floor((e - a - 1) / 4));
    for (let k = 0; k <= windows; k++) { const x = a + 0.5 + k * ((e - a - 1) / windows); box(x - 0.05, 1.22, cz - 0.06, x + 0.05, 2.55, cz + 0.06, brass); }
    solid(a, cz - 0.55, e, cz + 0.55, 2.6);
    // a lamp and a sign at each window
    for (let k = 0; k < windows; k++, tk++) {
      const x = a + 0.5 + (k + 0.5) * ((e - a - 1) / windows);
      plane(1.3, 0.32, new THREE.MeshBasicMaterial({ map: label(`TELLER ${tk + 1}`, 192, 46, '#1d1d22', '#f2c230', '700 26px Barlow, sans-serif') }), x, 2.9, cz + 0.1);
      box(x - 0.4, 1.22, cz + 0.12, x + 0.4, 1.26, cz + 0.5, M('#1d4d36', 0.25));   // the blotter
      box(x + 0.5, 1.22, cz - 0.4, x + 0.55, 1.6, cz - 0.35, brass);
      const sh = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.18, 12, 1, true), M('#1d7a4b', 0.35)); sh.position.set(x + 0.52, 1.62, cz - 0.37); room.add(sh);
      // a teller on every other window
      if (tk % 2 === 0 && G.act && G.act.hero) {
        const m = G.act.hero(G.act.npcLook(false)); m.root.position.set(x, 0.27, cz - 1.0); m.root.rotation.y = 0; room.add(m.root);
        m.root.traverse(o => { if (o.isMesh) o.castShadow = false; }); tellers.push(m);
      }
    }
  }
  // the gate: brass posts either side and a little swing gate standing open
  for (const sgn of [-1, 1]) {
    box(cx + sgn * gate - 0.08, 0.27, cz - 0.08, cx + sgn * gate + 0.08, 1.4, cz + 0.08, brass);
    const sw = new THREE.Group(); sw.position.set(cx + sgn * gate, 0, cz - 0.1); sw.rotation.y = -sgn * 1.4; room.add(sw);
    box(-sgn * 0.75 - 0.6, 0.5, -0.03, -sgn * 0.75 + 0.6, 1.0, 0.03, wood, sw);
  }

  // ---------- the hall: pillars, a queue rope, benches, plants, a guard desk and clocks ----------
  const pillar = shiny('#f1ebde', 0.3);
  const px = big ? [cx - 10, cx + 10] : [cx - 7, cx + 7];
  for (const x of px) for (const z of [cz + 4.5, z1 - 3.5]) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, H - 0.6, 16), pillar); c.position.set(x, 0.27 + (H - 0.6) / 2, z); room.add(c);
    box(x - 0.8, 0.27, z - 0.8, x + 0.8, 0.6, z + 0.8, pillar); box(x - 0.8, H - 0.5, z - 0.8, x + 0.8, H, z + 0.8, pillar);
    solid(x - 0.8, z - 0.8, x + 0.8, z + 0.8, H);
  }
  // queue: brass posts and red ropes lining the lane up to the gate
  const rope = M('#a4161a', 0.3);
  const qz0 = cz + 1.2, qz1 = cz + 4.4;
  const post = (x, z) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 8), brass); p.position.set(x, 0.75, z); room.add(p); const bse = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 12), brass); bse.position.set(x, 0.3, z); room.add(bse); };
  const rp = (xa, za, xb, zb) => { const l = Math.hypot(xb - xa, zb - za), r = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, l, 6), rope); r.position.set((xa + xb) / 2, 1.1, (za + zb) / 2); r.rotation.set(Math.PI / 2, Math.atan2(xb - xa, zb - za), 0, 'YXZ'); room.add(r); };
  for (const x of [cx - gate - 0.4, cx + gate + 0.4]) { for (let z = qz0; z <= qz1 + 0.01; z += 1.6) post(x, z); rp(x, qz0, x, qz1); }
  // benches along the side walls
  for (const sx of [x0 + 0.6, x1 - 0.6]) for (const z of [cz + 4.5, z1 - 3.5]) {
    box(sx - 0.35, 0.27, z - 1.4, sx + 0.35, 0.72, z + 1.4, wood); box(sx - 0.38, 0.72, z - 1.45, sx + 0.38, 0.8, z + 1.45, M('#8c2f39', 0.25));
    solid(sx - 0.4, z - 1.45, sx + 0.4, z + 1.45, 1);
  }
  // plants either side of the door
  for (const x of [cx - dw - 1.4, cx + dw + 1.4]) {
    const pz = z1 - 0.8, pot = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.28, 0.7, 12), brass); pot.position.set(x, 0.62, pz); room.add(pot);
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), M('#2f7d4a', 0.2)); leaf.position.set(x, 1.5, pz); leaf.scale.y = 1.4; room.add(leaf);
    solid(x - 0.4, pz - 0.4, x + 0.4, pz + 0.4);
  }
  // a guard's desk by the door, and a writing table in the middle of the hall
  const gx = x0 + 2.4, gz = z1 - 2.2;
  box(gx - 1, 0.27, gz - 0.5, gx + 1, 1.05, gz + 0.5, wood); box(gx - 1.05, 1.05, gz - 0.55, gx + 1.05, 1.1, gz + 0.55, top);
  box(gx - 0.3, 1.1, gz - 0.2, gx + 0.3, 1.5, gz - 0.15, M('#1d1d22', 0.1)); box(gx - 0.26, 1.14, gz - 0.149, gx + 0.26, 1.46, gz - 0.148, new THREE.MeshBasicMaterial({ color: '#7ee8fa' }));
  solid(gx - 1.05, gz - 0.55, gx + 1.05, gz + 0.55, 1.2);
  // writing tables either side of the walk from the door to the queue
  const tz = (cz + z1) / 2 + 1.2;
  for (const tx of [cx - (big ? 5.5 : 4.2), cx + (big ? 5.5 : 4.2)]) {
    box(tx - 1.1, 0.27, tz - 0.5, tx + 1.1, 1.1, tz + 0.5, wood); box(tx - 1.2, 1.1, tz - 0.6, tx + 1.2, 1.16, tz + 0.6, top);
    for (let k = 0; k < 3; k++) box(tx - 0.9 + k * 0.65, 1.16, tz - 0.25, tx - 0.6 + k * 0.65, 1.17, tz + 0.15, M('#ffffff', 0.4));
    solid(tx - 1.2, tz - 0.6, tx + 1.2, tz + 0.6, 1.2);
  }
  // the bank's name on the back wall over the counter, and clocks on the side walls
  plane(Math.min(W - 10, 16), 0.9, new THREE.MeshBasicMaterial({ map: label(pl.name.toUpperCase(), 1024, 58, '#1d1d22', '#f2c230') }), cx, H - 0.75, z0 + 0.02);
  const ck = clockTex();
  for (const [x, ry] of [[x0 + 0.03, Math.PI / 2], [x1 - 0.03, -Math.PI / 2]]) plane(1.2, 1.2, new THREE.MeshBasicMaterial({ map: ck, transparent: true }), x, H - 2, (cz + z1) / 2, ry);
  // chandeliers: brass rings of warm bulbs (no real lights: the hall glows, and point lights slow the whole city)
  const bulb = new THREE.MeshBasicMaterial({ color: '#fff3c4' });
  for (const x of big ? [cx - 8, cx, cx + 8] : [cx - 5, cx + 5]) {
    const z = (cz + z1) / 2, rr = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.05, 6, 24), brass); rr.rotation.x = Math.PI / 2; rr.position.set(x, H - 1.4, z); room.add(rr);
    box(x - 0.03, H - 1.4, z - 0.03, x + 0.03, H, z + 0.03, brass);
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, s = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), bulb); s.position.set(x + Math.cos(a) * 0.9, H - 1.3, z + Math.sin(a) * 0.9); room.add(s); }
  }
  BK.rooms.push({ R, g: room, hinge, wheel, lamp, tellers, open: 0 });
};

BK.build = (scene, hemiLight) => {
  hemi = hemiLight;
  for (const bank of G.world.banks || []) { room = new THREE.Group(); scene.add(room); buildRoom(bank); room.traverse(o => { if (o.isMesh) o.receiveShadow = false; }); }
};

// ---------- in the hall ----------
const at = (x, z) => BK.rooms.find(r => { const R = r.R; return x > R.x0 - 0.3 && x < R.x1 + 0.3 && z > R.z0 - 0.3 && z < R.front - 0.1; });
BK.inside = (x, z) => !!at(x, z);
// the camera asks for R.H (the ceiling): the hall the player was last found in
Object.defineProperty(BK, 'R', { get: () => { const p = G.player, rm = at(p.x, p.z) || BK.rooms[0]; return rm && rm.R; } });
BK.camLimit = (x, z, dx, dz) => {
  const rm = at(x, z); if (!rm) return 99;
  const R = rm.R, m = 0.35; let t = Infinity;
  if (dx > 1e-6) t = Math.min(t, (R.x1 - m - x) / dx); else if (dx < -1e-6) t = Math.min(t, (R.x0 + m - x) / dx);
  if (dz > 1e-6) t = Math.min(t, (R.front - m - z) / dz); else if (dz < -1e-6) t = Math.min(t, (R.z0 + m - z) / dz);
  return Math.max(0.3, t);
};
BK.update = (dt) => {
  const job = G.crime.job, day = G.tod.day;
  for (const rm of BK.rooms) {
    const pl = rm.R.pl, cracking = job && job.place === pl, robbed = (pl.nextDay || 0) > day;
    // the wheel spins while you crack it; once it's cracked the door swings open on the gold until tomorrow
    if (cracking) rm.wheel.rotation.z += dt * (2 + job.t / job.dur * 6);
    rm.open = G.clamp(rm.open + (robbed ? dt * 0.5 : -dt * 0.5), 0, 1);
    rm.hinge.rotation.y = -1.75 * (1 - Math.pow(1 - rm.open, 3));   // eases to a stop as it swings into the hall
    rm.lamp.material.color.set(robbed || (cracking && Math.sin(G.time * 12) > 0) ? '#3ccf6e' : '#ff3b30');
    if (rm.g.visible) for (const m of rm.tellers) if (G.act) G.act.animate(m, 0, dt);
  }
  const p = G.player;
  if (hemi && !p.car && at(p.x, p.z)) hemi.intensity = Math.max(hemi.intensity, 0.85);
};
})();
