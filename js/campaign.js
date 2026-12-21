// Great Thief Adventure — the story: seven chapters about Victor Crane, the man buying up Palmera Bay
// Each chapter starts at a gold marker, opens with a conversation, then runs through steps
// (go somewhere, steal a car, chase one down, rob a place, lose the cops...) and pays out at the end.
'use strict';
(() => {
const W = G.world, V = G.veh, A = G.act, game = G.game, $ = id => document.getElementById(id);
const ST = G.story = { talking: false };
const COL = { Officer: '#8fb4ff', Dex: '#3fbfa8', Rosa: '#ff5d8f', Vinnie: '#b48ed0', Marisol: '#3ab7e8', Crane: '#e0b43a', Hollis: '#6f9cff', You: '#f2efe9' };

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
    { t: 'cine' } ] },
];
ST.chapters = CH;

// ---------- the secret mission: unlocked at 15,000 XP. An explosion far out at sea, a post that goes viral, a text from Dex ----------
const SECRET_XP = 15000, I = G.isle;
const shore = () => ({ x: W.SIZE / 2, z: W.bounds.z1 - 4 });          // where the purple marker waits, on the sand
const mooring = () => ({ x: W.SIZE / 2, z: W.bounds.z1 + 12 });       // Dex's boat, tied up where the water gets deep
const SECRET = { title: 'Smoke Over the Water', who: 'Dex', where: 'the beach', at: shore, pay: 20000, xp: 400, secret: true, wreck: 'The boat is wrecked.', steps: [
  { t: 'do', fn: () => { const m = mooring(), b = S.target = storyCar('boat', null, { x: m.x, z: m.z, h: 0 }, 0); b.storyName = "Dex's <b>boat</b>"; } },
  { t: 'talk', lines: [
    ['Dex', "(phone) You at the beach? Good. See the smoke out there? That's no barbecue."],
    ['Dex', "(phone) Nobody lives on that island. Nobody's supposed to go near it. And somebody just blew something up on it."],
    ['You', "And you want me to go poke around."],
    ['Dex', "(phone) I want to know who's making noise in our bay. My boat's tied up past the waves, keys in it. Bring her back in one piece."] ] },
  { t: 'enter', text: "Wade out and climb into <b>Dex's boat</b>" },
  { t: 'sail', at: I.landing, r: 10, need: 'target', raider: true, sea: true, text: 'Head for the <b>smoke</b> on the island' },
  { t: 'goto', at: I.site, y: I.siteY, r: 2.2, need: 'foot', text: 'Search the <b>smoking wreckage</b>' },
  { t: 'note' },
  { t: 'talk', lines: [
    ['You', "(phone) Dex. There was a note in the wreckage. Somebody wanted me to find it."],
    ['Dex', "(phone) Read it to me."],
    ['You', "(phone) It says Crane was never the top of the ladder. He took orders from somebody in Palmera Bay. Somebody with a clean name."],
    ['Dex', "(phone) ...And that boat that tore out of there when you showed up. I've seen it before, down at the wharf. At night."],
    ['Dex', "(phone) Bring my boat back. And not a word of this to anybody. Not even Rosa."] ] },
  { t: 'sail', at: mooring, r: 8, need: 'target', drop: true, sea: true, text: "Take Dex's boat back to the <b>beach</b>" },
  { t: 'talk', lines: [
    ['Dex', "(phone) Leave her there, I'll send somebody for her. And keep that note somewhere safe."],
    ['Dex', "(phone) Whoever wrote it knows who you are. That makes two of us who are worried."],
    ['You', "Three. Somebody blew up an island to say hello."] ] } ] };
