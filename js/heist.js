// Great Thief Adventure — heists: plan the big score on Dex's board at the garage, then pull it off.
// Planning: case the bank (stand across the street a few seconds), buy a thermal drill, pick a crew member
// (a better one takes a bigger cut) and, if you like, have a clean getaway car parked nearby.
// Then drill the main vault at Palmera National, get away and stash the loot; the crew gets its cut at the stash.
'use strict';
(() => {
const H = G.heist = { plan: { scout: 0, drill: 0, crew: null, car: 0 }, stage: '', nextDay: 0, done: 0 };
const W = G.world, V = G.veh, R = G.crime, g = () => G.game, $ = id => document.getElementById(id);
const BANK = () => W.places.find(p => p.name === 'Palmera National Bank');
const CREW = {
  nico: { name: 'Nico', cut: 0.2, desc: 'Hacker. Loops the cameras: the alarm stays quiet until the vault opens, then 3 stars' },
  rusty: { name: 'Rusty', cut: 0.08, desc: 'Muscle. Cheap, but the alarm trips the moment you start drilling: 4 stars' },
};
const UNLOCK = 3;   // jobs done before Dex brings it up
const gar = W.specials.garage;
const board = { type: 'heist', name: "Dex's planning board", label: 'plan a heist', x: gar.x + 6, z: gar.z + 4, r: 2.2 };
W.places.push(board);
// where to case the bank from: across the street out front, and where Dex leaves the getaway car
const bank = BANK(), SCOUT = { x: bank.x, z: bank.z + 22 }, CAR = { x: bank.x + 30, z: bank.z + 22 };
const ready = () => H.plan.scout && H.plan.drill && H.plan.crew;
const busy = () => H.stage === 'go' || H.stage === 'escape';
// ---------- the board (a shop-style menu) ----------
G.shops.custom.heist = (pl, out) => {
  const G2 = g(), P = H.plan, close = () => G.shops.close();
  if ((G2.jobsDone || 0) < UNLOCK) { out.push({ name: 'Nothing here yet', desc: `Dex: "Do a few more jobs for me first (${G2.jobsDone || 0}/${UNLOCK}). Then we talk about the big one."`, price: '', off: true }); return; }
  if (H.nextDay > G.tod.day) { out.push({ name: 'Lying low', desc: `Dex: "Let the heat die down. New plan on Day ${H.nextDay}."`, price: '', off: true }); return; }
  if (busy()) { out.push({ name: 'The job is on', desc: H.stage === 'go' ? 'Get to Palmera National and drill the main vault' : 'Lose the cops and stash the loot', price: '', off: true }); return; }
  out.push({ name: 'The Palmera Job', desc: 'The main vault at Palmera National Bank: $40,000 to $60,000. Plan it step by step.', price: '', off: true });
  out.push({ name: (P.scout ? '✓ ' : '') + 'Case the bank', desc: P.scout ? 'Done: you know where the cameras and the guards are' : 'Stand across the street from Palmera National for a few seconds. Marked on your GPS', price: P.scout ? 'Done' : 'Go', off: !!P.scout || H.stage === 'scout', act: () => { H.stage = 'scout'; H.scoutT = 0; close(); g().toast('Case Palmera National Bank. Follow the GPS'); } });
  out.push({ name: (P.drill ? '✓ ' : '') + 'Thermal drill', desc: P.drill ? 'In the trunk at the garage' : 'Cuts through the main vault door in 14 seconds. Without one, forget it', price: P.drill ? 'Owned' : 2000, off: !!P.drill, act: () => { g().addMoney(-2000); P.drill = 1; g().toast('Thermal drill ready'); } });
  for (const id in CREW) { const c = CREW[id]; out.push({ name: (P.crew === id ? '✓ ' : '') + `Crew: ${c.name} (${Math.round(c.cut * 100)}% cut)`, desc: c.desc, price: P.crew === id ? 'Hired' : 'Hire', off: P.crew === id, act: () => { P.crew = id; g().toast(`${c.name} is in. Takes ${Math.round(c.cut * 100)}% of the haul`); } }); }
  out.push({ name: (P.car ? '✓ ' : '') + 'Getaway car (optional)', desc: P.car ? 'A Viento GT with clean plates, parked near the bank on the day' : 'A fast car with clean plates near the bank: get in and you shed a star', price: P.car ? 'Booked' : 1500, off: !!P.car, act: () => { g().addMoney(-1500); P.car = 1; g().toast('Getaway car booked'); } });
  out.push({ name: 'Start the heist', desc: ready() ? 'Head to Palmera National Bank and drill the main vault' : 'Case the bank, get the drill and hire a crew first', price: 'GO', danger: true, off: !ready(), act: () => { close(); go(); } });
};
const go = () => {
  H.stage = 'go'; g().big('The Palmera Job', 'Get to Palmera National Bank and drill the main vault'); g().save();
  if (H.plan.car && !H.car) {
    const c = H.car = V.spawn('sports', CAR.x, CAR.z, Math.PI / 2, {}); c.keep = true; c.getaway = true;
  }
};
// the vault menu at the bank while the job is on
H.vaultRow = (pl) => {
  if (H.stage !== 'go' || pl !== bank || !H.plan.drill) return null;
  const crew = CREW[H.plan.crew];
  return { name: 'Drill the main vault', desc: `The big score. ${crew.name}: ${crew.cut === 0.2 ? 'cameras looped, no alarm until it opens' : 'the alarm trips right away'}. Stay inside for 14 seconds`, price: 'Heist', danger: true,
    act: () => { G.shops.close(); R.startHeist(pl, { dur: 14, amt: Math.round((40000 + Math.random() * 20000) / 100) * 100, alarm: crew.cut === 0.2 ? 0 : 4, heat: crew.cut === 0.2 ? 3 : 4 }); } };
};
R.onCrack = () => { H.stage = 'escape'; R.cut = CREW[H.plan.crew].cut; R.cutWho = CREW[H.plan.crew].name; if (H.car) g().toast('Your getaway car is marked on the GPS'); };
R.onStash = (mine) => {
  if (H.stage !== 'escape') return;
  H.done++; H.stage = ''; H.nextDay = G.tod.day + 3; H.plan = { scout: 0, drill: 0, crew: null, car: 0 }; dropCar();
  g().addXp(150, 'heist'); setTimeout(() => g().big('Heist complete', `You walked away with ${G.fmt(mine)}. Dex: "Lay low. New plan in 3 days."`), 3200);
};
R.onLose = () => { if (H.stage === 'escape') { H.stage = ''; H.plan.scout = 0; H.plan.car = 0; dropCar(); g().toast('The heist fell apart. Dex: "Case it again, we\'ll try another day."'); } };
const dropCar = () => { if (H.car) { H.car.keep = false; H.car.getaway = false; H.car = null; } };
// GPS: where the current step is
G.gps.extra = () => {
  if (H.stage === 'scout') return { x: SCOUT.x, z: SCOUT.z, name: 'Case the bank' };
  if (H.stage === 'go' && !R.job) return { x: bank.x, z: bank.z, name: 'Palmera National Bank' };
  if (H.stage === 'escape' && H.car && !G.player.car && V.list.includes(H.car)) return { x: H.car.x, z: H.car.z, name: 'Getaway car' };
  return null;
};
// ---------- the scouting marker and the update ----------
const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.12, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffb000, transparent: true, opacity: 0.85 }));
ring.rotation.x = Math.PI / 2; ring.position.set(SCOUT.x, 0.15, SCOUT.z); ring.visible = false; G.scene.add(ring);
const bar = (k, label) => { $('prog').style.display = k == null ? 'none' : 'block'; if (k != null) { $('progb').style.width = Math.min(100, k * 100) + '%'; $('progl').textContent = label; } };
let prevT = 0, scouting = false;
const tick = () => {
  requestAnimationFrame(tick);
  const dt = G.clamp(G.time - prevT, 0, 0.2); prevT = G.time; const G2 = g();
  if (!G2.started || G2.paused) return;
  ring.visible = H.stage === 'scout'; if (ring.visible) ring.position.y = 0.15 + Math.sin(G.time * 3) * 0.05;
  if (H.stage === 'scout') {
    const p = G.player, here = !p.car && G.d2(p.x, p.z, SCOUT.x, SCOUT.z) < 9;
    if (here && G2.heat === 0) {
      scouting = true; H.scoutT += dt; bar(H.scoutT / 6, 'Casing the bank…');
      if (H.scoutT >= 6) { H.stage = ''; H.plan.scout = 1; bar(null); scouting = false; G2.big('Bank cased', 'Two guards, three cameras, one vault. Back to the board at Dex\'s Garage'); G2.save(); }
    } else if (scouting) { scouting = false; H.scoutT = 0; bar(null); if (here) G2.toast('Not with the cops around'); }
  }
  // the getaway car: clean plates shed a star, once
  if (H.car && G.player.car === H.car && H.car.getaway && G2.heat > 0) { H.car.getaway = false; G2.setHeat(Math.max(1, G2.heat - 1)); G2.toast('Clean plates: the cops lose track of you for a moment'); }
};
requestAnimationFrame(tick);
// save the plan
G.saveHooks.push({ save: () => ({ heist: { plan: H.plan, nextDay: H.nextDay, done: H.done, stage: H.stage === 'scout' ? '' : H.stage === 'go' ? 'go' : '' } }),
  load: d => { if (d.heist) { H.plan = { ...H.plan, ...d.heist.plan }; H.nextDay = d.heist.nextDay || 0; H.done = d.heist.done || 0; H.stage = d.heist.stage || ''; if (H.stage === 'go') go(); } } });
})();
