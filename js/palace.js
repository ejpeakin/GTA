// Great Thief Adventure — inside Pixel Palace: the walk-in arcade room, its cabinets and the Power Punch machine
'use strict';
(() => {
const PL = G.palace = { busy: false, machines: [] };
const $ = id => document.getElementById(id);
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.canvas = c; return t; };
// lit but never dark: the colour also glows a little, so the room reads at any time of day
const mat = (col, glow = 0.55, map) => {
  const m = new THREE.MeshLambertMaterial({ color: col, map: map || null });
  m.emissive = new THREE.Color(col).multiplyScalar(glow); if (map) { m.emissiveMap = map; m.emissive.setScalar(glow); }
  return m;
};
const neon = (col) => new THREE.MeshBasicMaterial({ color: col });
let scene, hemi, room;
const tone = (...a) => G.audio.on && G.audio.tone(...a);
const box = (x0, y0, z0, x1, y1, z1, m, parent = room) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); const o = new THREE.Mesh(g, m); parent.add(o); return o; };
const plane = (w, h, m, x, y, z, ry = 0, rx = 0, parent = room) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0, 'YXZ'); parent.add(o); return o; };

// ---------- textures ----------
const carpet = () => tex(256, 256, (g, w, h) => {
  g.fillStyle = '#120a24'; g.fillRect(0, 0, w, h);
  const cols = ['#ff2fd6', '#2ff3ff', '#ffe66d', '#39ff9c', '#9b6bff'], r = G.rng(42);
  for (let i = 0; i < 46; i++) {
    g.strokeStyle = g.fillStyle = cols[i % 5]; g.lineWidth = 4; const x = r() * w, y = r() * h, s = 8 + r() * 12, k = i % 4;
    g.beginPath();
    if (k === 0) { g.arc(x, y, s * 0.6, 0, 7); g.stroke(); }
    else if (k === 1) { g.moveTo(x, y - s); g.lineTo(x + s, y + s); g.lineTo(x - s, y + s); g.closePath(); g.stroke(); }
    else if (k === 2) { g.moveTo(x - s, y); for (let j = 1; j <= 4; j++) g.lineTo(x - s + j * s / 2, y + (j % 2 ? -s / 2 : s / 2)); g.stroke(); }
    else { g.arc(x, y, 3, 0, 7); g.fill(); }
  }
});
const wallTex = () => tex(64, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1a0f33'); gr.addColorStop(1, '#2d1650'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ff2fd6'; g.fillRect(0, h - 64, w, 5); g.fillStyle = '#2ff3ff'; g.fillRect(0, 60, w, 4);
  g.fillStyle = '#ffffff10'; g.fillRect(0, 0, 2, h);
});
const ceilTex = () => tex(128, 128, (g, w, h) => { g.fillStyle = '#0d0920'; g.fillRect(0, 0, w, h); g.fillStyle = '#e9e4ff'; g.fillRect(36, 36, 56, 56); g.fillStyle = '#c7bfff'; g.fillRect(40, 40, 48, 48); });
const label = (text, w, h, bg, fg, font = 'Bungee, Impact, sans-serif') => tex(w, h, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let s = h * 0.62; g.font = `${s}px ${font}`; while (g.measureText(text).width > w * 0.9 && s > 8) { s -= 2; g.font = `${s}px ${font}`; }
  g.shadowColor = fg; g.shadowBlur = h * 0.12; g.fillText(text, w / 2, h / 2 + 2);
});
// attract-mode screen art for each cabinet
const screenArt = (k) => tex(256, 200, (g, w, h) => {
  g.fillStyle = '#0b0618'; g.fillRect(0, 0, w, h);
  if (k === 'serpent') { g.strokeStyle = '#2a1f4a'; for (let i = 0; i < w; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); } for (let j = 0; j < h; j += 16) { g.beginPath(); g.moveTo(0, j); g.lineTo(w, j); g.stroke(); }
    g.fillStyle = '#39ff9c'; [[5, 6], [6, 6], [7, 6], [8, 6], [8, 7], [8, 8], [9, 8]].forEach(([x, y]) => g.fillRect(x * 16 + 2, y * 16 + 2, 12, 12)); g.fillStyle = '#ffe66d'; g.beginPath(); g.arc(12 * 16 + 8, 8 * 16 + 8, 6, 0, 7); g.fill(); }
  if (k === 'drifter') { g.fillStyle = '#fff'; const r = G.rng(7); for (let i = 0; i < 40; i++) g.fillRect(r() * w, r() * h, 2, 2); g.strokeStyle = '#ff2fd6'; g.lineWidth = 3; g.beginPath(); g.arc(80, 60, 22, 0, 7); g.stroke(); g.beginPath(); g.arc(190, 90, 14, 0, 7); g.stroke();
    g.strokeStyle = '#2ff3ff'; g.beginPath(); g.moveTo(128, 150); g.lineTo(116, 176); g.lineTo(140, 176); g.closePath(); g.stroke(); g.fillStyle = '#ffe66d'; g.fillRect(127, 110, 3, 12); }
  if (k === 'smash') { const cols = ['#ff2fd6', '#ff7a45', '#ffe66d', '#39ff9c', '#2ff3ff']; cols.forEach((c, j) => { g.fillStyle = c; for (let i = 0; i < 7; i++) if ((i + j) % 5) g.fillRect(14 + i * 33, 20 + j * 14, 30, 11); }); g.fillStyle = '#2ff3ff'; g.fillRect(100, 176, 56, 7); g.fillStyle = '#fff'; g.beginPath(); g.arc(150, 140, 5, 0, 7); g.fill(); }
  g.fillStyle = '#ffffffcc'; g.font = '700 15px Barlow, sans-serif'; g.textAlign = 'center'; g.fillText('INSERT $5', w / 2, h - 12);
});