// a full-screen card the game pauses for (#scard): the post that went viral, and the note. Space / Enter / E or the button closes it
const card = (html, onDone) => {
  const el = $('scard');   // in index.html, styled there
  el.innerHTML = html; el.classList.add('on');
  game.paused = true; game.modal = true; try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {}
  const done = () => {
    if (!el.classList.contains('on')) return;
    el.classList.remove('on'); removeEventListener('keydown', key);
    game.paused = false; game.modal = false; game.resume && game.resume(); game.snapCam();
    if (onDone) onDone();
  };
  const key = e => { if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); done(); } };
  setTimeout(() => addEventListener('keydown', key), 350);   // the key you were holding doesn't close it straight away
  el.querySelector('button').onclick = done;
  if (G.audio.on) { G.audio.tone(1320, 0.06, 'sine', 0.07); G.audio.tone(1760, 0.08, 'sine', 0.06, 0, 0.09); }
};
const POST = () => `<div class="phone"><div class="app">BayBuzz <span>Trending in Palmera Bay</span></div>
  <div class="post"><div class="head"><div class="av">K</div><div><b>Kai Mendes</b><small>@surfer_kai · just now</small></div></div>
  <p>Did anyone else just hear that?? HUGE explosion way out past the beach, like way past where the sharks are. The whole sky went orange. Smoke's still going up from that little island. <i>#PalmeraBay</i> <i>#whatwasthat</i></p>
  <canvas width="480" height="250"></canvas>
  <div class="stats"><span>&#9829; 12.4K</span><span>&#8635; 3,812 reposts</span><span>1,097 replies</span></div></div>
  <div class="sms"><div class="from">Dex · text message</div><div class="bub">You seeing this? That blast was way out past the reef. Nobody blows stuff up out there by accident. My boat's tied up at the beach, keys in it. Go take a look. Quietly.</div></div>
  <button>Head to the beach (purple marker) <kbd>Space</kbd></button></div>`;
