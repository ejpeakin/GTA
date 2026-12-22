// Great Thief Adventure — BayBuzz, the city's social feed. People post about what you get up to: chases, crashes,
// robberies, the plane, your new ride. Likes pile up over the next minute; a post that passes 10K goes viral.
// Viral while you're wanted: more units join the hunt (one more star, at most one a minute). Viral while you're
// clean: you're famous (+25 XP). New posts pop up on the right; B (or BayBuzz in the pause menu) opens the feed.
// The rest of the city posts too: food, traffic, the beach, the weather, the local team, lost pets, shop deals,
// gossip about Crane Holdings, and the street trouble you had nothing to do with. Those never bring heat.
// You can post too: type something or tap a suggestion that fits the moment. Likes and replies come in, followers
// grow, 1K likes is worth XP. But post while you're wanted and the cops read it too: they know where you are.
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
// ---------- everyday chatter: what Palmera Bay talks about when it isn't talking about you ----------
// {a}: somewhere in the city, {food}: a place to eat, {n}: a number. An entry [text, account] posts from that account
const ACCOUNTS = { news: ['Palmera Bay News', 'pbnews'], wx: ['Bay Weather', 'bayweather'], team: ['Palmera Pelicans', 'pelicansfc'], taco: ['Taco Loco', 'tacoloco_pb'],
  motors: ['Sunset Motors', 'sunsetmotors'], lounge: ['The Velvet Lounge', 'velvetlounge'], arcade: ['Pixel Palace', 'pixelpalace'], threads: ['Threads', 'threads_pb'],
  traffic: ['PB Traffic', 'pbtraffic'], hospital: ['Mercy General', 'mercygeneral'], motel: ['Sea Breeze Motel', 'seabreezemotel'] };