// ---------- the room ----------
PL.build = (sc, hemiLight) => {
  scene = sc; hemi = hemiLight;
  const P = G.world.palace; if (!P) return;
  const R = P.R, t = R.wall, cx = R.cx, H = 5.2, x0 = R.x0 + t, x1 = R.x1 - t, z0 = R.z0 + t, z1 = R.z1 - t, W = x1 - x0, D = z1 - z0;
  PL.R = { x0, x1, z0, z1, H, cx, door: R.door, front: R.z1 };
  room = PL.group = new THREE.Group(); scene.add(room);
  // floor, ceiling, walls (all facing into the room)
  const cp = carpet(); cp.wrapS = cp.wrapT = THREE.RepeatWrapping; cp.repeat.set(W / 4, D / 4);
  plane(W, D, mat('#ffffff', 0.7, cp), cx, 0.28, (z0 + z1) / 2, 0, -Math.PI / 2);
  const ct = ceilTex(); ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(W / 3, D / 3);
  plane(W, D, mat('#ffffff', 0.8, ct), cx, H, (z0 + z1) / 2, 0, Math.PI / 2);
  const wt = (len) => { const m = wallTex(); m.wrapS = THREE.RepeatWrapping; m.repeat.set(len / 1.2, 1); return mat('#ffffff', 0.75, m); };
  plane(W, H, wt(W), cx, H / 2, z0, 0);                         // back
  plane(D, H, wt(D), x0, H / 2, (z0 + z1) / 2, Math.PI / 2);    // left
  plane(D, H, wt(D), x1, H / 2, (z0 + z1) / 2, -Math.PI / 2);   // right
  const fw = (W / 2 - R.door), fm = wt(fw);                      // front, around the door
  const zf = z1 - 0.015; // just inside the outer wall, so the two never fight
  plane(fw, H, fm, x0 + fw / 2, H / 2, zf, Math.PI); plane(fw, H, fm, x1 - fw / 2, H / 2, zf, Math.PI);
  plane(R.door * 2, H - 3, wt(R.door * 2), cx, 3 + (H - 3) / 2, zf, Math.PI);
  // the gap between the inner ceiling and the outer roof, seen through the doorway: close it off
  box(cx - R.door, 3, R.z1 - t - 0.02, cx + R.door, 3.05, R.z1, mat('#1a0f33', 0.6));
  // neon door frame, inside and out
  const pink = neon('#ff2fd6');
  for (const z of [R.z1 + 0.03, z1 - 0.03]) { box(cx - R.door - 0.12, 0.2, z - 0.03, cx - R.door, 3.12, z + 0.03, pink); box(cx + R.door, 0.2, z - 0.03, cx + R.door + 0.12, 3.12, z + 0.03, pink); box(cx - R.door - 0.12, 3, z - 0.03, cx + R.door + 0.12, 3.12, z + 0.03, pink); }
  // a neon sign over the cabinets
  plane(9, 1.6, new THREE.MeshBasicMaterial({ map: label('PIXEL PALACE', 512, 92, '#1a0f33', '#ffe66d') }), cx, 3.9, z0 + 0.02);
  // a welcome mat
  plane(3, 1.4, mat('#7b2ff7', 0.6), cx, 0.3, z1 - 0.9, 0, -Math.PI / 2);

  // ---------- video cabinets along the back wall ----------
  const G3 = [['serpent', -4.2, '#2bb673'], ['drifter', 0, '#2a6fdb'], ['smash', 4.2, '#e63946']];
  for (const [k, ox, col] of G3) {
    const x = cx + ox, zb = z0, body = mat('#1d1430', 0.35), side = mat(col, 0.5);
    box(x - 0.7, 0, zb, x + 0.7, 2.25, zb + 0.9, body);
    box(x - 0.72, 0, zb, x - 0.66, 2.3, zb + 0.92, side); box(x + 0.66, 0, zb, x + 0.72, 2.3, zb + 0.92, side);
    box(x - 0.66, 0.95, zb + 0.9, x + 0.66, 1.1, zb + 1.25, mat('#2b2340', 0.4)); // control panel
    for (const [bx, c] of [[-0.3, '#ff2fd6'], [0.15, '#ffe66d'], [0.32, '#2ff3ff']]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 10), neon(c)); b.position.set(x + bx, 1.12, zb + 1.08); room.add(b); }
    plane(1.1, 0.86, new THREE.MeshBasicMaterial({ map: screenArt(k) }), x, 1.62, zb + 0.92, 0, -0.12);
    plane(1.3, 0.34, new THREE.MeshBasicMaterial({ map: label(G.arcade.GAMES[k].name.toUpperCase(), 256, 64, '#0b0618', col === '#2a6fdb' ? '#2ff3ff' : col === '#e63946' ? '#ff7a45' : '#39ff9c') }), x, 2.1, zb + 0.91);
    PL.machines.push({ k, name: G.arcade.GAMES[k].name, x, z: zb + 1.9, h: Math.PI, r: 1.1 });
    G.world.addSolid(x - 0.72, zb, x + 0.72, zb + 1.25);
  }

  // ---------- Power Punch, on the left wall ----------
  const pz = z0 + D * 0.5, px = x0;
  const red = mat('#c81d25', 0.45), dark = mat('#1a1a22', 0.3);
  box(px, 0, pz - 0.65, px + 0.75, 2.5, pz + 0.65, red);
  box(px + 0.74, 0, pz - 0.6, px + 0.78, 2.45, pz + 0.6, dark);
  box(px, 2.5, pz - 0.75, px + 0.9, 3.05, pz + 0.75, dark);
  plane(1.4, 0.45, new THREE.MeshBasicMaterial({ map: label('POWER PUNCH', 256, 80, '#1a1a22', '#ffe66d') }), px + 0.91, 2.78, pz, Math.PI / 2);
  // score display
  const dispT = tex(256, 128, () => {}); PL.disp = dispT;
  plane(1.0, 0.5, new THREE.MeshBasicMaterial({ map: dispT }), px + 0.79, 2.05, pz, Math.PI / 2);
  // the swinging pad: a hinge at the top, a bar, a round red pad
  const pivot = new THREE.Group(); pivot.position.set(px + 0.95, 1.9, pz); room.add(pivot);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.6, 0.06), dark); bar.position.y = -0.3; pivot.add(bar);
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.2, 18), mat('#e63946', 0.5)); pad.rotation.z = Math.PI / 2; pad.position.set(0.05, -0.62, 0); pivot.add(pad);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.04, 8, 18), mat('#ffffff', 0.6)); ring.rotation.y = Math.PI / 2; ring.position.set(0.16, -0.62, 0); pivot.add(ring);
  G.world.addSolid(px, pz - 0.75, px + 0.95, pz + 0.75, 3);
  PL.pivot = pivot; PL.punchSpot = { x: px + 1.75, z: pz, h: -Math.PI / 2 };
  PL.machines.push({ k: 'punch', name: 'Power Punch', x: px + 1.6, z: pz, r: 1.2 });
  drawDisp('PUNCH', '#ff7a45');

  // ---------- prize counter on the right wall (scenery) ----------
  const qz = z0 + D * 0.45;
  box(x1 - 1.1, 0, qz - 2.2, x1, 1.05, qz + 2.2, mat('#7b2ff7', 0.45)); G.world.addSolid(x1 - 1.2, qz - 2.3, x1, qz + 2.3, 2.7);
  box(x1 - 1.2, 1.05, qz - 2.3, x1, 1.12, qz + 2.3, mat('#ffe66d', 0.5));
  box(x1 - 0.5, 1.12, qz - 2.2, x1, 2.7, qz + 2.2, mat('#2b2340', 0.4));
  const pr = G.rng(9);
  for (let i = 0; i < 18; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.16 + pr() * 0.08, 10, 8), mat(G.pick(['#ff5d8f', '#2ff3ff', '#ffe66d', '#39ff9c', '#ff7a45', '#9b6bff'], pr), 0.5)); b.position.set(x1 - 0.25, 1.3 + Math.floor(i / 6) * 0.48, qz - 1.9 + (i % 6) * 0.76); room.add(b); }
  plane(3.6, 0.8, new THREE.MeshBasicMaterial({ map: label('PRIZES', 256, 56, '#1a0f33', '#ff5d8f') }), x1 - 0.02, 3.2, qz, -Math.PI / 2);
  // stools in front of the cabinets
  for (const [, ox] of G3) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 12), mat('#ff2fd6', 0.5)); s.position.set(cx + ox, 0.62, z0 + 2.3); room.add(s); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 6), dark); l.position.set(cx + ox, 0.3, z0 + 2.3); room.add(l); }
  room.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.matrixAutoUpdate = o.parent !== room || o === pivot; o.updateMatrix(); } });
};