// the photo in the post: dusk over the water, a tiny island, a fireball and its smoke
const drawPost = () => {
  const cv = $('scard').querySelector('canvas'); if (!cv) return; const g = cv.getContext('2d'), w = cv.width, h = cv.height, hz = h * 0.62;
  let gr = g.createLinearGradient(0, 0, 0, hz); gr.addColorStop(0, '#2d2a5a'); gr.addColorStop(0.6, '#c8577a'); gr.addColorStop(1, '#ffae6b'); g.fillStyle = gr; g.fillRect(0, 0, w, hz);
  gr = g.createLinearGradient(0, hz, 0, h); gr.addColorStop(0, '#3f6f8a'); gr.addColorStop(1, '#173445'); g.fillStyle = gr; g.fillRect(0, hz, w, h - hz);
  const ix = w * 0.62;
  g.fillStyle = '#1f2a22'; g.beginPath(); g.ellipse(ix, hz + 1, 34, 7, 0, Math.PI, 0); g.fill();
  g.strokeStyle = '#1f2a22'; g.lineWidth = 2; for (const [dx, t] of [[-14, 14], [6, 18], [16, 12]]) { g.beginPath(); g.moveTo(ix + dx, hz - 4); g.quadraticCurveTo(ix + dx + 2, hz - t / 2, ix + dx + 4, hz - t); g.stroke(); }
  for (let k = 0; k < 9; k++) { const y = hz - 20 - k * 17, r = 10 + k * 4.5; g.fillStyle = `rgba(${60 - k * 3},${55 - k * 3},${55 - k * 3},${0.85 - k * 0.07})`; g.beginPath(); g.arc(ix - 4 + k * k * 0.9, y, r, 0, Math.PI * 2); g.fill(); }
  gr = g.createRadialGradient(ix - 4, hz - 10, 2, ix - 4, hz - 10, 46); gr.addColorStop(0, 'rgba(255,250,210,1)'); gr.addColorStop(0.3, 'rgba(255,170,60,.9)'); gr.addColorStop(1, 'rgba(255,90,30,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(ix - 4, hz - 10, 46, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255,170,90,.35)'; g.fillRect(ix - 40, hz + 3, 72, 3); g.fillRect(ix - 24, hz + 9, 40, 2);
  g.fillStyle = 'rgba(255,255,255,.7)'; g.font = '700 13px Barlow, sans-serif'; g.fillText('0:14', 12, h - 12);   // a video, of course
};
const NOTE = `<div class="paper"><h3>To whoever comes looking</h3>
  <p>If you're reading this, you came. Good. I hoped it would be you.</p>
  <p>That blast was meant for me. I was off this rock before it went up. Let them think I'm at the bottom of the bay.</p>
  <p>Victor Crane was never the top of the ladder. He took his orders from someone in Palmera Bay: a clean name, a big smile, and friends in every office downtown. I can't write the name here.</p>
  <p>They know who you are now. Watch the badges, watch the money, and don't trust anyone who's too happy to help.</p>
  <p class="sig">When it's time, I'll find you.<br>— an old friend</p>
  <button>Pocket the note <kbd>Space</kbd></button></div>`;
ST.SECRET_XP = SECRET_XP; ST.secret = SECRET;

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
const mark = (x, z, color, r) => { if (S.m) game.rmMarker(S.m); S.m = game.mkMarker(x, z, color, r); if (game.job) { game.job.dest = S.m; game.job.name = S.ch.title; } return S.m; };
const unmark = () => { if (S.m) game.rmMarker(S.m); S.m = null; if (game.job) game.job.dest = null; };
const follow = (o) => { if (!S.m) return; S.m.x = o.x; S.m.z = o.z; S.m.g.position.set(o.x, 0.2, o.z); };
const lanePoint = (minD, maxD) => {
  const p = pos();
  for (let t = 0; t < 300; t++) {
    const i = Math.floor(Math.random() * W.N), j = Math.floor(Math.random() * W.N), dir = G.pick([[1, 0], [0, 1], [-1, 0], [0, -1]]);
    if (i + dir[0] < 0 || j + dir[1] < 0 || i + dir[0] >= W.N || j + dir[1] >= W.N) continue;
    const x = i * W.CELL + dir[0] * 20 - dir[1] * W.LANE, z = j * W.CELL + dir[1] * 20 + dir[0] * W.LANE, d = Math.hypot(x - p.x, z - p.z);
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
    update: () => { game.objective(`<b>${S.ch.title}</b>`); return !ST.talking; },
  },
  do: { start: (s) => s.fn(), update: () => true },
  car: { start: unmark, update: (s, p) => { game.objective('Get a <b>car</b>'); return !!p.car; } },
  goto: {
    start: (s) => { const a = s.at(); s.pt = xz(a); mark(a.x, a.z, s.need === 'foot' ? 0x5ab0ff : 0x3ccf6e, s.r || 4); if (s.y) S.m.g.position.y = s.y(); else if (s.sea) S.m.g.position.y = W.SEA_Y; },
    update: (s, p) => {
      const t = S.target, in_t = s.need !== 'target' || p.car === t;
      if (s.need === 'target' && (!t || t.dead || !V.list.includes(t))) { fail(S.ch.wreck || 'The car is wrecked.'); return false; }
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
      const c = S.target; if (c.dead || !V.list.includes(c)) { fail(S.ch.wreck || 'The car is wrecked.'); return false; }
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
      const ped = A.spawnPed(at.x + Math.cos(c.h) * 2.2, at.z - Math.sin(c.h) * 2.2, s.runner ? { look: A.CRANE } : {}); ped.keep = true; ped.flee = 8; ped.fx = p.x; ped.fz = p.z; S.objs.push(ped);
      if (s.runner) S.runner = ped;
      j.t = 0; G.audio.sfx('crash', 1); game.toast(s.runner ? 'Crane bailed out!' : 'The thug bailed out!');
      return true;
    },
  },
  enter: {
    start: () => { const c = S.target; mark(c.x, c.z, 0x3ccf6e, 3.4); },
    update: (s, p) => {
      const c = S.target; if (c.dead || !V.list.includes(c)) { fail(S.ch.wreck || 'The car is wrecked.'); return false; }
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
  // goto, by boat. On the way out, the dark boat moored off the island guns it and is gone
  sail: {
    start: (s, j) => { STEPS.goto.start(s, j); if (s.raider) { const m = I.stageRaider(); if (m) S.objs.push({ raider: true }); } },
    update: (s, p, j, dt) => {
      if (s.raider && !s.seen && I.raider && G.d2(p.x, p.z, I.x, I.z) < 170 * 170) {
        s.seen = true; I.raiderGo(); G.audio.sfx('horn');
        game.big('Someone is leaving in a hurry', 'A dark boat tears away from the island'); setTimeout(() => game.toast('Dex (phone): "You see that? Somebody doesn\'t want to be seen. Let them go, check the island."'), 2600);
      }
      return STEPS.goto.update(s, p, j, dt);
    },
  },
  // the note in the wreckage: read it, take it
  note: {
    start: (s) => { unmark(); s.done = false; card(NOTE, () => { s.done = true; I.showNote(false); G.audio.sfx('cash'); game.toast('You pocket the note'); }); },
    update: (s) => { game.objective('Read the <b>note</b>'); return s.done; },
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

// ---------- the finale: a movie cut. Letterbox, camera shots, subtitles, then THE END ----------
const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
const CUT = 29.5;   // seconds, start to fade-out
const LINES = [
  [0.5, 'Crane', 'Wait, wait! I can pay you. Name a number!'],
  [3.3, 'You', 'Tell it to Sergeant Hollis. You two can share a cell.'],
  [6.6, 'Dex', '(phone) Squad car\'s pulling up now. Don\'t let him run.'],
  [11.4, 'Officer', 'Victor Crane, you\'re under arrest. Watch your head.'],
  [16.6, 'Dex', '(phone) Crane\'s in cuffs. Palmera Bay is ours again.'],
  [20.4, 'Rosa', '(phone) Drinks at the Pixel Palace. You\'re buying. Kidding. Crane is.'],
];
const cineOff = () => {
  ST.cine = false; ST.cineCam = null; ST.cineAt = null; document.body.classList.remove('cine');
  const el = $('cine'); if (el) { el.className = ''; el.querySelector('.fade').style.opacity = 0; }
};
ST.skip = () => { if (S && S.s && S.s.t === 'cine') S.s.time = CUT; };
STEPS.cine = {
  start: (s) => {
    unmark();
    const p = G.player, r = S.runner;
    if (p.car) game.exitCar(p.car, true);
    game.setHeat(0);
    // stage it: Crane caught, facing you two metres away
    r.held = true; r.walk = 0; r.flee = 0; r.down = 0; r.vx = r.vz = 0;
    let ax = p.x - r.x, az = p.z - r.z; const d = Math.hypot(ax, az) || 1; ax /= d; az /= d;
    p.x = r.x + ax * 2.2; p.z = r.z + az * 2.2; p.vx = p.vz = 0; p.h = Math.atan2(-ax, -az); r.h = Math.atan2(ax, az);
    s.ax = ax; s.az = az;
    // the squad car comes in from the side, down the clearest straight line it can find
    let ux = az, uz = -ax, far = 40;
    for (let k = 0; k < 16; k++) {
      const a = k / 16 * Math.PI * 2, vx = Math.sin(a), vz = Math.cos(a);
      if (Math.abs(vx * ax + vz * az) > 0.6) continue;
      if (W.clearLine(r.x + vx * 40, r.z + vz * 40, r.x + vx * 6, r.z + vz * 6)) { ux = vx; uz = vz; break; }
      if (k === 15) far = 9;
    }
    s.u = [ux, uz]; s.from = { x: r.x + ux * far, z: r.z + uz * far }; s.to = { x: r.x + ux * 6.5, z: r.z + uz * 6.5 };
    const c = V.spawn('police', s.from.x, s.from.z, Math.atan2(-ux, -uz), {}); c.story = true; c.keep = true; c.siren = true; S.objs.push(c); s.car = c;
    // traffic near the scene clears out, and anything still coming stops short (see the AI loop in game.js)
    ST.cineAt = { x: r.x, z: r.z };
    for (const q of V.list.slice()) if (q.ai && !q.ai.cop && !q.story && q.driver !== 'player' && !q.mine && G.d2(q.x, q.z, r.x, r.z) < 45 * 45) V.remove(q);
    s.time = 0; s.li = -1; s.cop = null; s.gone = false; s.sunset = false;
    ST.cine = true; document.body.classList.add('cine'); $('cine').className = 'on';
    $('cine').querySelector('.sub').innerHTML = '';
    ST.cineCam = (cam) => shot(s, cam);
  },
  update: (s, p, j, dt) => {
    const r = S.runner, c = s.car, t = (s.time += dt), [ux, uz] = s.u;
    // subtitles
    let li = -1; for (let k = 0; k < LINES.length; k++) if (t >= LINES[k][0]) li = k;
    if (t > 24) li = -1;
    if (li !== s.li) { s.li = li; const sub = $('cine').querySelector('.sub');
      if (li < 0) sub.innerHTML = ''; else { const [, who, say] = LINES[li]; sub.innerHTML = `<b style="color:${COL[who] || '#fff'}">${who}</b> ${say}`; if (G.audio.on) G.audio.tone(880, 0.04, 'sine', 0.05); } }
    // the squad car pulls up and stops
    const k = ease((t - 6) / 3.5); c.x = G.lerp(s.from.x, s.to.x, k); c.z = G.lerp(s.from.z, s.to.z, k); c.vx = c.vz = 0; c.h = Math.atan2(-ux, -uz);
    // the officer gets out, walks over, and takes Crane to the car
    const door = { x: c.x + uz * 1.6, z: c.z - ux * 1.6 };
    if (t > 10.6 && !s.cop) { G.audio.sfx('door'); s.cop = A.spawnPed(door.x, door.z, { cop: true }); s.cop.cop = false; s.cop.held = true; S.objs.push(s.cop); }
    const walk = (q, a, b, t0, t1) => { const e = ease((t - t0) / (t1 - t0)); q.x = G.lerp(a.x, b.x, e); q.z = G.lerp(a.z, b.z, e); q.walk = e > 0 && e < 1 ? 1.4 : 0; if (q.walk) q.h = Math.atan2(b.x - a.x, b.z - a.z); };
    if (s.cop && !s.gone) {
      const by = { x: r.x + ux * 1.1, z: r.z + uz * 1.1 };
      if (t < 13) { walk(s.cop, door, by, 10.8, 12.6); if (!s.cop.walk) s.cop.h = Math.atan2(r.x - s.cop.x, r.z - s.cop.z); s.crane0 = { x: r.x, z: r.z }; }
      else if (t < 15.2) { walk(r, s.crane0, door, 13, 15); walk(s.cop, by, { x: door.x + ux * 1.2, z: door.z + uz * 1.2 }, 13, 15); }
      else { s.gone = true; G.audio.sfx('door'); setTimeout(() => G.audio.sfx('door'), 350); A.removePed(r); A.removePed(s.cop); }
    }
    // the cut to the wide shot happens at golden hour: the last sunset
    if (t > 16 && !s.sunset) { s.sunset = true; if (G.tod.hour > 6 && G.tod.hour < 18.3) { G.tod.hour = 18.45; G.tod.apply(true); } }
    p.h = s.gone ? p.h : Math.atan2(r.x - p.x, r.z - p.z);
    // THE END, then fade to black and hand the game back
    $('cine').classList.toggle('end', t > 24.3);
    $('cine').querySelector('.fade').style.opacity = G.clamp((t - 28) / 1.2, 0, 1);
    if (t < CUT + 0.4) return false;
    if (!s.gone) { A.removePed(r); if (s.cop) A.removePed(s.cop); }
    cineOff(); game.snapCam(); return true;
  },
};
// the camera, shot by shot
const shot = (s, cam) => {
  const t = s.time, p = G.player, r = S.runner, [ux, uz] = s.u, ax = s.ax, az = s.az, look = new THREE.Vector3();
  cam.fov = 48; cam.updateProjectionMatrix();
  if (t < 6) {           // 1: low close-up on Crane, pushing in
    const k = ease(t / 6), side = 0.55, dist = G.lerp(3.2, 2.3, k);
    cam.position.set(r.x + (ax * Math.cos(side) - az * Math.sin(side)) * dist, 1.05, r.z + (az * Math.cos(side) + ax * Math.sin(side)) * dist);
    look.set(r.x, 1.45, r.z);
  } else if (t < 10.8) { // 2: over your shoulder, the squad car arriving behind Crane
    cam.position.set(p.x + ax * 2.6 - az * 0.9, 2.1, p.z + az * 2.6 + ax * 0.9);
    look.set(G.lerp(r.x, s.car.x, 0.35), 1.1, G.lerp(r.z, s.car.z, 0.35));
  } else if (t < 16) {   // 3: wide side angle on the arrest
    const mx = (r.x + s.car.x) / 2, mz = (r.z + s.car.z) / 2, k = ease((t - 10.8) / 5.2);
    cam.position.set(mx - uz * G.lerp(11, 9, k) + ux * 2, G.lerp(2.2, 3, k), mz + ux * G.lerp(11, 9, k) + uz * 2);
    look.set(mx, 1.1, mz);
  } else {               // 4: crane up over the city at sunset
    // back up the open street the squad car came down, rising above the rooftops, with a slow turn
    const k = ease((t - 16) / 13), a = Math.atan2(ux, uz) + 0.35 * Math.sin(k * 2), dist = G.lerp(5, 38, k);
    cam.position.set(p.x + Math.sin(a) * dist, 2.4 + 105 * Math.pow(k, 1.4), p.z + Math.cos(a) * dist);
    look.set(p.x - Math.sin(a) * 20 * k, G.lerp(1.2, 0, k), p.z - Math.cos(a) * 20 * k);
  }
  cam.lookAt(look);
};

// ---------- starting, running and ending a chapter ----------
const begin = (k) => {
  const ch = k === 'secret' ? SECRET : CH[k];
  if (contact) { game.rmMarker(contact); contact = null; contactK = -1; }
  if (secretM) { game.rmMarker(secretM); secretM = null; }
  S = { k, ch, i: -1, s: null, objs: [], m: null, target: null, runner: null, delay: 2.2 };
  if (ch.secret) I.showNote(true);   // a fresh try: the note is back where you found it
  game.job = { def: { title: ch.title, kind: 'story', story: true, pay: ch.pay }, k: ch.secret ? -99 : -10 - k, stage: 0, t: 0, name: ch.title };
  game.hidePhone(30);
  game.big(ch.secret ? `Secret mission: ${ch.title}` : `Chapter ${k + 1}: ${ch.title}`, `with ${ch.who}`); G.audio.sfx('job');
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
    if (o.raider) I.clearRaider();
    else if (A.peds.includes(o)) A.removePed(o);
    else if (o.isObject3D) G.scene.remove(o);
    else if (V.list.includes(o)) { if (o === pc) { o.story = false; o.keep = false; } else V.remove(o); }
  }
  if (S.m) game.rmMarker(S.m);
  ST.talking = false; $('talk').classList.remove('on'); cineOff();
  const k = S.k, ch = S.ch; S = null; armed = false;
  if (ok && ch.secret) {
    game.secret = 2; game.addMoney(ch.pay); game.addXp(ch.xp, 'secret mission');
    game.big('Secret mission complete', `${ch.title} · +${G.fmt(ch.pay)} · to be continued...`); G.audio.sfx('job'); game.save();
  } else if (!ok && ch.secret) { game.big('Mission failed', `${msg && msg !== 'The job fell through.' ? msg + ' ' : ''}Go back to the purple marker on the beach to try again.`); G.audio.sfx('fail'); }
  else if (ok) {
    game.story = k + 1; game.addMoney(ch.pay); game.addXp(ch.xp, 'story');
    if (k === CH.length - 1) { game.big('Palmera Bay is free', `Story complete · +${G.fmt(ch.pay)}`); setTimeout(() => game.toast('Thanks for playing! The city is yours.'), 3200); }
    else { const nx = CH[k + 1]; game.big('Chapter complete', `${ch.title} · +${G.fmt(ch.pay)}${nx.lvl && game.level() < nx.lvl ? ` · next chapter at level ${nx.lvl}` : ''}`); }
    G.audio.sfx('job');
  } else { game.big('Mission failed', `${msg && msg !== 'The job fell through.' ? msg + ' ' : ''}Go back to the gold marker to try again.`); G.audio.sfx('fail'); }
};
// the secret mission: at 15,000 XP the post goes up and Dex texts; then a purple marker on the beach
let secretM = null, secretArmed = false, postDue = 0;
const secretTick = () => {
  if (!game.secret && game.xp >= SECRET_XP && game.over <= 0) {
    game.secret = 1; game.save(); I.need(); postDue = G.time + 2.5;
    game.big('Secret mission unlocked', '15,000 XP · something just happened out at sea'); G.audio.sfx('job');
  }
  if (game.secret >= 1 && !I.ready) I.need();
  if (postDue && G.time > postDue && !game.modal && !game.paused && !ST.talking && !ST.cine && game.over <= 0) { postDue = 0; card(POST(), null); drawPost(); }
  const free = game.secret === 1 && I.ready && !postDue && !game.job && !game.race && game.over <= 0 && game.phoneOn();
  if (!free) { if (secretM && !game.job) { game.rmMarker(secretM); secretM = null; } return ''; }
  const a = shore();
  if (!secretM) { secretM = game.mkMarker(a.x, a.z, 0x9b5de5, 3); secretArmed = false; }
  const p = pos(), d2 = G.d2(p.x, p.z, a.x, a.z);
  if (!secretArmed) { if (d2 > 14 * 14) secretArmed = true; return ''; }
  if (d2 > 5 * 5) return '';
  if (game.heat > 0) return 'Lose the cops before you head out to sea';
  if (G.crime.job || G.shops.open) return '';
  begin('secret'); return '';
};
// the gold marker for the next chapter, when nothing else is going on
ST.tick = () => {
  const sh = secretTick(); if (sh || S) return sh;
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
ST.contact = () => (contact && { dest: contact, name: `Story: ${CH[game.story || 0].who}` }) || (secretM && { dest: secretM, name: 'Secret: the smoke at sea' });

ST.debug = () => S;   // for testing
})();
