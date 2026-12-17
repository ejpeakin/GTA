// Great Thief Adventure — the body: hunger, thirst and sleep that run down and cost health when empty,
// and injuries (a broken leg, bleeding, a concussion) that stay until a doctor at Mercy General treats them.
'use strict';
(() => {
const B = G.body = { hunger: 100, thirst: 100, sleep: 100, inj: {} };
const $ = id => document.getElementById(id), g = () => G.game;

// per game hour (40 real seconds); running doubles hunger and thirst, swimming makes you thirstier still
const RATE = { hunger: 4, thirst: 6, sleep: 3.2 };
// health lost per second while a need is empty
const EMPTY = { hunger: 0.35, thirst: 0.5, sleep: 0.25 };
const NEED_NAME = { hunger: 'hungry', thirst: 'thirsty', sleep: 'exhausted' };
const NEED_TIP = { hunger: 'Grab food at Taco Loco or a Quick Stop', thirst: 'Buy a drink at Taco Loco or a Quick Stop', sleep: 'Sleep at a home you own, or tap Z to nap on the street' };
B.INJURIES = {
  leg: { name: 'Broken leg', cost: 2500, effect: 'You can only limp' },
  bleed: { name: 'Bleeding', cost: 900, effect: 'Health drains until it is bandaged' },
  head: { name: 'Concussion', cost: 1400, effect: 'Blurry, dizzy, short of breath' },
};
B.WASTED_BILL = 2000;   // waking up in hospital, before any treatment

B.injured = () => Object.keys(B.inj).length > 0;
B.treatCost = () => Object.keys(B.inj).reduce((s, k) => s + B.INJURIES[k].cost, 0);
B.limp = () => !!B.inj.leg;
B.speedMul = () => (B.inj.leg ? 0.5 : 1) * (B.sleep <= 0 ? 0.8 : 1);
B.canSprint = () => !B.inj.leg;
B.staminaMul = () => (B.inj.head ? 0.5 : 1) * (B.sleep < 15 ? 0.4 : 1);

B.injure = (k, quiet) => {
  if (B.inj[k] || g().over > 0) return;
  B.inj[k] = 1;
  if (!quiet) { g().big(B.INJURIES[k].name + '!', B.INJURIES[k].effect + ' · get to Mercy General'); G.audio.sfx('fail'); }
  hudInj(); g().save();
};
B.heal = k => { delete B.inj[k]; hudInj(); };

// what hurt you decides what breaks
B.hurt = (dmg, cause, o = {}) => {
  if (g().over > 0 || G.player.health <= 0) return;
  const r = Math.random();
  if (cause === 'car') {                    // run over: o.rel is how fast it hit you (m/s)
    if (o.rel > 12 || (o.rel > 8 && r < 0.5)) B.injure('leg');
    if (o.rel > 15) B.injure('bleed', true);
    if (o.rel > 17) B.injure('head', true);
  } else if (cause === 'bail') { if (o.sp > 18 || (o.sp > 12 && r < 0.4)) B.injure('leg'); if (o.sp > 22) B.injure('head', true); }
  else if (cause === 'blast') { if (dmg > 30) B.injure('head'); if (dmg > 20) B.injure('bleed', true); if (dmg > 45) B.injure('leg', true); }
  else if (cause === 'bite') B.injure('bleed');
  else if (cause === 'crash') { if (o.imp > 30 || (o.imp > 24 && r < 0.4)) B.injure('head'); }
};

// eat, drink, sleep: amounts are points of each bar
B.feed = ({ hunger = 0, thirst = 0, sleep = 0 }) => {
  B.hunger = Math.min(100, B.hunger + hunger); B.thirst = Math.min(100, B.thirst + thirst); B.sleep = Math.min(100, B.sleep + sleep);
  for (const k of ['hunger', 'thirst', 'sleep']) if (B[k] > 30) warned[k] = false;
};
// hours of sleep: the bar fills, and you wake a bit hungry and thirsty
B.slept = (hours, full = true) => {
  B.hunger = Math.max(5, B.hunger - RATE.hunger * hours * 0.5); B.thirst = Math.max(5, B.thirst - RATE.thirst * hours * 0.5);
  B.sleep = full ? 100 : Math.min(100, B.sleep + hours * 11);
  warned.sleep = false;
};
// the bill for waking up in hospital: the stay plus whatever they had to fix
B.hospitalBill = () => B.WASTED_BILL + B.treatCost();
B.discharge = () => { B.inj = {}; B.feed({ hunger: 50, thirst: 60 }); B.hunger = Math.max(B.hunger, 50); B.thirst = Math.max(B.thirst, 60); B.sleep = Math.max(B.sleep, 60); hudInj(); };

// napping on the street (Z): four hours, half a night's rest, and someone may go through your pockets
B.nap = () => {
  const G2 = g(), p = G.player;
  if (p.car || p.swim || p.down > 0 || G2.over > 0) return G2.toast('Find somewhere to lie down');
  if (G2.heat) return G2.toast('Lose the cops first');
  if (G2.job || G2.race || G.crime.job) return G2.toast('Not in the middle of a job');
  if (B.sleep > 70) return G2.toast("You're not tired");
  const h = (G.tod.hour + 4) % 24; G.tod.set(h); B.slept(4, false);
  let msg = 'Back on your feet';
  if (Math.random() < 0.25 && G2.money > 20) { const lost = Math.round(G2.money * 0.15); G2.addMoney(-lost); msg = `Someone went through your pockets: -${G.fmt(lost)}`; }
  G2.big('You napped on a bench', `${G.tod.clock()} · ${msg}`); G2.save();
};

const warned = {};
let blurT = 0;
B.update = (dt) => {
  const G2 = g(), p = G.player;
  if (G2.over > 0) return;
  if (G.hit('KeyZ')) B.nap();
  const hrs = dt / 40, ctl = G.ctrl(), running = !p.car && ctl.sprint && (ctl.f || ctl.s), busy = running || p.swim ? 2 : 1;
  B.hunger = Math.max(0, B.hunger - RATE.hunger * hrs * busy);
  B.thirst = Math.max(0, B.thirst - RATE.thirst * hrs * busy * (p.swim ? 1.5 : 1));
  B.sleep = Math.max(0, B.sleep - RATE.sleep * hrs);
  let drain = 0;
  for (const k of ['hunger', 'thirst', 'sleep']) {
    if (B[k] <= 0) drain += EMPTY[k];
    if (B[k] < 20 && !warned[k]) { warned[k] = true; G2.toast(`You're ${NEED_NAME[k]}. ${NEED_TIP[k]}`); G.audio.sfx('fail'); }
  }
  if (B.inj.bleed) { drain += 0.2; if (Math.random() < dt * 1.5) G.veh.fx.puff(p.x, p.car ? 0.4 : 0.25, p.z, 0x9e0f22, 0, 0.35, 0.3); }
  if (drain) G2.hurt(drain * dt, 'body');
  // a concussion blurs and sways the view now and then
  const view = $('view');
  if (B.inj.head) { blurT += dt; const b = Math.max(0, Math.sin(blurT * 0.9)) * 2.2; view.style.filter = b > 0.2 ? `blur(${b.toFixed(1)}px)` : ''; }
  else if (view.style.filter) view.style.filter = '';
  hud();
};

// ---------- HUD ----------
const hud = () => {
  for (const [k, id] of [['hunger', 'hu'], ['thirst', 'th'], ['sleep', 'sl']]) {
    const e = $(id); if (!e) continue; e.firstChild.style.width = B[k] + '%'; e.classList.toggle('low', B[k] < 20);
  }
};
const hudInj = () => {
  const e = $('inj'); if (!e) return;
  const ks = Object.keys(B.inj);
  e.textContent = ks.length ? ks.map(k => B.INJURIES[k].name).join(' · ') + ' · get to Mercy General' : '';
  e.style.display = ks.length ? '' : 'none';
};

// ---------- save ----------
B.save = () => ({ needs: { h: Math.round(B.hunger), t: Math.round(B.thirst), s: Math.round(B.sleep) }, inj: Object.keys(B.inj) });
B.load = (d) => {
  const n = d && d.needs; B.hunger = n ? n.h : 100; B.thirst = n ? n.t : 100; B.sleep = n ? n.s : 100;
  B.inj = {}; for (const k of (d && d.inj) || []) if (B.INJURIES[k]) B.inj[k] = 1;
  for (const k in warned) warned[k] = false;
  hudInj(); hud();
};
})();