function drawDisp(text, col, sub) {
  const g = PL.disp.canvas.getContext('2d');
  g.fillStyle = '#05050a'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#333'; g.lineWidth = 6; g.strokeRect(3, 3, 250, 122);
  g.fillStyle = col; g.shadowColor = col; g.shadowBlur = 14; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `${sub ? 58 : 50}px Bungee, Impact, sans-serif`; g.fillText(text, 128, sub ? 56 : 64);
  if (sub) { g.shadowBlur = 0; g.fillStyle = '#c9bfe6'; g.font = '700 20px Barlow, sans-serif'; g.fillText(sub, 128, 106); }
  g.shadowBlur = 0; PL.disp.needsUpdate = true;
}

// ---------- in the room ----------
// while you're inside, the camera stays inside too (it never slips out through the door)
PL.camLimit = (x, z, dx, dz) => {
  const R = PL.R, m = 0.35; let t = Infinity;
  if (dx > 1e-6) t = Math.min(t, (R.x1 - m - x) / dx); else if (dx < -1e-6) t = Math.min(t, (R.x0 + m - x) / dx);
  if (dz > 1e-6) t = Math.min(t, (R.z1 - m - z) / dz); else if (dz < -1e-6) t = Math.min(t, (R.z0 + m - z) / dz);
  return Math.max(0.3, t);
};
PL.inside = (x, z) => { const R = PL.R; return !!R && x > R.x0 - 0.3 && x < R.x1 + 0.3 && z > R.z0 - 0.3 && z < R.front - 0.1; };
PL.near = () => {
  const p = G.player; if (p.car || PL.busy || !PL.inside(p.x, p.z)) return null;
  for (const m of PL.machines) if (G.d2(p.x, p.z, m.x, m.z) < m.r * m.r) return m;
  return null;
};
const pay = () => {
  const g = G.game; if (g.money < 5) { g.toast('Insufficient funds'); G.audio.sfx('fail'); return false; }
  g.addMoney(-5); G.audio.sfx('cash'); return true;
};
PL.use = (m) => {
  if (!pay()) return;
  if (m.k !== 'punch') { G.arcade.start(m.k); return; }
  startPunch();
};

