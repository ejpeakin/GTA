// Great Thief Adventure — Sunny Cab: press K (or Call a cab in the pause menu) and a taxi drives over along the streets.
// Get in with E, pick where to go (each fare shown up front), and it drives you there on the streets with the meter
// running. Space skips the ride (full fare); E asks the driver to pull over and you pay what's on the meter.
// No cab stops for someone the cops are chasing, or for someone on an on-foot job.
'use strict';
(() => {
const C = G.cab = { st: null };   // st: null | 'coming' | 'waiting' | 'menu' | 'riding'
const g = () => G.game, W = G.world, V = G.veh, $ = id => document.getElementById(id);
const BASE = 15, PER_M = 0.3, TOP = 15;
const fareFor = (m) => Math.round(BASE + m * PER_M);
let cab = null, route = null, seg = 0, dest = null, waitT = 0, stuckT = 0, rideM = 0, lastX = 0, lastZ = 0, quote = 0, comeT = 0;
const hud = $('cabhud');
const say = (h) => { hud.innerHTML = h; hud.classList.toggle('on', !!h); };
// the cab drives on the right-hand side of each street of the GPS route (js/gps.js)
const laneRoute = (pts) => {
  const out = [];
  for (let k = 1; k < pts.length; k++) {
    const a = pts[k - 1], b = pts[k], L = Math.hypot(b.x - a.x, b.z - a.z); if (L < 0.5) continue;
    const dx = (b.x - a.x) / L, dz = (b.z - a.z) / L, o = W.LANE;
    out.push({ ax: a.x - dz * o, az: a.z + dx * o, bx: b.x - dz * o, bz: b.z + dx * o, dx, dz, L });
  }
  return out;
};
const remaining = () => { if (!route) return 0; let s = 0; for (let k = seg; k < route.length; k++) { const r = route[k]; s += k === seg ? Math.max(0, (r.bx - cab.x) * r.dx + (r.bz - cab.z) * r.dz) : r.L; } return s; };
const ahead = (range) => {   // nearest car or person in front of the cab
  const fx = Math.sin(cab.h), fz = Math.cos(cab.h); let best = range;
  const chk = (x, z, lat) => { const rx = x - cab.x, rz = z - cab.z, al = rx * fx + rz * fz; if (al > 0 && al < best && Math.abs(rx * fz - rz * fx) < lat) best = al; };
  for (const o of V.list) if (o !== cab && !o.dead) chk(o.x, o.z, 2.1);
  for (const q of G.act.peds) if (q.down <= 0) chk(q.x, q.z, 1.5);
  return best;
};
// steer along the lane, slow for corners and traffic, stop at the end
const input = (dt) => {
  if (!route || seg >= route.length) return { f: 0, s: 0, hb: true };
  let r = route[seg], t = (cab.x - r.ax) * r.dx + (cab.z - r.az) * r.dz;
  while (t > r.L - 1.5 && seg < route.length - 1) { seg++; r = route[seg]; t = (cab.x - r.ax) * r.dx + (cab.z - r.az) * r.dz; }
  // a point 9 m further along the route
  let need = Math.max(0, t) + 9, k = seg, tx = r.bx, tz = r.bz;
  while (k < route.length) { const q = route[k]; if (need <= q.L) { tx = q.ax + q.dx * need; tz = q.az + q.dz * need; break; } need -= q.L; k++; tx = q.bx; tz = q.bz; }
  const steer = G.clamp(G.angDiff(cab.h, Math.atan2(tx - cab.x, tz - cab.z)) * 2.2, -1, 1);
  const left = remaining(), toTurn = r.L - t, turning = seg < route.length - 1 && (route[seg + 1].dx !== r.dx || route[seg + 1].dz !== r.dz);
  let want = TOP;
  if (turning && toTurn < 24) want = 6.5;
  want = Math.min(want, Math.max(0, (left - 2.5) * 0.7));
  const free = ahead(16); if (free < 16) want = Math.min(want, Math.max(0, (free - 5.5) * 1.1));
  const vf = cab.vx * Math.sin(cab.h) + cab.vz * Math.cos(cab.h);
  // stuck behind something for a while: it squeezes past
  if (want > 3 && Math.abs(vf) < 0.8) { stuckT += dt; if (stuckT > 6) { stuckT = 0; const q = route[Math.min(seg + (toTurn < 12 ? 1 : 0), route.length - 1)], s2 = Math.min(q.L - 1, Math.max(0, (cab.x - q.ax) * q.dx + (cab.z - q.az) * q.dz) + 10);
    cab.x = q.ax + q.dx * s2; cab.z = q.az + q.dz * s2; cab.h = Math.atan2(q.dx, q.dz); cab.vx = cab.vz = 0; } } else stuckT = 0;
  const f = want < 0.3 && vf < 0.6 ? 0 : G.clamp((want - vf) * 0.6, -1, 1);
  return { f, s: steer, hb: want < 0.3 && Math.abs(vf) < 1.5 };
};
C.input = (c, dt) => input(dt);
const pos = () => { const p = G.player, c = p.car; return c ? { x: c.x, z: c.z } : { x: p.x, z: p.z }; };
const plan = (fx, fz, tx, tz, extra) => { const pts = G.gps.plan(fx, fz, tx, tz); pts.pop(); return laneRoute(pts.concat(extra || [])); };
const leave = (msg) => {
  if (cab && V.list.includes(cab)) { cab.free = false; cab.keep = false; cab.cab = false; cab.ai = G.act.trafficFromCar ? G.act.trafficFromCar(cab) : null; cab.npc = true; cab.despawnT = 0; }
  cab = null; route = null; C.st = null; say(''); closeMenu(); if (msg) g().toast(msg);
};
C.call = () => {
  const G2 = g(), p = G.player;
  if (!G2.started || G2.over > 0) return;
  if (C.st === 'riding' || C.st === 'menu') return;
  if (G2.heat > 0) return G2.toast('No cab will stop for someone the cops are chasing');
  if (p.car || (G.flight && G.flight.on)) return G2.toast('Get out of the vehicle first, then call a cab');
  if (p.swim) return G2.toast('Cabs don\'t do the sea. Swim back to shore first');
  if (G2.job && G2.job.def.foot) return G2.toast('This job is on foot: no cabs');
  if (cab) leave();
  const at = pos(), N = W.N, CELL = W.CELL; let s = null;
  for (let t = 0; t < 300 && !s; t++) { const x = Math.floor(Math.random() * N) * CELL, z = Math.floor(Math.random() * N) * CELL, d = Math.hypot(x - at.x, z - at.z); if (d > 80 && d < 170) s = { x, z }; }
  if (!s) s = { x: Math.round(at.x / CELL) * CELL, z: Math.round(at.z / CELL) * CELL };
  route = plan(s.x, s.z, at.x, at.z); seg = 0;
  const r0 = route[0]; if (!r0) return G2.toast('No cabs around here right now');
  cab = V.spawn('taxi', r0.ax, r0.az, Math.atan2(r0.dx, r0.dz), {}); cab.keep = true; cab.free = true; cab.cab = true; cab.npc = false;
  cab.ai = { custom: (c, dt) => V.drive(c, input(dt), dt) };
  C.st = 'coming'; comeT = 0; G2.toast(`A Sunny Cab is on its way (about ${Math.max(10, Math.round(remaining() / 9))}s)`); G.audio.sfx('job');
};
// ---------- where to? ----------
const places = () => {
  const at = { x: cab.x, z: cab.z }, P = W.places.filter(q => !q.noMap), out = [], seen = new Set();
  const add = (name, x, z, extra) => { if (seen.has(name)) return; seen.add(name); out.push({ name, x, z, extra }); };
  if (G.gps.way) add('📍 Your waypoint', G.gps.way.x, G.gps.way.z);
  const byName = (n) => P.filter(q => q.name === n).sort((a, b) => G.d2(a.x, a.z, at.x, at.z) - G.d2(b.x, b.z, at.x, at.z))[0];
  const sp = W.specials;
  for (const [label, n] of [['Dex\'s Garage', 'Dex\'s Garage'], ['The Velvet Lounge', 'The Velvet Lounge'], ['Pixel Palace', 'Pixel Palace'], ['Threads', 'Threads'], ['Sunset Motors', 'Sunset Motors'], ['Taco Loco', 'Taco Loco'], ['Bay Arms', 'Bay Arms'], ['Palmera National Bank', 'Palmera National Bank'], ['Coastline Savings', 'Coastline Savings'], ['Gas & Go', 'Gas & Go']]) { const q = byName(n); if (q) add(label, q.x, q.z); }
  if (sp.hospital) add('Mercy General Hospital', sp.hospital.x, sp.hospital.z);
  if (sp.court) add('Courthouse', sp.court.x, sp.court.z);
  for (const q of P.filter(q => q.type === 'home')) add(q.name, q.x, q.z);
  add('Palmera Beach', W.SIZE / 2, W.SIZE + 20);
  const AP = W.airport; if (AP && AP.roads) { const r = AP.roads[0], top = AP.roads[1]; add('✈️ Airport', W.SIZE, 300, [{ x: AP.road.x1 - 10, z: 300 }, { x: (r.x0 + r.x1) / 2, z: 300 }, { x: (r.x0 + r.x1) / 2, z: (top.z0 + top.z1) / 2 }, { x: AP.curb.x0 + 40, z: (top.z0 + top.z1) / 2 }]); }
  for (const o of out) { const rr = plan(cab.x, cab.z, o.x, o.z, o.extra); o.m = rr.reduce((s, q) => s + q.L, 0); o.fare = fareFor(o.m); o.route = rr; }
  return out.filter(o => o.m > 40);
};
const menu = $('cabmenu'), mlist = $('cablist');
const closeMenu = () => { if (menu.classList.contains('on')) { menu.classList.remove('on'); g().paused = false; g().resume(); } };
const openMenu = () => {
  C.st = 'menu'; g().paused = true; try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {}
  mlist.innerHTML = ''; const money = g().money;
  for (const o of places()) {
    const b = document.createElement('button'), ok = money >= o.fare;
    b.innerHTML = `<span>${o.name}</span><b>${G.fmt(o.fare)}</b>`; b.disabled = !ok; if (!ok) b.title = 'Not enough cash';
    b.onclick = () => go(o); mlist.appendChild(b);
  }
  $('cabcash').textContent = `You have ${G.fmt(money)} · $${BASE} + 30¢ a metre`;
  menu.classList.add('on');
};
$('cabout').onclick = () => { closeMenu(); getOut(false); };
const go = (o) => {
  closeMenu(); dest = o; route = o.route; seg = 0; quote = o.fare; rideM = 0; lastX = cab.x; lastZ = cab.z; C.st = 'riding';
  G.audio.sfx('door'); g().toast(`Heading to ${o.name.replace(/^\S+ (?=Y|A)/, '')}. Space skips the ride, E to get out early`);
};
const board = () => {
  const p = G.player; cab.ai = null; cab.driver = 'player'; p.car = cab; p.jy = 0; p.jv = 0; p.m.root.visible = false; G.audio.sfx('door'); openMenu();
};
// E near a waiting cab gets you in (js/game.js asks first, before stealing the nearest car)
C.board = () => { if (C.st !== 'waiting' || !cab) return false; const p = G.player; if (G.d2(p.x, p.z, cab.x, cab.z) > 8 * 8) return false; board(); return true; };
const getOut = (arrived) => {
  const G2 = g(), c = cab; if (!c) return;
  const owed = arrived ? quote : rideM > 5 ? Math.min(quote, fareFor(rideM)) : 0;
  if (G.player.car === c) G2.exitCar(c, true);
  if (owed) { G2.addMoney(-owed); G.audio.sfx('cash'); }
  leave(arrived ? `Thanks for riding Sunny Cab · ${G.fmt(owed)}` : owed ? `You paid the meter: ${G.fmt(owed)}` : 'You got out. No charge');
};
C.stop = () => { if (C.st !== 'riding') return false; route = route.slice(0, seg + 1); const r = route[seg], s2 = Math.min(r.L, Math.max(0, (cab.x - r.ax) * r.dx + (cab.z - r.az) * r.dz) + 10); r.bx = r.ax + r.dx * s2; r.bz = r.az + r.dz * s2; r.L = s2; C.pull = true; g().toast('The driver pulls over'); return true; };
// from the pause menu: back to the game, then call
$('cabbtn').onclick = () => { const r = $('resume'); if (r) r.click(); setTimeout(C.call, 60); };
C.riding = () => C.st === 'riding' || C.st === 'menu';
// ---------- every game step (from js/game.js) ----------
C.step = (dt) => {
  const G2 = g(), p = G.player;
  if (G.hit('KeyK')) C.call();
  if (!cab) return;
  if (!V.list.includes(cab) || cab.dead || cab.health <= 0) { if (G.player.car === cab) G2.exitCar(cab, true); return leave('The cab is wrecked'); }
  if (G2.over > 0) return leave();
  if (C.st === 'coming') {
    comeT += dt; const d = Math.hypot(cab.x - p.x, cab.z - p.z);
    if (G2.heat > 0) return leave('The cab driver saw the cops and drove off');
    if (comeT > 45 && d > 40) { const r = route[route.length - 1], s2 = Math.max(0, r.L - 30); cab.x = r.ax + r.dx * s2; cab.z = r.az + r.dz * s2; cab.h = Math.atan2(r.dx, r.dz); seg = route.length - 1; comeT = 0; }
    say(`🚕 Sunny Cab on its way · ${Math.round(d)} m`);
    if (remaining() < 3 && Math.abs(cab.vx) + Math.abs(cab.vz) < 1) { C.st = 'waiting'; waitT = 60; G.audio.sfx('horn'); G2.toast('Your cab is here. Walk up and press E'); }
  } else if (C.st === 'waiting') {
    waitT -= dt; const d = Math.hypot(cab.x - p.x, cab.z - p.z);
    say(`🚕 Your cab is waiting · ${Math.round(d)} m · <b>E</b> to get in · ${Math.ceil(waitT)}s`);
    if (G2.heat > 0) return leave('The cab driver saw the cops and drove off');
    if (waitT <= 0 || d > 250) return leave('Your cab gave up waiting');
  } else if (C.st === 'riding') {
    rideM += Math.hypot(cab.x - lastX, cab.z - lastZ); lastX = cab.x; lastZ = cab.z;
    if (G2.heat > 0) { G2.toast('"Not in my cab!" The driver kicks you out'); quote = fareFor(rideM); return getOut(true); }
    const meter = Math.min(quote, fareFor(rideM));
    say(`🚕 To <b>${dest.name}</b> · meter ${G.fmt(meter)} of ${G.fmt(quote)} · <b>Space</b> skip · <b>E</b> get out`);
    if (G.hit('Space') && !C.pull) {   // skip: you're there, full fare
      const r = route[route.length - 1], s2 = Math.max(0, r.L - 2); cab.x = r.ax + r.dx * s2; cab.z = r.az + r.dz * s2; cab.h = Math.atan2(r.dx, r.dz); cab.vx = cab.vz = 0; seg = route.length - 1;
      G2.snapCam(); return getOut(true);
    }
    if (remaining() < 3 && Math.abs(cab.vx) + Math.abs(cab.vz) < 1) { if (C.pull) { C.pull = false; quote = Math.min(quote, fareFor(rideM)); } getOut(true); }
  }
};
})();
