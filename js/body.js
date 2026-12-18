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
// injuries wear you down: health lost per second, and how far each one lowers your maximum health until it's treated
const INJ_DRAIN = { leg: 0.12, bleed: 0.6, head: 0.15 };
const INJ_CAP = { leg: 25, bleed: 15, head: 20 };
B.maxHealth = () => 100 - Object.keys(B.inj).reduce((s, k) => s + INJ_CAP[k], 0);

// ---------- paying the hospital on credit ----------
// can't cover a hospital charge? Pay what you have and you still get it; the rest is owed back plus 50% interest by the end of the next day.
// Miss that and a 25% late fee goes on, and collectors take half of any money you get (never your last $200) until it's paid.
B.debt = 0; B.debtDue = 0; B.late = false;
B.RATE = 1.5;   // credit: you pay back what you were short plus 50% (plus a 25% late fee if it's overdue)
const KEEP = 200;   // overdue collectors never take you below this much cash
B.canCredit = () => !B.late;
B.charge = (cost) => {
  const G2 = g();
  if (G2.money >= cost) { G2.addMoney(-cost); G.audio.sfx('cash'); return true; }
  if (B.late) { G2.toast('Pay your overdue hospital bill first'); G.audio.sfx('fail'); return false; }
  const paid = Math.max(0, G2.money), owe = Math.round((cost - paid) * B.RATE);
  if (paid) G2.addMoney(-paid);
  if (!B.debt) B.debtDue = G.tod.day + 1;
  B.debt += owe;
  G2.big('On credit', `You owe Mercy General ${G.fmt(B.debt)} · pay by the end of Day ${B.debtDue}`); G.audio.sfx('cash');
  hudDebt(); G2.save(); return true;
};
// a court fine works the same way: what you can't pay is owed back plus 50% by the end of the day after you're released,
// then a 25% late fee and the collectors. Pay it off on the courthouse steps.
B.hosp = B; B.hosp.who = 'Mercy General'; B.hosp.what = 'hospital bill';
B.court = { debt: 0, debtDue: 0, late: false, who: 'the court', what: 'court fine' };
B.fine = (cost, dueDay) => {
  const G2 = g(), C = B.court, paid = Math.min(Math.max(0, G2.money), cost), owe = Math.round((cost - paid) * B.RATE);
  if (paid) G2.addMoney(-paid);
  if (!owe) return 0;
  if (!C.debt || !C.late) C.debtDue = Math.max(C.debt ? C.debtDue : 0, dueDay);
  C.debt += owe; hudDebt(); G2.save(); return owe;
};
B.payBack = (a = B) => {
  const G2 = g(), n = Math.min(a.debt, Math.max(0, G2.money));
  if (n <= 0) { G2.toast('No cash to pay with'); G.audio.sfx('fail'); return; }
  G2.addMoney(-n); a.debt -= n; G.audio.sfx('cash');
  if (a.debt <= 0) { a.debt = 0; a.late = false; G2.big(a === B ? 'Bill paid off' : 'Fine paid off', a === B ? 'Mercy General thanks you' : 'Your slate with the court is clean'); } else G2.toast(`Paid ${G.fmt(n)} · ${G.fmt(a.debt)} still owed`);
  hudDebt(); G2.save();
};
const hudDebt = () => {
  const e = $('debt'); if (!e) return;
  const on = [B, B.court].filter(a => a.debt > 0);
  e.style.display = on.length ? '' : 'none'; e.textContent = '';
  for (const a of on) {
    const d = document.createElement('div'); d.className = a.late ? 'late' : '';
    d.textContent = a.late ? `Overdue: ${G.fmt(a.debt)} to ${a === B ? 'Mercy General' : 'the court'} · collectors take half your income`
      : a === B ? `Owe Mercy General ${G.fmt(a.debt)} · due end of Day ${a.debtDue}` : `Court fine ${G.fmt(a.debt)} · pay at the Courthouse by end of Day ${a.debtDue}`;
    e.appendChild(d);
  }
};
B.hudDebt = hudDebt;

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
B.discharge = () => { B.inj = {}; G.player.health = 100; B.feed({ hunger: 50, thirst: 60 }); B.hunger = Math.max(B.hunger, 50); B.thirst = Math.max(B.thirst, 60); B.sleep = Math.max(B.sleep, 60); hudInj(); };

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
  for (const k in B.inj) drain += INJ_DRAIN[k] || 0;
  if (B.inj.bleed && Math.random() < dt * 2.5) G.veh.fx.puff(p.x, p.car ? 0.4 : 0.25, p.z, 0x9e0f22, 0, 0.35, 0.3);
  const cap = B.maxHealth(); if (p.health > cap) p.health = cap;
  // the hospital bill and court fines: overdue after the day they were due; then collectors take half of your income (never your last $200)
  for (const a of [B, B.court]) if (a.debt > 0 && !a.late && G.tod.day > a.debtDue) {
    if (!B.seen || B.seen === -1) B.seen = null;
    a.late = true; a.debt = Math.round(a.debt * 1.25); G2.big(a === B ? 'Hospital bill overdue' : 'Court fine overdue', `+25% late fee · collectors will take half of your income until ${G.fmt(a.debt)} is paid`); G.audio.sfx('fail'); hudDebt(); G2.save();
  }
  // collectors take half of whatever money comes in (one half for both debts, the hospital first), but always leave you $200 for food and water
  const late = [B, B.court].filter(a => a.late && a.debt > 0);
  if (late.length) {
    const m = G2.money, prev = B.seen == null ? KEEP : B.seen === -1 ? m : B.seen;   // the day it goes overdue: half of what you hold above $200; after a load: just new income
    const owed = late.reduce((t, a) => t + a.debt, 0), n = Math.min(owed, Math.floor(Math.max(0, m - prev) / 2), Math.max(0, m - KEEP));
    if (n > 0) {
      G2.addMoney(-n); let left = n;
      for (const a of late) { const k = Math.min(a.debt, left); a.debt -= k; left -= k; if (a.debt <= 0) { a.debt = 0; a.late = false; } }
      G2.toast(owed - n <= 0 ? 'Collectors: your debts are paid off' : `Collectors took half: ${G.fmt(n)} · ${G.fmt(owed - n)} still owed`); hudDebt(); G2.save();
    }
    B.seen = G2.money;
  } else B.seen = null;
  if (drain) G2.hurt(drain * dt, 'body');
  // a concussion blurs and sways the view now and then
  const view = $('view');
  if (B.inj.head) { blurT += dt; const b = Math.max(0, Math.sin(blurT * 0.9)) * 2.2; view.style.filter = b > 0.2 ? `blur(${b.toFixed(1)}px)` : ''; }
  else if (view.style.filter) view.style.filter = '';
  hud();
  const hp = $('hp'); if (hp) { const c = B.maxHealth(); hp.style.background = c < 100 ? `linear-gradient(90deg, #0008 ${c}%, #5a1010 ${c}%)` : ''; }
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
B.save = () => ({ needs: { h: Math.round(B.hunger), t: Math.round(B.thirst), s: Math.round(B.sleep) }, inj: Object.keys(B.inj), debt: { amt: B.debt, due: B.debtDue, late: B.late }, fine: { amt: B.court.debt, due: B.court.debtDue, late: B.court.late } });
B.load = (d) => {
  const n = d && d.needs; B.hunger = n ? n.h : 100; B.thirst = n ? n.t : 100; B.sleep = n ? n.s : 100;
  B.inj = {}; for (const k of (d && d.inj) || []) if (B.INJURIES[k]) B.inj[k] = 1;
  for (const k in warned) warned[k] = false;
  const db = d && d.debt; B.debt = db ? db.amt || 0 : 0; B.debtDue = db ? db.due || 0 : 0; B.late = !!(db && db.late); B.seen = -1;
  const fn = d && d.fine, C = B.court; C.debt = fn ? fn.amt || 0 : 0; C.debtDue = fn ? fn.due || 0 : 0; C.late = !!(fn && fn.late);
  hudInj(); hud(); hudDebt();
};
})();