// ---------- Power Punch ----------
const PUNCH = { target: 2400, prize: 30, n: 3 };
PL.PUNCH = PUNCH;
let ui, st = null, padV = 0, padA = 0;
const makeUI = () => {
  ui = document.createElement('div'); ui.id = 'punchUI';
  ui.innerHTML = G.padText('<div class="pt">POWER PUNCH</div><div class="meter"><i></i><b></b></div><div class="pn"></div><div class="ph">Press <kbd>Space</kbd>, <kbd>E</kbd> or click when the needle is at the top</div>');
  document.body.appendChild(ui);
  const css = document.createElement('style');
  css.textContent = '#punchUI{position:fixed;right:max(20px,5vw);top:200px;display:none;flex-direction:column;align-items:center;gap:10px;z-index:30;color:#fff;text-align:center;width:150px;pointer-events:none}' +
    '#punchUI .pt{font:22px Bungee,Impact,sans-serif;color:#ffe66d;text-shadow:0 0 12px #ff7a45,0 2px 0 #000}' +
    '#punchUI .meter{position:relative;width:46px;height:min(240px,32vh);border-radius:12px;border:3px solid #000a;background:linear-gradient(#ff2fd6,#ffe66d 30%,#39ff9c 70%,#2a6fdb);box-shadow:0 6px 24px #0008}' +
    '#punchUI .meter i{position:absolute;left:-4px;right:-4px;top:0;height:6%;border:2px dashed #fff;border-radius:6px}' +
    '#punchUI .meter b{position:absolute;left:-14px;right:-14px;height:6px;background:#fff;border-radius:3px;box-shadow:0 0 8px #fff,0 0 0 2px #000}' +
    '#punchUI .pn{font:700 16px Barlow,sans-serif;background:#000a;border-radius:10px;padding:6px 10px;line-height:1.5;min-width:120px}' +
    '#punchUI .ph{font:600 13px Barlow,sans-serif;background:#000a;border-radius:10px;padding:6px 8px}#punchUI kbd{font:700 12px Barlow,sans-serif;background:#fff;color:#111;border-radius:4px;padding:0 4px}';
  document.head.appendChild(css);
};
let clicked = false;
addEventListener('pointerdown', (e) => { if (st && st.phase === 'aim' && e.target === G.renderer.domElement) clicked = true; });
function startPunch() {
  if (!ui) makeUI();
  const p = G.player, s = PL.punchSpot;
  if (G.weapon.out) G.weapon.toggle && G.weapon.toggle();
  p.x = s.x; p.z = s.z; p.h = s.h; p.vx = p.vz = 0;
  G.game.snapCam && G.game.snapCam();
  PL.busy = true; st = { phase: 'aim', t: 0, i: 0, scores: [], speed: 4.2, v: 0, swing: 0, show: 0, count: 0 };
  ui.style.display = 'flex'; renderUI(); drawDisp('READY', '#39ff9c', 'Punch 1 of 3');
  G.game.toast('Power Punch: 3 punches · 2,400+ wins $30');
}
function renderUI() {
  ui.querySelector('.pn').innerHTML = [0, 1, 2].map(i => `Punch ${i + 1}: ${st.scores[i] != null ? st.scores[i] : (i === st.i ? '…' : '—')}`).join('<br>') + `<br><b>Total ${st.scores.reduce((a, b) => a + b, 0)}</b>`;
}
const finish = () => {
  const g = G.game, total = st.scores.reduce((a, b) => a + b, 0);
  g.arcade = g.arcade || {}; const rec = total > (g.arcade.punch || 0); if (rec) g.arcade.punch = total;
  const won = total >= PUNCH.target; if (won) { g.addMoney(PUNCH.prize); G.audio.sfx('cash'); }
  g.big(`Power Punch: ${total.toLocaleString()}`, (won ? `Prize won: ${G.fmt(PUNCH.prize)}` : `Score ${PUNCH.target.toLocaleString()}+ to win ${G.fmt(PUNCH.prize)}`) + (rec ? ' · New best!' : ''));
  drawDisp(String(total), won ? '#39ff9c' : '#ff7a45', rec ? 'NEW BEST!' : 'TOTAL');
  g.save(); st = null; PL.busy = false; ui.style.display = 'none';
};
PL.cancel = () => { if (!st) return; st = null; PL.busy = false; if (ui) ui.style.display = 'none'; drawDisp('PUNCH', '#ff7a45'); };

