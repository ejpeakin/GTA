// Great Thief Adventure — the story: seven chapters about Victor Crane, the man buying up Palmera Bay
// Each chapter starts at a gold marker, opens with a conversation, then runs through steps
// (go somewhere, steal a car, chase one down, rob a place, lose the cops...) and pays out at the end.
'use strict';
(() => {
const W = G.world, V = G.veh, A = G.act, game = G.game, $ = id => document.getElementById(id);
const ST = G.story = { talking: false };
const COL = { Dex: '#3fbfa8', Rosa: '#ff5d8f', Vinnie: '#b48ed0', Marisol: '#3ab7e8', Crane: '#e0b43a', Hollis: '#6f9cff', You: '#f2efe9' };

// ---------- places ----------
const place = (type, name) => W.places.find(p => p.type === type && (!name || p.name === name));
const garage = () => W.specials.garage;
const arcade = () => place('arcade') || garage();
const taco = () => place('food', 'Taco Loco') || place('food') || garage();
const villa = () => place('home', 'Hilltop Villa') || garage();
const bank = () => place('bank', 'Palmera National Bank') || place('bank');
// the nearest bit of street in front of a place, for handing over a car
const curb = (f) => () => { const q = f(), C = W.CELL, rx = Math.round(q.x / C) * C, rz = Math.round(q.z / C) * C;
  return Math.abs(q.x - rx) < Math.abs(q.z - rz) ? { x: rx + Math.sign(q.x - rx) * 3.5, z: q.z } : { x: q.x, z: rz + Math.sign(q.z - rz) * 3.5 }; };
const beach = () => ({ x: W.SIZE / 2, z: W.bounds.z1 - 6 });
const hq = () => { const s = W.specials.police; return { x: s.x, z: s.z }; };
const pos = () => { const p = G.player; return p.car ? { x: p.car.x, z: p.car.z, car: p.car } : { x: p.x, z: p.z, car: null }; };
const nearestStore = () => { const p = pos(); let b = null, bd = 1e18; for (const s of W.places) if (s.type === 'store') { const d = G.d2(s.x, s.z, p.x, p.z); if (d < bd) { bd = d; b = s; } } return b; };

// ---------- the chapters ----------
const CH = [
  { title: 'New in Town', who: 'Dex', where: "Dex's Garage", at: garage, pay: 800, xp: 60, steps: [
    { t: 'talk', lines: [
      ['Dex', "So you're the new driver everybody's talking about. Good. I need one."],
      ['Dex', 'Palmera Bay used to be ours. Then Victor Crane showed up and started buying every block with dirty money.'],
      ['Dex', "He's got a black Bandera SS he loves more than his mother. Parks it on the street like he owns the street. He kind of does."],
      ['You', 'And you want it.'],
      ['Dex', 'I want it in my garage. Go get it.'] ] },
    { t: 'steal', type: 'muscle', color: '#141416', near: [150, 260], name: "Crane's <b>Bandera SS</b>" },
    { t: 'goto', at: garage, r: 5, need: 'target', noHeat: true, text: "Bring the Bandera to <b>Dex's Garage</b>", drop: true },
    { t: 'talk', lines: [
      ['Dex', "Beautiful. Crane's going to lose his mind."],
      ['Dex', 'Stick around. Rosa, over at the Pixel Palace, has a score to settle with him too.'] ] } ] },

  { title: "Rosa's Ride", who: 'Rosa', where: 'the Pixel Palace', at: arcade, pay: 1000, xp: 70, steps: [
    { t: 'talk', lines: [
      ['Rosa', "You're Dex's new driver? I heard about the Bandera. Ha!"],
      ['Rosa', "Crane's crew took my Sol Roadster as \"rent\". One of his thugs is joyriding it around town right now."],
      ['Rosa', "Run him off the road and bring it back. Try not to scratch it. Too much."] ] },
    { t: 'car' },
    { t: 'chase', type: 'roadster', color: '#ff8c1a', near: [90, 170], cruise: 23, bail: 60, time: 150, name: "Rosa's <b>Sol Roadster</b>", text: "Ram the thug in Rosa's <b>Sol Roadster</b> until he bails" },
    { t: 'enter', text: "Get in Rosa's <b>Sol Roadster</b>" },
    { t: 'goto', at: curb(arcade), r: 5, need: 'target', noHeat: true, text: 'Bring the roadster to <b>Rosa</b> at the Pixel Palace', drop: true },
    { t: 'talk', lines: [
      ['Rosa', "My baby! Okay. You're officially crew."],
      ['Rosa', 'Go see Vinnie at Taco Loco. He hates Crane even more than I do, and he has a plan.'] ] } ] },

  { title: "Crane's Cash", who: 'Vinnie', where: 'Taco Loco', at: taco, pay: 600, xp: 80, steps: [
    { t: 'talk', lines: [
      ['Vinnie', 'Sit down, have a taco. On the house.'],
      ['Vinnie', 'Crane washes his money through the Quick Stop stores. Those registers are stuffed with it.'],
      ['Vinnie', 'Empty one, lose the cops, bring the cash here. Keep it. I just want him hurting.'] ] },
    { t: 'rob', place: nearestStore, text: 'Rob the <b>Quick Stop</b> (hold <kbd>E</kbd> inside)' },
    { t: 'lose', text: 'Lose the cops' },
    { t: 'goto', at: taco, r: 4, noHeat: true, text: 'Bring the cash to <b>Vinnie</b> at Taco Loco', loot: true },
    { t: 'talk', lines: [
      ['Vinnie', "Ha! That's going to sting."],
      ['Vinnie', 'Listen. Marisol down at the beach saw Crane\'s boat drop something off the reef. Go talk to her.'] ] } ] },

  { title: 'Off the Reef', who: 'Marisol', where: 'the beach', at: beach, lvl: 2, pay: 1500, xp: 90, steps: [
    { t: 'talk', lines: [
      ['Marisol', "Crane's boat stopped out past the surf last night and threw a case overboard."],
      ['Marisol', 'Whatever it is, he wanted it gone. That makes me want it.'],
      ['Marisol', 'Sharks hunt out there. Swim fast and don\'t stop.'] ] },
    { t: 'fetch', text: 'Swim out to the <b>case</b>' },
    { t: 'goto', at: garage, r: 5, noHeat: true, text: "Get the case to <b>Dex's Garage</b>" },
    { t: 'talk', lines: [
      ['Dex', "A waterproof case... it's a ledger. Payoffs. Names. Dates."],
      ['Dex', 'Half these payments go to one cop: Sergeant Hollis.'],
      ['Dex', "Crane will come looking for this. Don't be surprised when he calls."] ] } ] },

  { title: 'The Offer', who: 'Crane', where: 'Hilltop Villa', at: villa, lvl: 3, pay: 2000, xp: 100, steps: [
    { t: 'talk', lines: [
      ['Crane', 'Ah. The driver. Come in, admire the view.'],
      ['Crane', 'You took my car, my cash and something of mine from the sea. I admire that.'],
      ['Crane', "So let's be partners. Crack the vault at Palmera National for me, and we forget all of it."],
      ['You', 'And if I say no?'],
      ['Crane', 'Then Sergeant Hollis finds out where your friends sleep.'] ] },
    { t: 'rob', place: bank, text: 'Crack the vault at <b>Palmera National Bank</b> (hold <kbd>E</kbd> inside)' },
    { t: 'do', fn: () => { game.setHeat(4); game.big('Set up!', 'Hollis was waiting for you. Crane sold you out'); } },
    { t: 'lose', text: 'Hollis set you up. <b>Lose the cops</b>' },
    { t: 'goto', at: garage, r: 5, noHeat: true, text: "Get back to <b>Dex's Garage</b>" },
    { t: 'talk', lines: [
      ['Dex', 'He set you up. Classic Crane.'],
      ['Dex', "But now we know Hollis does his dirty work. Prove it, and Crane loses his favourite badge."] ] } ] },

  { title: 'Dirty Badge', who: 'Dex', where: "Dex's Garage", at: garage, lvl: 3, pay: 2500, xp: 120, steps: [
    { t: 'talk', lines: [
      ['Dex', "Hollis is driving his beat right now. Tail him. Not too close, not too far."],
      ['Dex', "He's picking up his payoff from Crane's people. Get a photo of it, then get out of there."] ] },
    { t: 'car' },
    { t: 'tail', time: 45, text: 'Tail <b>Hollis</b>' },
    { t: 'snap', text: 'Hollis pulled over. Sneak up <b>on foot</b> and get the photo' },
    { t: 'lose', heat: 2, text: 'Hollis saw the flash. <b>Lose the cops</b>' },
    { t: 'goto', at: hq, r: 4, need: 'foot', noHeat: true, text: 'Walk the photos into <b>Police HQ</b>' },
    { t: 'talk', lines: [
      ['You', 'Give these to the captain. Hollis, taking cash from Crane\'s crew.'],
      ['Dex', "(phone) It worked. Hollis is suspended, and Crane's running scared."],
      ['Dex', "(phone) Come to the garage when you're ready. We finish this."] ] } ] },

  { title: 'Last Sunset', who: 'Dex', where: "Dex's Garage", at: garage, lvl: 4, pay: 10000, xp: 200, steps: [
    { t: 'talk', lines: [
      ['Dex', "This is it. Crane's racing for his private jet at the airport in his Ghost RS."],
      ['Rosa', "A Ghost RS? That thing flies. You'll need something with teeth."],
      ['Dex', 'Take whatever you want. Just stop him.'] ] },
    { t: 'car' },
    { t: 'chase', type: 'super', color: '#f2f2f2', near: [80, 150], cruise: 26, bail: 55, time: 130, runner: true, name: "Crane's <b>Ghost RS</b>", text: "Stop <b>Crane</b> before he reaches his jet. Ram the Ghost RS" },
    { t: 'catch', time: 60, text: 'Crane is running. <b>Catch him</b>' },
    { t: 'talk', lines: [
      ['Crane', 'Wait, wait! I can pay you. Name a number!'],
      ['You', "Tell it to Sergeant Hollis. You two can share a cell."],
      ['Dex', "(phone) Cops are on their way to pick him up. Palmera Bay is ours again."],
      ['Rosa', "(phone) Drinks at the Pixel Palace. You're buying. Kidding. Crane is."] ] } ] },
];
ST.chapters = CH;

// ---------- the dialogue box ----------
const talk = { lines: null, i: 0 };
const showLine = () => {
  const [who, say] = talk.lines[talk.i], el = $('talk');
  el.querySelector('.who').textContent = who; el.querySelector('.who').style.color = COL[who] || '#fff';
  el.querySelector('.say').textContent = say; el.style.borderLeftColor = COL[who] || '#fff';
};
const openTalk = (lines) => { $('big').style.opacity = 0; game.msgT = 0; $('area').style.opacity = 0; talk.lines = lines; talk.i = 0; ST.talking = true; $('talk').classList.add('on'); showLine(); if (G.audio.on) G.audio.tone(880, 0.06, 'sine', 0.08); };
ST.next = () => {
  if (!ST.talking) return;
  if (++talk.i >= talk.lines.length) { ST.talking = false; $('talk').classList.remove('on'); return; }
  showLine(); if (G.audio.on) G.audio.tone(880, 0.05, 'sine', 0.06);
};
$('talk').onclick = () => ST.next();

// ---------- the chapter being played ----------
let S = null;          // { k, ch, i, s (step state), target, runner, objs }
let contact = null, contactK = -1, lockNote = -1, armed = false;   // armed: you've stepped away from the marker since the last chapter (or since you spawned)
const mark = (x, z, color, r) => { if (S.m) game.rmMarker(S.m); S.m = game.mkMarker(x, z, color, r); if (game.job) { game.job.dest = S.m; game.job.name = CH[S.k].title; } return S.m; };
const unmark = () => { if (S.m) game.rmMarker(S.m); S.m = null; if (game.job) game.job.dest = null; };
const follow = (o) => { if (!S.m) return; S.m.x = o.x; S.m.z = o.z; S.m.g.position.set(o.x, 0.2, o.z); };
const lanePoint = (minD, maxD) => {
  const p = pos();
  for (let t = 0; t < 300; t++) {
    const i = Math.floor(Math.random() * W.N), j = Math.floor(Math.random() * W.N), dir = G.pick([[1, 0], [0, 1], [-1, 0], [0, -1]]);
    if (i + dir[0] < 0 || j + dir[1] < 0 || i + dir[0] >= W.N || j + dir[1] >= W.N) continue;
    const x = i * W.CELL + dir[0] * 20 - dir[1] * 1.9, z = j * W.CELL + dir[1] * 20 + dir[0] * 1.9, d = Math.hypot(x - p.x, z - p.z);
    if (d < minD || d > maxD || V.list.some(c => G.d2(c.x, c.z, x, z) < 64)) continue;
    return { i, j, dir, x, z, h: Math.atan2(dir[0], dir[1]) };
  }
  return null;
};
const storyCar = (type, color, lp, drive) => {
  const c = V.spawn(type, lp.x, lp.z, lp.h, drive ? { npc: true } : {});
  if (color && c.m.bodyM) c.m.bodyM.color.set(color);
  c.keep = true; c.story = true;
  if (drive) { c.ai = A.newTrafficAI(lp.i, lp.j, lp.dir); c.ai.cruise = drive; c.vx = lp.dir[0] * 8; c.vz = lp.dir[1] * 8; }
  else c.parked = true;
  S.objs.push(c); return c;
};
const fail = (msg) => game.endJob(false, msg, 'Mission failed');
const xz = (o) => ({ x: o.x, z: o.z });

const STEPS = {
  talk: {
    start: (s) => { unmark(); openTalk(s.lines); },
    update: () => { game.objective(`<b>${CH[S.k].title}</b>`); return !ST.talking; },
  },
  do: { start: (s) => s.fn(), update: () => true },
  car: { start: unmark, update: (s, p) => { game.objective('Get a <b>car</b>'); return !!p.car; } },
  goto: {
    start: (s) => { const a = s.at(); s.pt = xz(a); mark(a.x, a.z, s.need === 'foot' ? 0x5ab0ff : 0x3ccf6e, s.r || 4); },
    update: (s, p) => {
      const t = S.target, in_t = s.need !== 'target' || p.car === t;
      if (s.need === 'target' && (!t || t.dead || !V.list.includes(t))) { fail('The car is wrecked.'); return false; }
      if (!in_t) { game.objective('Get back in ' + t.storyName); return false; }
      if (s.need === 'foot' && p.car) { game.objective(s.text + ' · get out of the car'); }
      else if (s.noHeat && game.heat > 0) game.objective('Lose the cops first');
      else game.objective(s.text);
      const r = (s.r || 4) + 1.5;
      if (G.d2(p.x, p.z, s.pt.x, s.pt.z) > r * r || (s.noHeat && game.heat > 0) || (s.need === 'foot' && p.car)) return false;
      if (s.drop && p.car === t) { game.exitCar(t, true); }
      if (s.loot && G.crime.loot > 0) { game.addMoney(G.crime.loot); game.toast('Vinnie lets you keep ' + G.fmt(G.crime.loot)); G.crime.loot = 0; }
      return true;
    },
  },
  steal: {
    start: (s) => { const lp = lanePoint(...s.near) || lanePoint(40, 400); const c = S.target = storyCar(s.type, s.color, lp, 0); c.storyName = s.name; mark(c.x, c.z, 0xff3b3b, 3.4); },
    update: (s, p) => {
      const c = S.target; if (c.dead || !V.list.includes(c)) { fail('The car is wrecked.'); return false; }
      game.objective('Steal ' + s.name); follow(c); return p.car === c;
    },
  },
  chase: {
    start: (s, j) => {
      const lp = lanePoint(...s.near) || lanePoint(40, 400); const c = S.target = storyCar(s.type, s.color, lp, s.cruise); c.storyName = s.name;
      mark(c.x, c.z, 0xff3b3b, 3.4); j.t = s.time;
    },
    update: (s, p, j) => {
      const c = S.target, gone = c.dead || !V.list.includes(c);
      if (!gone && G.d2(c.x, c.z, p.x, p.z) > 330 * 330) { fail('He got away.'); return false; }
      if (!gone) { follow(c); if (c.ai) c.ai.panic = 0; }
      game.objective(`${s.text} · ${gone ? 0 : Math.round(c.health)}%`);
      if (!gone && c.health > s.bail) return false;
      // he bails out and runs for it
      const at = gone ? xz(S.target) : xz(c);
      if (!gone) { c.ai = null; c.npc = false; c.parked = true; c.vx *= 0.3; c.vz *= 0.3; }
      const ped = A.spawnPed(at.x + Math.cos(c.h) * 2.2, at.z - Math.sin(c.h) * 2.2); ped.keep = true; ped.flee = 8; ped.fx = p.x; ped.fz = p.z; S.objs.push(ped);
      if (s.runner) S.runner = ped;
      j.t = 0; G.audio.sfx('crash', 1); game.toast(s.runner ? 'Crane bailed out!' : 'The thug bailed out!');
      return true;
    },
  },
  enter: {
    start: () => { const c = S.target; mark(c.x, c.z, 0x3ccf6e, 3.4); },
    update: (s, p) => {
      const c = S.target; if (c.dead || !V.list.includes(c)) { fail('The car is wrecked.'); return false; }
      game.objective(s.text); follow(c); return p.car === c;
    },
  },
  rob: {
    start: (s) => { const pl = s.pl = s.place(); pl.nextDay = 0; s.loot0 = G.crime.loot; mark(pl.x, pl.z, 0xffb703, 3); },
    update: (s) => { game.objective(s.text); return G.crime.loot > s.loot0; },
  },
  lose: {
    start: (s) => { unmark(); if (s.heat) game.setHeat(Math.max(game.heat, s.heat)); },
    update: (s) => { game.objective(s.text); return game.heat === 0; },
  },
  fetch: {
    start: (s) => {
      const b = beach(); s.at = { x: G.clamp(b.x + (Math.random() - 0.5) * 80, 20, 830), z: W.bounds.z1 + 60 + Math.random() * 12 };   // just past where the sharks start
      const m = mark(s.at.x, s.at.z, 0xffcc00, 3); m.g.position.y = W.SEA_Y;
      s.mesh = game.crateMesh(); s.mesh.position.set(s.at.x, W.SEA_Y, s.at.z); G.scene.add(s.mesh); S.objs.push(s.mesh);
    },
    update: (s, p) => {
      s.mesh.position.y = W.SEA_Y + 0.05 + Math.sin(G.time * 1.6) * 0.15; s.mesh.rotation.z = Math.sin(G.time * 1.1) * 0.12;
      game.objective(`${s.text} · ${Math.round(Math.hypot(s.at.x - p.x, s.at.z - p.z))} m`);
      if (p.car || G.d2(p.x, p.z, s.at.x, s.at.z) > 4.5 * 4.5) return false;
      G.scene.remove(s.mesh); game.toast('Got the case! Mind the sharks on the way back'); G.audio.sfx('cash'); return true;
    },
  },
  tail: {
    start: (s) => {
      const lp = lanePoint(45, 90) || lanePoint(30, 300); const c = S.target = storyCar('police', null, lp, 10); c.storyName = '<b>Hollis</b>';
      s.left = s.time; s.close = 0; mark(c.x, c.z, 0x6f9cff, 3.4);
    },
    update: (s, p, j, dt) => {
      const c = S.target; if (c.dead || !V.list.includes(c)) { fail('You wrecked Hollis. That blew it.'); return false; }
      follow(c);
      const d = Math.hypot(c.x - p.x, c.z - p.z);
      if (d > 140) { fail('You lost Hollis.'); return false; }
      if (c.health < 90) { fail('You hit Hollis. He made you.'); return false; }
      s.close = d < 16 ? s.close + dt : Math.max(0, s.close - dt);
      if (s.close > 3) { fail('Too close. Hollis made you.'); return false; }
      if (d < 100) s.left -= dt;
      game.objective(`${s.text} · ${Math.ceil(s.left)}s · ${d < 16 ? '<b style="color:#ff6b6b">too close!</b>' : d > 100 ? '<b style="color:#ffcc00">too far!</b>' : 'good distance'}`);
      if (s.left > 0) return false;
      c.ai.cruise = 0.01; return true;
    },
  },
  snap: {
    start: () => {
      const c = S.target; c.ai.cruise = 0.01;
      const fx = Math.sin(c.h), fz = Math.cos(c.h);
      const g = A.spawnPed(c.x + fz * 2.6 + fx * 1.5, c.z - fx * 2.6 + fz * 1.5); g.keep = true; g.speed = 0; S.objs.push(g);
      mark(c.x, c.z, 0x5ab0ff, 7);
    },
    update: (s, p) => {
      const c = S.target; if (c.dead || !V.list.includes(c)) { fail('That blew it.'); return false; }
      if (V.speed(c) < 1 && c.ai) { c.ai = null; c.parked = true; }
      follow(c);
      game.objective(s.text + (p.car ? ' · get out of the car' : ''));
      if (p.car || G.d2(p.x, p.z, c.x, c.z) > 8 * 8) return false;
      const fl = $('flash'); fl.style.transition = 'none'; fl.style.opacity = 0.9; requestAnimationFrame(() => { fl.style.transition = 'opacity .6s'; fl.style.opacity = 0; });
      if (G.audio.on) { G.audio.tone(2400, 0.04, 'square', 0.08); G.audio.tone(1200, 0.08, 'square', 0.06, 0, 0.05); }
      game.toast('Snap! Got Hollis taking the cash');
      return true;
    },
  },
  catch: {
    start: (s, j) => { const r = S.runner; mark(r.x, r.z, 0xff3b3b, 1.6); j.t = s.time; },
    update: (s, p, j) => {
      const r = S.runner; if (!A.peds.includes(r)) { fail('Crane got away.'); return false; }
      follow(r);
      if (r.down <= 0) { r.flee = 2; r.fx = p.x; r.fz = p.z; }
      const d = Math.hypot(r.x - p.x, r.z - p.z);
      if (d > 160) { fail('Crane got away.'); return false; }
      game.objective(`${s.text} · ${Math.round(d)} m`);
      if (d > (r.down > 0 ? 4 : 1.8)) return false;
      r.flee = 0; r.speed = 0; j.t = 0; return true;
    },
  },
};

// ---------- starting, running and ending a chapter ----------
const begin = (k) => {
  const ch = CH[k];
  if (contact) { game.rmMarker(contact); contact = null; contactK = -1; }
  S = { k, ch, i: -1, s: null, objs: [], m: null, target: null, runner: null, delay: 2.2 };
  game.job = { def: { title: ch.title, kind: 'story', story: true, pay: ch.pay }, k: -10 - k, stage: 0, t: 0, name: ch.title };
  game.hidePhone(30);
  game.big(`Chapter ${k + 1}: ${ch.title}`, `with ${ch.who}`); G.audio.sfx('job');
  S.i = 0; S.s = Object.assign({}, ch.steps[0]);   // the first step (a conversation) starts after the title
};
const nextStep = () => {
  S.i++;
  if (S.i >= S.ch.steps.length) { game.endJob(true); return; }
  S.s = Object.assign({}, S.ch.steps[S.i]);
  STEPS[S.s.t].start(S.s, game.job);
};
ST.update = (j, dt) => {
  if (!S) return;
  if (S.delay > 0) { S.delay -= dt; game.objective(`<b>${S.ch.title}</b>`); if (S.delay <= 0) STEPS[S.s.t].start(S.s, j); return; }
  const p = pos();
  if (STEPS[S.s.t].update(S.s, p, j, dt) && game.job === j) nextStep();
};
// called by endJob for story chapters (ok, or failed / wasted / busted)
ST.end = (ok, msg, title) => {
  if (!S) return;
  const pc = G.player.car;
  for (const o of S.objs) {
    if (A.peds.includes(o)) A.removePed(o);
    else if (o.isObject3D) G.scene.remove(o);
    else if (V.list.includes(o)) { if (o === pc) { o.story = false; o.keep = false; } else V.remove(o); }
  }
  if (S.m) game.rmMarker(S.m);
  ST.talking = false; $('talk').classList.remove('on');
  const k = S.k, ch = S.ch; S = null; armed = false;
  if (ok) {
    game.story = k + 1; game.addMoney(ch.pay); game.addXp(ch.xp, 'story');
    if (k === CH.length - 1) { game.big('The End', `Palmera Bay is free · +${G.fmt(ch.pay)}`); setTimeout(() => game.toast('Thanks for playing! The city is yours.'), 3200); }
    else { const nx = CH[k + 1]; game.big('Chapter complete', `${ch.title} · +${G.fmt(ch.pay)}${nx.lvl && game.level() < nx.lvl ? ` · next chapter at level ${nx.lvl}` : ''}`); }
    G.audio.sfx('job');
  } else { game.big('Mission failed', `${msg && msg !== 'The job fell through.' ? msg + ' ' : ''}Go back to the gold marker to try again.`); G.audio.sfx('fail'); }
};
// the gold marker for the next chapter, when nothing else is going on
ST.tick = () => {
  const k = game.story || 0, ch = CH[k];
  const free = ch && !game.job && !game.race && game.over <= 0 && game.phoneOn() && !(ch.lvl && game.level() < ch.lvl);
  if (!free) {
    if (contact && !game.job) { game.rmMarker(contact); contact = null; contactK = -1; }
    if (ch && ch.lvl && game.level() < ch.lvl && game.phoneOn() && lockNote !== k && !game.job) { lockNote = k; game.toast(`Next story chapter unlocks at level ${ch.lvl}`); }
    return '';
  }
  const a = ch.at();
  if (contactK !== k) {
    if (contact) game.rmMarker(contact);
    contact = game.mkMarker(a.x, a.z, 0xffb703, 3); contactK = k;
    if (k === 0) game.toast("Story: Dex wants a word. Find the gold marker at Dex's Garage");
    else game.toast(`Story: meet ${ch.who} at ${ch.where} (gold marker)`);
  }
  const p = pos(), d2 = G.d2(p.x, p.z, a.x, a.z);
  if (!armed) { if (d2 > 14 * 14) armed = true; return ''; }
  if (d2 > 5 * 5) return '';
  if (game.heat > 0) return 'Lose the cops before the story continues';
  if (G.crime.job || G.shops.open) return '';
  begin(k); return '';
};
ST.contact = () => contact && { dest: contact, name: `Story: ${CH[game.story || 0].who}` };

ST.debug = () => S;   // for testing
})();
