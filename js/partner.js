// Great Thief Adventure — Vee, a second character you can switch to (T, or D-pad left on a controller).
// Each has their own cash, spot in the city and outfit; the one you're not playing waits where you left them
// (a ⇄ pin on the map). You can't switch with the cops on you, in a car, in the water, or mid-job.
'use strict';
(() => {
const P = G.partner = { who: 0 };
const A = G.act, W = G.world, g = () => G.game, $ = id => document.getElementById(id);
const NAME = ['you', 'Vee'], OUT = () => G.shops.OUTFITS;
const VEE_OUTFIT = OUT().findIndex(o => o.name === 'Violet Racer');
const gar = W.specials.garage;
P.other = { x: gar.x - 9, z: gar.z + 7, h: 0.6, money: 800, outfit: VEE_OUTFIT };   // Vee starts by Dex's Garage
// the one you're not playing: a figure that stands and breathes, a name over the head, a pin on the map
const fig = A.hero({}); G.scene.add(fig.root);
const tagC = document.createElement('canvas'); tagC.width = 256; tagC.height = 64;
const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(tagC), depthTest: false, transparent: true }));
tag.scale.set(1.6, 0.4, 1); tag.position.y = 2.25; tag.renderOrder = 5; fig.root.add(tag);
const label = (t) => { const c = tagC.getContext('2d'); c.clearRect(0, 0, 256, 64); c.font = '800 38px Barlow, sans-serif'; c.textAlign = 'center'; c.lineWidth = 7; c.strokeStyle = '#000a'; c.strokeText(t, 128, 44); c.fillStyle = '#e2b6ff'; c.fillText(t, 128, 44); tag.material.map.needsUpdate = true; };
const pin = { type: 'partner', name: 'Vee', x: 0, z: 0, r: 0, noNear: true };
W.places.push(pin);
const place = () => {
  const o = P.other; fig.root.position.set(o.x, 0, o.z); fig.root.rotation.y = o.h; pin.x = o.x; pin.z = o.z;
  const who = NAME[P.who ^ 1]; pin.name = who === 'you' ? 'You' : who; label(pin.name);
  A.dress(fig, OUT()[o.outfit] || OUT()[0]);
};
place();
// ---------- switching ----------
const why = () => {
  const G2 = g(), p = G.player;
  if (G2.over > 0) return 'Not now';
  if (G2.heat > 0) return 'Lose the cops before you switch';
  if (p.car || G.flight.on) return 'Get out first, then switch';
  if (p.swim) return 'Get out of the water first';
  if (G2.job || G2.race || G.crime.job) return 'Finish what you\'re doing first';
  if (G.crime.loot > 0) return 'Stash the loot first';
  if (G.heist && (G.heist.stage === 'go' || G.heist.stage === 'escape')) return 'Not in the middle of a heist';
  return '';
};
let swapT = 0;
P.swap = () => {
  const no = why(); if (no) { g().toast(no); G.audio.sfx('fail'); return false; }
  if (swapT > 0) return false;
  const fade = $('swap'); fade.classList.add('on'); swapT = 0.9;
  setTimeout(() => {
    const G2 = g(), p = G.player, o = P.other;
    const me = { x: p.x, z: p.z, h: p.h, money: G2.money, outfit: G2.outfit };
    G.weapon.hide();
    p.x = o.x; p.z = o.z; p.h = o.h; p.vx = p.vz = 0; p.jy = 0;
    G2.money = o.money; G2.outfit = o.outfit; A.dress(p.m, OUT()[o.outfit] || OUT()[0]);
    P.other = me; P.who ^= 1; place();
    G2.snapCam && G2.snapCam();
    G2.big(P.who ? 'Vee' : 'Back to you', `${G.fmt(G2.money)} in ${P.who ? 'her' : 'your'} pocket`); G2.save();
    fade.classList.remove('on');
  }, 380);
  return true;
};
// ---------- every frame ----------
let prevT = 0;
const tick = () => {
  requestAnimationFrame(tick);
  const dt = G.clamp(G.time - prevT, 0, 0.2); prevT = G.time; const G2 = g();
  if (swapT > 0) swapT -= dt;
  if (!G2.started || G2.paused) return;
  const p = G.player, near = G.d2(p.x, p.z, P.other.x, P.other.z) < 90 * 90;
  fig.root.visible = near;
  if (near && fig.anim) { fig.anim.play('idle'); fig.anim.mixer.update(dt); }
  // walk into them and they step aside a little
  const dx = P.other.x - p.x, dz = P.other.z - p.z, d = Math.hypot(dx, dz);
  if (!p.car && d < 0.7 && d > 0.01) { p.x -= dx / d * (0.7 - d); p.z -= dz / d * (0.7 - d); }
};
requestAnimationFrame(tick);
G.saveHooks.push({ save: () => ({ partner: { who: P.who, other: P.other } }),
  load: d => { if (d.partner && d.partner.other) { P.who = d.partner.who || 0; P.other = { ...P.other, ...d.partner.other }; place(); } } });
})();
