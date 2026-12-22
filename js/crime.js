// Great Thief Adventure — robberies: banks, corner stores, armored trucks, and stashing the loot
'use strict';
(() => {
const R = G.crime = { loot: 0, job: null, truck: null, truckT: 40 };
const W = G.world, V = G.veh, A = G.act, $ = id => document.getElementById(id);
const rand = (a, b) => Math.round((a + Math.random() * (b - a)) / 10) * 10;
const bar = (k, label) => { $('prog').style.display = k == null ? 'none' : 'block'; if (k != null) { $('progb').style.width = Math.min(100, k * 100) + '%'; $('progl').textContent = label; } };

R.alarm = () => { for (let i = 0; i < 8; i++) G.audio.tone(i % 2 ? 880 : 660, 0.24, 'square', 0.05, 0, i * 0.26); };
R.start = (place) => {
  const g = G.game, night = G.tod.isNight(), bank = place.type === 'bank';
  if ((place.nextDay || 0) > G.tod.day) { g.toast(bank ? 'The vault is empty. Come back tomorrow.' : 'The register is empty. Come back tomorrow.'); return; }
  R.job = { place, t: 0, dur: bank ? (night ? 12 : 8) : (night ? 4 : 3), night, bank };
  if (bank && !night) { g.setHeat(Math.max(g.heat, 2)); R.alarm(); }
  A.scare(place.x, place.z, 30);
};
// a heist's vault (js/heist.js): its own crack time, haul and heat; the alarm may go off as you start (alarm: stars)
R.startHeist = (place, o) => {
  const g = G.game; R.job = { place, t: 0, dur: o.dur, bank: true, heist: true, amt: o.amt, heat: o.heat, night: false };
  if (o.alarm) { g.setHeat(Math.max(g.heat, o.alarm)); R.alarm(); }
  A.scare(place.x, place.z, 30);
};
R.lose = () => { if (R.loot > 0) { G.game.toast(`The loot is gone (${G.fmt(R.loot)})`); R.loot = 0; } R.cut = 0; R.job = null; bar(null); if (R.onLose) R.onLose(); };
R.stashes = () => [W.specials.garage, ...W.places.filter(p => p.type === 'home' && G.game.owned[p.name])];

R.update = (dt) => {
  const p = G.player, g = G.game, j = R.job, px = p.car ? p.car.x : p.x, pz = p.car ? p.car.z : p.z;
  let hint = '';
  if (j) {
    const inside = !p.car && G.d2(p.x, p.z, j.place.x, j.place.z) < (j.place.r + 2) ** 2;
    if (!inside || g.over > 0) { R.job = null; bar(null); g.toast('Robbery abandoned'); }
    else {
      j.t += dt; bar(j.t / j.dur, j.heist ? 'Drilling the main vault…' : j.bank ? 'Cracking the vault…' : 'Emptying the register…');
      if (j.t >= j.dur) {
        const pl = j.place, amt = j.amt || (j.bank ? rand(...pl.vault) * (j.night ? 1.25 : 1) : rand(...(pl.till || [250, 600])) * (j.night ? 1.3 : 1));
        R.loot += amt; R.lastPlace = pl; if (!j.heist) pl.nextDay = G.tod.day + 1; R.job = null; bar(null); g.charge(j.bank ? 'bank' : 'store');
        g.setHeat(Math.max(g.heat, j.heat || (j.bank ? (j.night ? 3 : 4) : (j.night ? 1 : 2)))); R.alarm();
        g.big(j.heist ? 'The big score!' : j.bank ? 'Bank job!' : 'Easy money', `${G.fmt(amt)} in loot. Lose the cops, then stash it at Dex's Garage`);
        if (j.heist && R.onCrack) R.onCrack();
        A.scare(pl.x, pl.z, 40);
      }
    }
  }
  // stash loot at a safehouse once the heat is off
  if (R.loot > 0) for (const s of R.stashes()) if (G.d2(px, pz, s.x, s.z) < 49) {
    if (g.heat > 0) hint = 'Lose the cops before you stash the loot';
    else {
      const cut = Math.round(R.loot * (R.cut || 0) / 10) * 10, mine = R.loot - cut;   // a heist crew takes its cut
      g.addMoney(mine); g.big('Loot stashed', '+' + G.fmt(mine) + ' is yours' + (cut ? ` · ${R.cutWho} takes ${G.fmt(cut)}` : '')); G.audio.sfx('job');
      R.loot = 0; R.cut = 0; if (R.onStash) R.onStash(mine); g.save();
    }
  }
  // armored trucks roam during the day
  if (R.truck && !V.list.includes(R.truck)) R.truck = null;
  R.truckT -= dt;
  if (!R.truck && R.truckT <= 0 && G.tod.hour > 7 && G.tod.hour < 19) {
    R.truckT = 150 + Math.random() * 120;
    for (let t = 0; t < 30; t++) {
      const i = Math.floor(Math.random() * W.N), jj = Math.floor(Math.random() * W.N), dir = G.pick([[1, 0], [0, 1], [-1, 0], [0, -1]]);
      if (i + dir[0] < 0 || jj + dir[1] < 0 || i + dir[0] >= W.N || jj + dir[1] >= W.N) continue;
      const x = i * W.CELL + dir[0] * 20 - dir[1] * W.LANE, z = jj * W.CELL + dir[1] * 20 + dir[0] * W.LANE, d = Math.hypot(x - px, z - pz);
      if (d < 120 || d > 200) continue;
      const c = R.truck = V.spawn('armored', x, z, Math.atan2(dir[0], dir[1]), { npc: true });
      c.ai = A.newTrafficAI(i, jj, dir); c.ai.cruise = 9; c.keep = true;
      g.toast('An armored truck is on the move. Find the gold marker on your map.');
      break;
    }
  }
  return hint;
};
// ramming or shooting it is an attack on the truck, not a car theft
R.hitTruck = (c) => { if (!c.hitOnce) { c.hitOnce = true; G.game.crime('armored'); } };
R.burst = (c) => {
  for (let k = 0; k < 5; k++) G.game.dropCash(c.x + Math.cos(k * 1.3) * 3, c.z + Math.sin(k * 1.3) * 3, 1000, true);   // 5 bags x $1,000 = $5,000
  c.ai = null; c.npc = false; c.wreckT = 40; G.audio.sfx('boom'); G.shake = 0.8;
  G.game.setHeat(Math.max(G.game.heat, 2)); G.game.charge('truck');
  G.game.big('Truck cracked open', 'Grab the cash bags!');
};
})();
