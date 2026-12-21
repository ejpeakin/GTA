// Great Thief Adventure — BayBuzz, the city's social feed. People post about what you get up to: chases, crashes,
// robberies, the plane, your new ride. Likes pile up over the next minute; a post that passes 10K goes viral.
// Viral while you're wanted: more units join the hunt (one more star, at most one a minute). Viral while you're
// clean: you're famous (+25 XP). New posts pop up on the right; B (or BayBuzz in the pause menu) opens the feed.
'use strict';
(() => {
const F = G.feed = { posts: [] };
const g = () => G.game, $ = id => document.getElementById(id);
const PEOPLE = [['Kai Mendes', 'surfer_kai'], ['Lucia Ortega', 'lu.ortega'], ['Dre Watkins', 'dre_w'], ['Priya Nair', 'priyaonthebay'], ['Tommy Vo', 'tommyvo'],
  ['Rosa Delgado', 'rosadrives'], ['Ben Hale', 'benhale_'], ['Mia Chen', 'miacheneats'], ['Jamal Price', 'jprice'], ['Sofia Reyes', 'sofi.reyes'],
  ['Grandpa Lou', 'lou_on_the_porch'], ['Bay Scanner', 'baypolicescanner'], ['Nina Park', 'ninaparks'], ['Marco Bellini', 'marcob']];
const COLORS = ['#3ab7e8,#2bb673', '#ff6b3d,#ffb547', '#9b5de5,#f15bb5', '#00bbf9,#00f5d4', '#ef476f,#ffd166', '#3a86ff,#8338ec'];
// what people post: {a} is the area, {p} a place. w: how likely it is to blow up (0-1)
const SAY = {
  chase: { w: 0.55, t: ['Cops EVERYWHERE in {a} right now 🚨🚨', 'Car chase just flew past my window in {a} 😳 what is going ON', 'Sirens all over {a}. Stay inside y\'all', 'Watching this police chase from my balcony in {a} lmaooo they are NOT stopping'] },
  ped: { w: 0.3, t: ['Some maniac just ran a guy over in {a}. Hope he\'s ok 😡', 'Just saw a hit and run in {a}. Unreal.', 'Somebody got knocked flat in {a} and the driver just KEPT GOING'] },
  steal: { w: 0.15, t: ['Bro just took someone\'s car in broad daylight in {a} 💀', 'My neighbor\'s car alarm going off AGAIN in {a}... oh wait it\'s actually gone', 'Watched a guy hop in a stranger\'s car in {a} like it was his'] },
  shots: { w: 0.4, t: ['GUNSHOTS in {a}!! everyone stay safe', 'Was that fireworks or... in {a}?? 😨', 'Heard like 5 shots in {a} just now'] },
  boom: { w: 0.6, t: ['Something just EXPLODED in {a} 🔥🔥', 'Huge fireball over {a}, you can see the smoke from the beach', 'Car just went up in flames in {a} omg'] },
  copcar: { w: 0.7, t: ['did someone just steal a COP CAR in {a} 💀💀', 'Police cruiser driving the wrong way down {a} and it is NOT a cop driving it'] },
  cop: { w: 0.45, t: ['Someone is fighting the cops in {a}. Wild.', 'Officer down in {a}?? this city is losing it'] },
  plane: { w: 0.95, t: ['SOMEBODY IS FLYING THE C-17 FROM THE AIRPORT?!?! 😭✈️', 'Uh. Why is a military cargo plane doing laps over the city', 'Airport on lockdown, someone just took off in the big cargo plane 💀'] },
  bank: { w: 0.8, t: ['Robbery at {p}!! cops all over it', 'They really just walked out of {p} with the vault 😳💸', 'Bank job in {a}. Whoever did it, respect the hustle tbh'] },
  store: { w: 0.15, t: ['Quick Stop on {a} got held up again lmao', 'Clerk at the corner store says a guy just cleaned out the register'] },
  truck: { w: 0.75, t: ['Armored truck cracked open in {a}, cash all over the road 💸💸', 'Somebody hit the armored truck in {a}. Movie stuff.'] },
  heli: { w: 0.9, t: ['They shot down the police chopper??? in {a}?!', 'Police helicopter just went down over {a}, smoke everywhere'] },
  dui: { w: 0.2, t: ['Watched a drunk driver get pulled over in {a}. Good. 🙄', 'Some guy weaving all over {a} got lit up by the cops'] },
  wasted: { w: 0.25, t: ['Somebody got wrecked in {a}, ambulance on the way 🚑', 'Paramedics scraping someone off the road in {a}... rough'] },
  busted: { w: 0.35, t: ['Cops just arrested someone in {a}. Finally 👮', 'They got him! Cuffed on the hood in {a} 🚔'] },
  speed: { w: 0.35, t: ['Somebody just blew past me doing like 100 in {a} 🏎️💨', 'Car went by so fast in {a} my coffee spilled'] },
  passout: { w: 0.4, t: ['Some guy passed out outside the Velvet Lounge 😂 rough night', 'Velvet Lounge closing time hits different 😂 dude was asleep on the sidewalk'] },
  storm: { w: 0.5, t: ['This storm is no joke. Stay off the beach Palmera ⛈️', 'Lightning just hit something near {a} 😳⚡', 'Power flickering in {a}, wind is insane rn'] },
  hero: { w: 0.45, t: ['Some random just took down a purse snatcher in {a} 🙌 got the lady her bag back', 'Real life hero in {a} today. Chased the thief down and everything'] },
  assist: { w: 0.5, t: ['Somebody just rammed a getaway car to help the cops in {a} 😂 vigilante vibes', 'Police chase in {a} ended with some guy T-boning the suspect lol'] },
  newride: { w: 0.2, t: ['New whip spotted in {a} 👀', 'Who just rolled out of Sunset Motors in that?? 🔥'] },
  home: { w: 0.1, t: ['Someone just moved in on my street in {a}. Welcome, I guess 👀', 'New neighbor in {a}. Hope they\'re quiet.'] },
};
const pick = a => a[Math.floor(Math.random() * a.length)];
const where = () => { const p = G.player, x = p.car ? p.car.x : p.x, z = p.car ? p.car.z : p.z; return G.world.zoneName(x, z) || 'the city'; };
const ago = s => s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + 'm' : Math.floor(s / 3600) + 'h';
const k = n => n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1) + 'K' : String(Math.round(n));
const last = {}; let gapUntil = -1e9;
// a post about kind: once per kind every 45 s, at least 8 s apart
F.post = (kind, place) => {
  const S = SAY[kind]; if (!S || !g().started) return null;
  if ((last[kind] || -1e9) > G.time - 45 || G.time < gapUntil) return null;
  last[kind] = G.time; gapUntil = G.time + 8;
  const [name, handle] = pick(PEOPLE), viral = Math.random() < S.w * 0.6;
  const post = { kind, name, handle, col: pick(COLORS), text: pick(S.t).replace('{a}', where()).replace('{p}', place || 'the bank'),
    at: G.time, likes: 0, target: viral ? 10500 + Math.random() * 60000 : 40 + Math.random() * (S.w * 6000), shares: 0, viral: false };
  F.posts.unshift(post); if (F.posts.length > 40) F.posts.pop();
  show(post); return post;
};
// ---------- the pop-up card ----------
let shownT = 0, cur = null;
const card = $('buzz');
const fill = (el, p) => {
  el.querySelector('.av').textContent = p.name[0]; el.querySelector('.av').style.background = `linear-gradient(135deg,${p.col})`;
  el.querySelector('b').textContent = p.name; el.querySelector('small').textContent = '@' + p.handle + ' · ' + ago(G.time - p.at);
  el.querySelector('p').textContent = p.text; el.querySelector('.lk').textContent = '♥ ' + k(p.likes); el.querySelector('.rp').textContent = '↻ ' + k(p.shares);
  el.classList.toggle('hot', p.viral);
};
const show = (p) => { cur = p; shownT = 7; fill(card, p); card.classList.add('on'); G.audio.tone && G.audio.on && G.audio.tone(1320, 0.05, 'sine', 0.04); };
// ---------- the feed (B) ----------
const list = $('buzzlist');
let opened = false, byKey = false;
F.open = (key) => {
  opened = true; byKey = !!key; $('buzzfeed').style.display = 'grid';
  if (key && !g().paused) { g().paused = true; try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {} } else byKey = false;
  render();
};
F.isOpen = () => opened;
F.close = () => { opened = false; $('buzzfeed').style.display = 'none'; if (byKey) { g().paused = false; g().resume(); } };
const render = () => {
  list.innerHTML = '';
  if (!F.posts.length) { const e = document.createElement('div'); e.className = 'none'; e.textContent = 'Nothing trending yet. Give them something to talk about.'; list.appendChild(e); return; }
  for (const p of F.posts) { const e = card.cloneNode(true); e.removeAttribute('id'); e.className = 'bz'; fill(e, p); list.appendChild(e); }
};
$('buzzX').onclick = () => F.close();
$('buzzbtn').onclick = () => F.open(false);
// ---------- hooks: crimes on the rap sheet, big moments on screen, speed, chases, wasted and busted ----------
const charge = g().charge;
g().charge = (kind) => { charge(kind); F.post(kind); };
const BIG = [[/^Stolen: C-17/, 'plane'], [/^Bank job/, 'bank'], [/^Easy money/, 'store'], [/^Truck cracked/, 'truck'], [/^Chopper down/, 'heli'], [/^You passed out/, 'passout'], [/^New ride/, 'newride'], [/^(Home sweet home|Room 7 is yours)/, 'home']];
new MutationObserver(() => { const t = $('big').textContent; for (const [re, kind] of BIG) if (re.test(t)) { F.post(kind, G.crime.lastPlace && G.crime.lastPlace.name); break; } }).observe($('big'), { childList: true, characterData: true, subtree: true });
let heatWas = 0, overWas = 0, fastT = 0, prevT = 0, viralT = -1e9;
const tick = () => {
  requestAnimationFrame(tick);
  const dt = G.clamp(G.time - prevT, 0, 0.2); prevT = G.time;   // game time
  const G2 = g(); if (!G2.started) return;
  if (opened && $('buzzfeed').style.display !== 'grid') opened = false;
  if (G2.paused) { if (opened) render(); return; }
  if (G2.heat >= 3 && heatWas < 3) F.post('chase'); heatWas = G2.heat;
  if (G2.over > 0 && overWas <= 0) F.post($('wasted').classList.contains('blue') ? 'busted' : 'wasted'); overWas = G2.over;
  const c = G.player.car; fastT = c && G.veh.speed(c) > 40 && !c.d.boat ? fastT + dt : 0; if (fastT > 1.5) { fastT = -60; F.post('speed'); }
  // likes and reposts climb toward where each post is headed
  for (const p of F.posts) {
    if (p.likes < p.target) { p.likes += Math.max(1, (p.target - p.likes) * dt * 0.12); p.shares = p.likes * 0.21; }
    if (!p.viral && p.likes >= 10000) {
      p.viral = true;
      if (G2.heat > 0 && G2.heat < 5 && G.time - viralT > 60) { viralT = G.time; G2.setHeat(G2.heat + 1); G2.toast('A clip of you is going viral on BayBuzz: more units are joining the hunt'); }
      else if (!G2.heat) { G2.addXp(25, 'went viral'); G2.toast('You\'re going viral on BayBuzz (+25 XP)'); }
    }
  }
  if (shownT > 0) { shownT -= dt; if (cur) fill(card, cur); if (shownT <= 0) card.classList.remove('on'); }
};
requestAnimationFrame(tick);
})();