PL.update = (dt) => {
  const p = G.player;
  // keep the room bright enough to see by at night
  if (hemi && !p.car && PL.inside(p.x, p.z)) hemi.intensity = Math.max(hemi.intensity, 0.85);
  // the pad swings back on its hinge and settles
  padA += padV * dt; padV += (-padA * 60 - padV * 5) * dt; if (PL.pivot) { PL.pivot.rotation.z = -padA; PL.pivot.updateMatrix(); }
  if (!st) return;
  const m = p.m;
  st.t += dt;
  if (st.phase === 'aim') {
    st.v = (Math.sin(st.t * st.speed - Math.PI / 2) + 1) / 2;
    ui.querySelector('.meter b').style.top = `calc(${(1 - st.v) * 100}% - 3px)`;
    m.armR.rotation.x = G.lerp(m.armR.rotation.x, -0.5, dt * 8); m.armL.rotation.x = G.lerp(m.armL.rotation.x, -1.1, dt * 8);
    if (G.hit('Space', 'KeyE', 'KeyF', 'Enter') || clicked) { st.phase = 'swing'; st.swing = 0; st.power = st.v; if (m.anim) m.anim.once('punch', 1.6); }
    clicked = false;
  } else if (st.phase === 'swing') {
    st.swing += dt; const k = Math.min(1, st.swing / 0.14);
    m.armR.rotation.x = -0.5 - k * 1.1; m.body.rotation.y = -k * 0.35;
    if (k >= 1) {
      const v = st.power, sc = Math.max(40, Math.min(999, Math.round(999 * (0.12 + 0.88 * Math.pow(v, 2.2)) + (Math.random() - 0.5) * 24)));
      st.scores[st.i] = sc; st.phase = 'show'; st.show = 0; st.shown = 0;
      padV = 2 + v * 9; G.shake = Math.max(G.shake, v * 1.2);
      G.audio.sfx('crash', 0.4 + v); tone(120 + v * 80, 0.18, 'square', 0.08);
    }
  } else if (st.phase === 'show') {
    st.show += dt;
    m.armR.rotation.x = G.lerp(m.armR.rotation.x, -0.5, dt * 6); m.body.rotation.y = G.lerp(m.body.rotation.y, 0, dt * 6);
    const sc = st.scores[st.i], n = Math.round(sc * Math.min(1, st.show / 0.8));
    if (n !== st.shown) { st.shown = n; drawDisp(String(n), sc >= 900 ? '#39ff9c' : sc >= 700 ? '#ffe66d' : '#ff7a45'); if ((n / 37 | 0) !== ((n - 1) / 37 | 0)) tone(400 + n, 0.03, 'square', 0.03); }
    if (st.show > 1.7) {
      renderUI();
      st.i++; if (st.i >= PUNCH.n) { finish(); return; }
      st.phase = 'aim'; st.t = 0; st.speed += 1.1; drawDisp('READY', '#39ff9c', `Punch ${st.i + 1} of 3`);
    }
  }
  if (st) renderUI();
  // hold the pose: stand at the machine, facing it
  m.root.position.set(p.x, 0, p.z); m.root.rotation.y = p.h;
  m.legL.rotation.x = 0.15; m.legR.rotation.x = -0.15;
};
})();