const CHAT = {
  any: [
    'Lost dog in {a}!! Brown, fluffy, answers to Biscuit 🐶 please share', 'Found a cat sleeping on my car hood in {a}. He lives here now I guess',
    'Why does every pigeon in {a} have main character energy', 'Rent in {a} is a crime and nobody\'s getting arrested for it 🙃',
    'Pothole on {a} ate my front tire. Third one this month', 'Someone in {a} is learning the trumpet. Every. Single. Day. 🎺',
    'Hot take: {food} is overrated. Fight me', 'Hot take: {food} is the best thing in Palmera Bay and it\'s not close',
    'Grandma just discovered voice messages. Send help 😂', 'My landlord says Crane Holdings made him an offer he "couldn\'t refuse". Should I be worried?',
    'Another "Crane Holdings" sign went up in {a}. That\'s like the fifth block this year 🤔', 'Is it just me or are there way more cops on patrol lately',
    'Saw a guy walking a parrot on a leash in {a}. Living his best life 🦜', 'Pelicans game tonight?? who\'s going 🏟️', 'Street musician in {a} playing absolute bangers right now 🎸',
    'Free couch on the curb in {a}. First come first served. Slightly haunted 🛋️👻', 'Just parallel parked on the first try in {a}. Peak performance 💪',
    'Palmera drivers when the light turns green: 🐌. When it turns yellow: 🏎️💨', 'Missed my bus in {a}. Watched it leave. Lovely.',
    ['Crane Holdings announces luxury towers for {a}. Residents say they weren\'t asked.', 'news'], ['City council meeting tonight on the {a} rezoning plan. Doors open at 7.', 'news'],
    ['Palmera Bay police chief says crime is "under control". Residents on BayBuzz disagree.', 'news'], ['Mercy General reminds everyone: wear a seatbelt. We are tired. 🙏', 'hospital'],
    ['Pelicans win 3-1!! What a night at the stadium 🦩⚽', 'team'], ['Tough loss tonight. We go again Saturday. Up the Pels! 🦩', 'team'],
    ['Summer deal: zero down on the Ghost RS this week only 🏎️', 'motors'], ['Fresh drop just landed: Violet Racer jackets are back in stock 💜', 'threads'],
    ['New high score on Power Punch: 987. Can anyone beat it? 🥊', 'arcade'], ['Tournament night Friday! $500 prize, bring your quarters 🕹️', 'arcade'],
    ['Rooms available tonight. Ocean views, mostly 🌊', 'motel'], ['Fender bender on the {a} junction, expect delays 🚗', 'traffic'],
  ],
  morning: ['Coffee first. Personality later ☕', 'Dawn patrol in {a}. Waves are glassy this morning 🏄', 'Traffic into Downtown already backed up and it\'s not even 8 😩',
    'Joggers in {a} at 6am are a different species', 'Breakfast burrito from {food} hits different in the morning 🌯', ['Morning commute: slow going on the main roads into Downtown.', 'traffic'],
    ['Good morning Palmera! Sunny and warm today ☀️', 'wx']],
  day: ['Lunch at {food}, 10/10 no notes 🌮', 'Beach is PACKED today 🏖️', 'Sunburnt in 20 minutes flat. Classic Palmera', 'Office AC broke. We are melting in {a} 🥵',
    'Food cart line in {a} is wrapping around the block 🌭', ['Lunch special: two tacos and a horchata for $6 🌮', 'taco'], ['Clear skies and a light breeze this afternoon.', 'wx']],
  evening: ['That sunset from the pier tonight 🌅😍', 'Golden hour in {a} hits different', 'Who\'s going out tonight? 🍸', 'Rush hour in {a} is a war zone 🚗🚗🚗',
    ['Happy hour 5 to 7: half-price margaritas 🍹', 'lounge'], ['Evening rush building on the main roads. Patience, people.', 'traffic']],
  night: ['Can\'t sleep. Anyone else up? 🌙', 'Stars are actually visible from the beach tonight ✨', 'Neighbors in {a} having a party and I wasn\'t invited 😤',
    'Late night {food} run. No regrets 🌮', '3am thoughts: do fish get thirsty', ['Live music tonight from 9. No cover 🎷', 'lounge'], ['Open 24/7. Insomniacs welcome 🕹️', 'arcade']],
  rain: ['It\'s raining and I left my windows down. Great. 🌧️', 'Rain in Palmera?? In THIS economy??', 'Drivers in {a} forget how to drive the second it rains 🙄',
    'Perfect weather for staying in bed 🌧️', ['Rain moving through the city. Roads will be slick, take it easy.', 'wx']],
};
const chatPlaces = () => {
  const W = G.world, food = W.places.filter(q => q.type === 'food' || q.type === 'vendor').map(q => q.name);
  return { food: food.length ? food : ['Taco Loco'], area: () => { const s = W.CELL * (W.N - 1); for (let i = 0; i < 6; i++) { const z = W.zoneName(Math.random() * s, Math.random() * s); if (z) return z; } return 'Downtown'; } };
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
// a chatter post: no cooldown per kind, but it waits its turn behind your posts; it never brings heat or XP
F.chatter = (quiet, at) => {
  if (!g().started) return null;
  const h = G.tod.hour, wx = G.weather && G.weather.kind, P = chatPlaces();
  const pool = CHAT.any.concat(h >= 5.5 && h < 10.5 ? CHAT.morning : h < 17 ? CHAT.day : h < 21 ? CHAT.evening : CHAT.night, wx === 'rain' || wx === 'storm' ? CHAT.rain.concat(CHAT.rain) : []);
  const e = pick(pool), [txt, acct] = Array.isArray(e) ? e : [e, null], [name, handle] = acct ? ACCOUNTS[acct] : pick(PEOPLE);
  if (F.posts.some(p => p.raw === txt)) return null;   // nothing twice in the feed
  const post = { kind: 'chatter', ambient: true, raw: txt, name, handle, col: pick(COLORS), text: txt.replace('{a}', P.area()).replace('{food}', pick(P.food)),
    at: at != null ? at : G.time, likes: 0, target: 20 + Math.random() * (acct ? 4000 : 1800), shares: 0, viral: false };
  if (at != null) { post.likes = post.target; post.shares = post.likes * 0.21; }
  F.posts.unshift(post); if (F.posts.length > 40) F.posts.pop();
  if (!quiet) show(post); return post;
};
// the city's own trouble (js/life.js street events) gets posted too, even when you stay out of it
F.cityEvent = (kind) => {
  const T = { mug: ['Someone just got their bag snatched in {a}. Watch your stuff out there 😡', 'Purse snatcher running down {a} right now!!'],
    chase: ['Cops chasing some car through {a} right now 🚔💨', 'Police chase just ripped past the café in {a}. Not even us this time lol'] }[kind];
  if (!T || G.time < gapUntil) return null; gapUntil = G.time + 8;
  const [name, handle] = pick(PEOPLE), post = { kind: 'city', ambient: true, name, handle, col: pick(COLORS), text: pick(T).replace('{a}', where()), at: G.time, likes: 0, target: 200 + Math.random() * 3000, shares: 0, viral: false };
  F.posts.unshift(post); if (F.posts.length > 40) F.posts.pop(); show(post); return post;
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
  opened = true; byKey = !!key; $('buzzfeed').style.display = 'grid'; $('buzzmsg').textContent = ''; sugg();
  if (key && !g().paused) { g().paused = true; try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {} } else byKey = false;
  render();
};
F.isOpen = () => opened;
F.close = () => { $('buzzin').blur(); opened = false; $('buzzfeed').style.display = 'none'; if (byKey) { g().paused = false; g().resume(); } };
const render = () => {
  const top = list.scrollTop; list.innerHTML = '';
  if (!F.posts.length) { const e = document.createElement('div'); e.className = 'none'; e.textContent = 'Nothing on BayBuzz yet.'; list.appendChild(e); return; }
  for (const p of F.posts) {
    const e = card.cloneNode(true); e.removeAttribute('id'); e.className = 'bz' + (p.mine ? ' mine' : ''); fill(e, p);
    if (p.reps && p.reps.length) { const r = document.createElement('div'); r.className = 'reps'; for (const q of p.reps) { const d = document.createElement('div'), i = document.createElement('i'); i.textContent = '@' + q.h; d.append(i, q.t); r.appendChild(d); } e.appendChild(r); }
    list.appendChild(e);
  }
  list.scrollTop = top; meBar();
};
// ---------- your own posts ----------
const ME = F.me = { handle: '', followers: 0 };
const HANDLES = ['bayhustler', 'palmera_ghost', 'sunsetbandit', 'nightdriver_pb', 'baystreetking', 'quietmoney_pb', 'neonpalms'];
const myHandle = () => ME.handle || (ME.handle = pick(HANDLES) + (10 + Math.floor(Math.random() * 89)));
// what you might post right now: where you are, what you're driving, the hour and weather, what you just pulled off
const suggest = () => {
  const p = G.player, G2 = g(), c = p.car, x = c ? c.x : p.x, z = c ? c.z : p.z, h = G.tod.hour, wx = G.weather && G.weather.kind, a = where(), out = [];
  const recent = F.posts.find(q => !q.ambient && !q.mine && G.time - q.at < 180 && ['bank', 'store', 'truck', 'steal', 'chase', 'copcar', 'plane', 'heli', 'boom'].includes(q.kind));
  if (G2.heat > 0) out.push(['Catch me if you can 🚔😂', 2.2], ['Cops are on me in ' + a + ' lol', 1.8]);
  if (recent) out.push([{ bank: 'Just made a big withdrawal 💸😏', store: 'Snacks were free today 😏', truck: 'Armored trucks are just piñatas if you think about it 💸', steal: 'Found a car. It’s mine now 🔑', copcar: 'Siren sounds better from the inside 🚨', plane: 'Flying lessons going great ✈️', heli: 'Sorry about the helicopter 🚁💥', chase: 'Cardio day 🏃💨', boom: 'Didn’t look at the explosion 😎🔥' }[recent.kind] || 'Busy day 😏', 2.6]);
  if (G.flight && G.flight.on) out.push(['View from up here is insane ✈️', 2]);
  else if (c && c.d) out.push([`Out in the ${c.d.name} 🏎️`, 1.4], ['Late for nothing, driving anyway 🚗💨', 1]);
  if (p.swim) out.push(['Water’s perfect. Don’t think about the sharks 🦈', 1.5]);
  else if (G.world.beach && z > G.world.beach.z0) out.push(['Beach day 🏖️', 1.3]);
  if (G.bar && G.bar.inside && G.bar.inside(x, z)) out.push(['Drinks at the Velvet Lounge 🍸', 1.3]);
  if (wx === 'rain' || wx === 'storm') out.push(['Rainy day in Palmera 🌧️', 1]);
  else if (h >= 17.5 && h < 19.8) out.push(['This sunset tho 🌅', 1.4]);
  else if (h >= 21 || h < 5) out.push(['Night out in ' + a + ' 🌙', 1.1]);
  else if (h < 10) out.push(['Morning in ' + a + ' ☕', 1]);
  if (G2.money >= 50000) out.push(['Money talks 💰', 1.6]);
  out.push(['Chillin in ' + a + ' 😎', 1], ['Who’s up? 👀', 0.8], ['Palmera Bay never sleeps', 1]);
  const seen = new Set(); return out.filter(([t]) => !seen.has(t) && seen.add(t)).slice(0, 5);
};
const REPLY = {
  any: ['😂😂', 'W', 'real', 'lmaooo', 'where is this??', 'bro 💀', 'facts', 'followed!', 'this city is wild', 'say less', 'ok but who asked 😭', 'Palmera never disappoints'],
  brag: ['the cops are literally on this app 💀', 'delete this 😭', 'bro is NOT slick', 'screenshotted 📸', 'legend', 'my uncle\'s a cop just saying'],
  ride: ['clean 🔥', 'how much was it', 'let me drive it', 'that thing is LOUD lol'],
  chill: ['jealous', 'invite me next time', 'vibes ✨', 'living the life'],
};
let postReal = -1e9;
const mePost = (text, hype = 1) => {
  const G2 = g(), msg = $('buzzmsg'), now = performance.now() / 1000;
  text = (text || '').trim().slice(0, 140); if (!text) { msg.textContent = 'Write something first'; return; }
  if (now - postReal < 15) { msg.textContent = `Slow down: you can post again in ${Math.ceil(15 - (now - postReal))}s`; return; }
  postReal = now; $('buzzin').value = '';
  const wanted = G2.heat > 0, viral = Math.random() < Math.min(0.35, 0.03 + ME.followers / 3000) * hype;
  const post = { kind: 'mine', mine: true, name: 'You', handle: myHandle(), col: '#ff6b3d,#ffb547', text, at: G.time, likes: 0, shares: 0, viral: false, reps: [],
    target: viral ? 10500 + Math.random() * 40000 : (15 + ME.followers * 0.6 + Math.random() * 90) * hype,
    tone: hype >= 1.8 ? 'brag' : /🏎️|🚗|🔑|drive|ride/i.test(text) ? 'ride' : /beach|sunset|drinks|chill|night|morning|rain|vibes|water/i.test(text) ? 'chill' : 'any',
    replyAt: [1.5 + Math.random() * 2, 4 + Math.random() * 4, 9 + Math.random() * 8].slice(0, 1 + Math.floor(Math.random() * 3)), age: 0 };
  F.posts.unshift(post); if (F.posts.length > 40) F.posts.pop();
  msg.textContent = 'Posted!'; G.audio.on && G.audio.tone(1568, 0.06, 'sine', 0.05);
  // the police read BayBuzz too
  if (wanted) { G2.lastSeen = { x: G.player.car ? G.player.car.x : G.player.x, z: G.player.car ? G.player.car.z : G.player.z }; G2.unseen = 0; G2.toast('The cops saw your post: they know where you are'); msg.textContent = 'Posted... and the cops saw it 🚨'; }
  sugg(); render(); return post;
};
F.mePost = mePost;
// your posts' likes, replies and new followers come in even while the feed is open (the game is paused then)
const growMine = (rdt) => {
  for (const p of F.posts) {
    if (!p.mine) continue;
    p.age += rdt;
    if (p.likes < p.target) { const d = Math.max(1, (p.target - p.likes) * rdt * 0.25); p.likes = Math.min(p.target, p.likes + d); p.shares = p.likes * 0.12; ME.followers += d * 0.03; }
    while (p.replyAt.length && p.age >= p.replyAt[0]) { p.replyAt.shift(); const [, hd] = pick(PEOPLE); p.reps.push({ h: hd, t: pick(Math.random() < 0.6 ? REPLY[p.tone] : REPLY.any) }); }
    if (!p.k1 && p.likes >= 1000) { p.k1 = true; g().addXp(10, '1K likes'); g().toast('Your post passed 1K likes (+10 XP)'); }
  }
};
const meBar = () => {
  const m = $('buzzmsg'), left = 15 - (performance.now() / 1000 - postReal);
  if (/^Slow down/.test(m.textContent)) m.textContent = left > 0 ? `Slow down: you can post again in ${Math.ceil(left)}s` : '';
  $('buzzav').style.background = 'linear-gradient(135deg,#ff6b3d,#ffb547)'; $('buzzhandle').textContent = '@' + myHandle(); $('buzzav').textContent = myHandle()[0].toUpperCase(); $('buzzfol').textContent = k(ME.followers) + ' followers'; };
const sugg = () => {
  const box = $('buzzsug'); box.innerHTML = '';
  for (const [t, hype] of suggest()) { const b = document.createElement('button'); b.textContent = t; b.onclick = () => mePost(t, hype); box.appendChild(b); }
};
$('buzzpost').onclick = () => mePost($('buzzin').value, 1);
$('buzzin').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); mePost($('buzzin').value, 1); } else if (e.key === 'Escape') $('buzzin').blur(); e.stopPropagation(); });
G.saveHooks.push({ save: () => ({ buzz: { handle: myHandle(), followers: Math.round(ME.followers) } }), load: (d) => { if (d.buzz) { ME.handle = d.buzz.handle || ''; ME.followers = d.buzz.followers || 0; } } });
$('buzzX').onclick = () => F.close();
$('buzzbtn').onclick = () => F.open(false);
// ---------- hooks: crimes on the rap sheet, big moments on screen, speed, chases, wasted and busted ----------
const charge = g().charge;
g().charge = (kind) => { charge(kind); F.post(kind); };
const BIG = [[/^Stolen: C-17/, 'plane'], [/^Bank job/, 'bank'], [/^Easy money/, 'store'], [/^Truck cracked/, 'truck'], [/^Chopper down/, 'heli'], [/^You passed out/, 'passout'], [/^New ride/, 'newride'], [/^(Home sweet home|Room 7 is yours)/, 'home']];
new MutationObserver(() => { const t = $('big').textContent; for (const [re, kind] of BIG) if (re.test(t)) { F.post(kind, G.crime.lastPlace && G.crime.lastPlace.name); break; } }).observe($('big'), { childList: true, characterData: true, subtree: true });
let heatWas = 0, overWas = 0, fastT = 0, prevT = 0, viralT = -1e9, chatT = 25, seeded = false, evWas = null, realWas = 0, drawT = 0;
const tick = () => {
  requestAnimationFrame(tick);
  const dt = G.clamp(G.time - prevT, 0, 0.2); prevT = G.time;   // game time
  const G2 = g(); if (!G2.started) return;
  if (opened && $('buzzfeed').style.display !== 'grid') opened = false;
  const rnow = performance.now() / 1000, rdt = Math.min(0.2, rnow - (realWas || rnow)); realWas = rnow;
  growMine(rdt);
  if (G2.paused) { if (opened && (drawT -= rdt) <= 0) { drawT = 0.25; render(); } return; }
  // the feed is never empty: a handful of posts from earlier today, then something new every minute or two
  if (!seeded) { seeded = true; for (let i = 0; i < 6; i++) F.chatter(true, G.time - (i + 1) * (300 + Math.random() * 900)); F.posts.sort((a, b) => b.at - a.at); }
  chatT -= dt;
  if (chatT <= 0 && G.time >= gapUntil) {
    chatT = 55 + Math.random() * 65;
    // it pops up on screen when you're not busy; mid-chase or mid-job it just lands in the feed
    const busy = G2.heat > 0 || G2.job || G2.race || (G.crime && G.crime.job) || shownT > 0;
    if (F.chatter(busy || Math.random() < 0.35)) gapUntil = G.time + 8;
  }
  const ev = G.life && G.life.ev; if (ev && ev !== evWas) F.cityEvent(ev.kind); evWas = ev;
  if (G2.heat >= 3 && heatWas < 3) F.post('chase'); heatWas = G2.heat;
  if (G2.over > 0 && overWas <= 0) F.post($('wasted').classList.contains('blue') ? 'busted' : 'wasted'); overWas = G2.over;
  const c = G.player.car; fastT = c && G.veh.speed(c) > 40 && !c.d.boat ? fastT + dt : 0; if (fastT > 1.5) { fastT = -60; F.post('speed'); }
  // likes and reposts climb toward where each post is headed
  for (const p of F.posts) {
    if (p.likes < p.target) { p.likes += Math.max(1, (p.target - p.likes) * dt * 0.12); p.shares = p.likes * 0.21; }
    if (!p.viral && !p.ambient && p.likes >= 10000) {
      p.viral = true;
      if (G2.heat > 0 && G2.heat < 5 && G.time - viralT > 60) { viralT = G.time; G2.setHeat(G2.heat + 1); G2.toast('A clip of you is going viral on BayBuzz: more units are joining the hunt'); }
      else if (!G2.heat) { G2.addXp(25, 'went viral'); G2.toast('You\'re going viral on BayBuzz (+25 XP)'); }
    }
  }
  if (shownT > 0) { shownT -= dt; if (cur) fill(card, cur); if (shownT <= 0) card.classList.remove('on'); }
};
requestAnimationFrame(tick);
})();
