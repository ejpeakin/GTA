// Great Thief Adventure — the body: nourishment (food and drink in one bar) and sleep that run down and cost health when empty,
// and injuries (a broken leg, bleeding, a concussion) that stay until a doctor at Mercy General treats them.
'use strict';
(() => {
const B = G.body = { food: 100, sleep: 100, inj: {}, booze: 0 };
const $ = id => document.getElementById(id), g = () => G.game;

// per game hour (40 real seconds); running and swimming burn through nourishment twice as fast
const RATE = { food: 5, sleep: 3.2 };
// health lost per second while a need is empty
const EMPTY = { food: 0.45, sleep: 0.25 };
const NEEDS = ['food', 'sleep'];
const NEED_NAME = { food: 'starving and parched', sleep: 'exhausted' };
const NEED_TIP = { food: 'Grab a bite or a drink at Taco Loco or a Quick Stop', sleep: '' };
B.INJURIES = {
  leg: { name: 'Broken leg', cost: 2500, effect: 'You can only limp' },
  bleed: { name: 'Bleeding', cost: 900, effect: 'Health drains until it is bandaged' },
  head: { name: 'Concussion', cost: 1400, effect: 'Blurry, dizzy, short of breath' },
};
B.WASTED_BILL = 2000;   // waking up in hospital, before any treatment
// injuries wear you down: health lost per second, and how far each one lowers your maximum health until it's treated
const INJ_DRAIN = { leg: 0.12, bleed: 0.2, head: 0.15 };   // bleeding: about 9 health a minute, so there's time to reach Mercy General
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

// eat, drink, sleep: amounts are points of each bar. Food and drink both fill nourishment
B.feed = ({ food = 0, hunger = 0, thirst = 0, sleep = 0 }) => {
  B.food = Math.min(100, B.food + food + hunger + thirst); B.sleep = Math.min(100, B.sleep + sleep);
  for (const k of NEEDS) if (B[k] > 30) warned[k] = false;
};
// hours of sleep: the bar fills, and you wake up a bit hungry
B.slept = (hours, full = true) => {
  B.food = Math.max(5, B.food - RATE.food * hours * 0.5);
  B.sleep = full ? 100 : Math.min(100, B.sleep + hours * 11);
  warned.sleep = false;
};
// the bill for waking up in hospital: the stay plus whatever they had to fix
B.hospitalBill = () => B.WASTED_BILL + B.treatCost();
B.discharge = () => { B.inj = {}; G.player.health = 100; B.food = Math.max(B.food, 60); B.sleep = Math.max(B.sleep, 60); hudInj(); };

// no napping on benches: you sleep in a place you've bought (the Sea Breeze Motel, the Beach Condo or the Hilltop Villa).
// Z just reminds you where
const SLEEP_TIP = 'Sleep in a place of your own: a room at the Sea Breeze Motel ($2,500), the Beach Condo or the Hilltop Villa';
B.sleepTip = () => { const own = W_homes().filter(p => g().owned[p.name]).map(p => p.name); return own.length ? `Go home to sleep: ${own.join(' or ')}` : SLEEP_TIP; };
const W_homes = () => G.world.places.filter(p => p.type === 'home');
B.nap = () => g().toast(B.sleepTip());

// ---------- drinks at the Velvet Lounge ----------
// booze counts drinks in your system; your body clears about one an hour. Every drink blurs your view a bit more.
// 2.5+ tipsy (your steps and steering start to wander; a patrol that sees you driving pulls you over for a DUI), 5+ drunk,
// 8+ you pass out and wake up outside the bar the next morning
B.TIPSY = 2.5; B.DRUNK = 5; B.BLACKOUT = 8;
B.sway = () => G.clamp((B.booze - 2) / 4, 0, 1);
B.blur = () => Math.min(4, B.booze * 0.5);   // px of blur: 0.5 per drink, up to 4
B.drink = (n) => {
  const was = B.booze; B.booze += n; if (B.booze >= B.TIPSY) B.felt = true;
  if (B.booze >= B.BLACKOUT) { blackout(); return; }
  if (B.booze >= B.DRUNK && was < B.DRUNK) { g().toast("You're drunk. The room is spinning: stay off the road"); G.audio.sfx('fail'); }
  else if (B.booze >= B.TIPSY && was < B.TIPSY) g().toast("You're feeling tipsy. Driving now could get you a DUI");
  else if (B.booze >= B.BLACKOUT - 2) g().toast('One more and you\'ll be under the table');
  else g().toast('Cheers');
};
// too many: the night goes dark. You wake up on the pavement outside the Velvet Lounge at 9 the next morning
const blackout = () => {
  const G2 = g(), p = G.player, R = G.world.barRoom && G.world.barRoom.R;
  if (G.shops.open) G.shops.close();
  const hrs = (9 - G.tod.hour + 24) % 24 || 24; G.tod.set(9);   // the coming morning
  B.booze = 0; B.felt = false; B.food = Math.max(5, B.food - RATE.food * hrs * 0.5); warned.food = false;
  if (R) { p.x = R.cx + 2.5; p.z = R.z1 + 3; p.h = Math.PI; p.vx = p.vz = 0; }
  if (G2.heat) G2.setHeat(0);
  G2.snapCam(); G2.big('You passed out', `Day ${G.tod.day} · ${G.tod.clock()} · you wake up outside the Velvet Lounge`); G.audio.sfx('fail'); G2.save();
};

const warned = {};
let blurT = 0;
B.update = (dt) => {
  const G2 = g(), p = G.player;
  if (G2.over > 0) return;
  if (G.hit('KeyZ')) B.nap();
  const hrs = dt / 40, ctl = G.ctrl(), running = !p.car && ctl.sprint && (ctl.f || ctl.s), busy = running || p.swim ? 2 : 1;
  B.food = Math.max(0, B.food - RATE.food * hrs * busy);
  B.sleep = Math.max(0, B.sleep - RATE.sleep * hrs);
  if (B.booze > 0) { B.booze = Math.max(0, B.booze - hrs); if (B.felt && B.booze < 1) { B.felt = false; G2.toast('You feel sober again'); } }
  let drain = 0;
  for (const k of NEEDS) {
    if (B[k] <= 0) drain += EMPTY[k];
    if (B[k] < 20 && !warned[k]) { warned[k] = true; G2.toast(`You're ${NEED_NAME[k]}. ${NEED_TIP[k] || B.sleepTip()}`); G.audio.sfx('fail'); }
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
  const bb = B.blur();   // a concussion comes and goes; drink blurs the view steadily, more with every glass
  if (B.inj.head || bb > 0.15) { blurT += dt; const b = Math.max(B.inj.head ? Math.max(0, Math.sin(blurT * 0.9)) * 2.2 : 0, bb * (0.85 + 0.15 * Math.sin(blurT * 1.3))); view.style.filter = b > 0.15 ? `blur(${b.toFixed(1)}px)` : ''; }
  else if (view.style.filter) view.style.filter = '';
  hud();
  const hp = $('hp'); if (hp) { const c = B.maxHealth(); hp.style.background = c < 100 ? `linear-gradient(90deg, #0008 ${c}%, #5a1010 ${c}%)` : ''; }
};

// ---------- HUD ----------
const hud = () => {
  for (const [k, id] of [['food', 'nu'], ['sleep', 'sl']]) {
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
B.save = () => ({ needs: { f: Math.round(B.food), s: Math.round(B.sleep) }, booze: Math.round(B.booze * 10) / 10, inj: Object.keys(B.inj), debt: { amt: B.debt, due: B.debtDue, late: B.late }, fine: { amt: B.court.debt, due: B.court.debtDue, late: B.court.late } });
B.load = (d) => {
  const n = d && d.needs; B.food = !n ? 100 : n.f != null ? n.f : Math.min(n.h, n.t); B.sleep = n ? n.s : 100;   // older saves: the emptier of hunger and thirst
  B.inj = {}; for (const k of (d && d.inj) || []) if (B.INJURIES[k]) B.inj[k] = 1;
  B.booze = (d && d.booze) || 0;
  for (const k in warned) warned[k] = false;
  const db = d && d.debt; B.debt = db ? db.amt || 0 : 0; B.debtDue = db ? db.due || 0 : 0; B.late = !!(db && db.late); B.seen = -1;
  const fn = d && d.fine, C = B.court; C.debt = fn ? fn.amt || 0 : 0; C.debtDue = fn ? fn.due || 0 : 0; C.late = !!(fn && fn.late);
  hudInj(); hud(); hudDebt();
};
})();
