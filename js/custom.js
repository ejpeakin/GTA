// Great Thief Adventure — cars you can see: paint, rims and window tint at Dex's Garage, and damage that shows.
// Paint: a fresh glossy respray. Rims: stock, chrome, black, gold or neon. Tint: none, light or limo. They stay on
// your own car (saved). Damage: hard crashes and bullets shatter the windows, a smashed nose or tail breaks its
// lights, bumpers sag and then fall off. Repairs at the garage (and a Quick Coat respray) fix it all.
'use strict';
(() => {
const V = G.veh, S = G.shops, g = () => G.game;
const PAINT = [['Candy Red', '#d1121b'], ['Midnight Black', '#121417'], ['Arctic White', '#f2f3f5'], ['Electric Blue', '#1f5fff'], ['Lime Green', '#5fd12a'],
  ['Sunset Orange', '#ff6a13'], ['Royal Purple', '#6a2bd9'], ['Gunmetal', '#4a5058'], ['Hot Pink', '#ff3d9a'], ['Gold Flake', '#d4a72c']];
const RIMS = [['Stock silver', null], ['Chrome', { color: 0xf2f4f7, shininess: 120, specular: 0xffffff }], ['Matte black', { color: 0x15171a, shininess: 6, specular: 0x111111 }],
  ['Gold', { color: 0xd4a72c, shininess: 90, specular: 0xffe9a0 }], ['Neon blue', { color: 0x1aa3ff, emissive: 0x1a8cff, emissiveIntensity: 0.9, shininess: 60, specular: 0x88ccff }]];
const TINT = [['No tint', null], ['Light tint', { color: 0x0e151b, shininess: 100, specular: 0x7fa6c0 }], ['Limo black', { color: 0x040506, shininess: 110, specular: 0x5a6a78 }]];
const COST = { paint: 400, rims: 600, tint: 250 };
const mats = {};   // shared materials per rim / tint choice
const matOf = (kind, i, o) => mats[kind + i] || (mats[kind + i] = new THREE.MeshPhongMaterial(o));
// ---------- which parts of a car are what ----------
const parts = (c) => {
  if (c.parts) return c.parts;
  const P = c.parts = { paint: [], glass: [], rims: [], hl: [], tl: [] };
  c.m.body.traverse(o => {
    if (!o.isMesh) return;
    if (o.material === c.m.bodyM) P.paint.push(o);
    else if (o.material === V.glass) P.glass.push(o);
    else if (o.material === V.hl) P.hl.push(o);
    else if (o.material === V.tl) P.tl.push(o);
  });
  for (const w of c.m.wheels) w.w.traverse && w.w.traverse(o => { if (o.isMesh && o.material === V.rimM) P.rims.push(o); });
  return P;
};
const can = (c, kind) => { const P = parts(c); return kind === 'paint' ? P.paint.length > 0 : kind === 'rims' ? P.rims.length > 0 : P.glass.length > 0; };
// ---------- applying a look ----------
const apply = (c, look) => {
  if (!c || !c.m) return; const P = parts(c);
  if (look.paint != null && P.paint.length) {
    const col = PAINT[look.paint][1], m = c.ownPaint || (c.ownPaint = new THREE.MeshPhongMaterial({ shininess: 70, specular: 0x555555 }));
    m.color.set(col); for (const o of P.paint) o.material = m; c.m.bodyM = m; c.color = col;
  }
  if (look.rims != null && P.rims.length) { const o = RIMS[look.rims][1]; for (const r of P.rims) r.material = o ? matOf('rim', look.rims, o) : V.rimM; }
  if (look.tint != null && P.glass.length) { const o = TINT[look.tint][1]; for (const q of P.glass) if (!q.broken) q.material = o ? matOf('tint', look.tint, o) : V.glass; }
  c.look = { ...(c.look || {}), ...look };
};
G.custom = { apply, PAINT, RIMS, TINT };
// ---------- the garage menus ----------
const sub = (kind, title, list) => ({ type: 'mods_' + kind, name: title, x: 0, z: 0, r: 0, noMap: true, noNear: true });
const pages = { paint: sub('paint', 'Respray'), rims: sub('rims', 'Rims'), tint: sub('tint', 'Window tint') };
const back = () => S.openPlace(G.world.places.find(p => p.type === 'mods' && G.d2(p.x, p.z, G.player.car ? G.player.car.x : G.player.x, G.player.car ? G.player.car.z : G.player.z) < 100) || G.world.places.find(p => p.type === 'mods'));
const keep = (c, look) => { if (c.mine && g().personal) { g().personal = { ...g().personal, ...look }; if (look.paint != null) g().personal.color = PAINT[look.paint][1]; } };
for (const [kind, list] of [['paint', PAINT], ['rims', RIMS], ['tint', TINT]]) {
  S.custom['mods_' + kind] = (pl, out) => {
    const c = G.player.car; if (!c) { out.push({ name: 'Bring a car', desc: 'Drive into the garage first', price: '', off: true }); return; }
    const cur = c.look && c.look[kind];
    list.forEach(([name], i) => out.push({ name, desc: cur === i ? 'On your car now' : kind === 'paint' ? 'A deep, glossy respray' : kind === 'rims' ? 'A full set of four' : 'All the windows', price: cur === i ? 'Fitted' : COST[kind], off: cur === i,
      act: () => { g().addMoney(-COST[kind]); apply(c, { [kind]: i }); keep(c, { [kind]: i }); g().toast(`${name} fitted`); G.audio.sfx('job'); } }));
    out.push({ name: '◂ Back to the garage', desc: '', price: '', act: () => back() });
  };
}
// the rows on the garage's own menu (js/shops.js calls S.custom.mods for the type 'mods')
S.custom.mods = (pl, out) => {
  const c = G.player.car; if (!c) return;
  const look = c.look || {};
  if (can(c, 'paint')) out.push({ name: 'Respray', desc: look.paint != null ? `Now: ${PAINT[look.paint][0]}` : 'Ten glossy colours', price: 'Pick', act: () => S.openPlace(pages.paint) });
  if (can(c, 'rims')) out.push({ name: 'Rims', desc: look.rims != null ? `Now: ${RIMS[look.rims][0]}` : 'Chrome, black, gold or neon', price: 'Pick', act: () => S.openPlace(pages.rims) });
  if (can(c, 'tint')) out.push({ name: 'Window tint', desc: look.tint != null ? `Now: ${TINT[look.tint][0]}` : 'Light or limo black', price: 'Pick', act: () => S.openPlace(pages.tint) });
};
// your own car comes back with its look
const spawnP = S.spawnPersonal;
S.spawnPersonal = () => {
  spawnP(); const pc = g().personal, c = S.mine;
  if (c && pc && !c.look) apply(c, { paint: pc.paint, rims: pc.rims, tint: pc.tint });
};
// ---------- damage you can see ----------
const crack = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d');
  x.fillStyle = '#9fb3c2'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#ffffff'; x.lineWidth = 1.5;
  for (let k = 0; k < 3; k++) {   // a few spider-web breaks
    const cx = 20 + Math.random() * 88, cy = 20 + Math.random() * 88;
    for (let a = 0; a < 9; a++) { const t = a / 9 * Math.PI * 2 + Math.random() * 0.3, r = 20 + Math.random() * 40; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(t) * r, cy + Math.sin(t) * r); x.stroke(); }
    for (const r of [8, 16]) { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); }
  }
  const t = new THREE.CanvasTexture(cv); return new THREE.MeshPhongMaterial({ map: t, transparent: true, opacity: 0.72, shininess: 30, specular: 0x333333 });
})();
const deadLight = new THREE.MeshLambertMaterial({ color: 0x2a2a2a });
V.smash = (c, quiet) => {
  const P = parts(c); if (!P.glass.length || P.glass.every(q => q.broken)) return false;
  for (const q of P.glass) { q.broken = true; q.material = crack; }
  if (!quiet) { V.fx.debris(c.x, 1.3, c.z, '#cfe6f5', 10, 4); G.audio.burst(0.25, 4200, 0.25, 0.8); }
  return true;
};
V.dented = (c, k) => {
  const D = c.dent, P = parts(c), e = c.m.extra || {};
  if (k > 0.75 || (k > 0.42 && Math.random() < 0.6)) V.smash(c);
  if (D.f > 0.45 && P.hl.length && !c.hlOut) { c.hlOut = true; for (const o of P.hl) o.material = deadLight; c.mesh.children.forEach(o => { if (o.material === V.beamMat) o.visible = false; }); }
  if (D.b > 0.45 && P.tl.length && !c.tlOut) { c.tlOut = true; for (const o of P.tl) o.material = deadLight; }
  for (const [b, v] of [[e.bumpF, D.f], [e.bumpB, D.b]]) {
    if (!b || !b.parent) continue;
    if (v > 0.9 && b.visible) { b.visible = false; V.fx.debris(c.x + Math.sin(c.h) * c.d.len * 0.5 * Math.sign(b.position.z), 0.4, c.z + Math.cos(c.h) * c.d.len * 0.5 * Math.sign(b.position.z), '#26292d', 4, 3); }
    else if (v > 0.5) { b.rotation.x = 0.22 * Math.sign(b.position.z); b.rotation.z = 0.12; b.userData.y0 = b.userData.y0 || b.position.y; b.position.y = b.userData.y0 - 0.07; }
  }
};
// everything back as new: repairs and resprays
V.fix = (c) => {
  if (!c || !c.m) return; const P = parts(c), e = c.m.extra || {};
  c.dent = { f: 0, b: 0, s: 0 }; const b = c.m.body; b.scale.set(1, 1, 1); b.position.z = 0; b.rotation.y = 0;
  for (const q of P.glass) q.broken = false;
  apply(c, { tint: (c.look && c.look.tint) || 0 });
  if (!c.look || c.look.tint == null) for (const q of P.glass) q.material = V.glass;
  for (const o of P.hl) o.material = V.hl; for (const o of P.tl) o.material = V.tl; c.hlOut = c.tlOut = false;
  c.mesh.children.forEach(o => { if (o.material === V.beamMat) o.visible = true; });
  for (const bp of [e.bumpF, e.bumpB]) if (bp) { bp.visible = true; bp.rotation.set(0, 0, 0); if (bp.userData.y0) bp.position.y = bp.userData.y0; }
};
})();
