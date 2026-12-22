// Great Thief Adventure — BayBuzz, the city's social feed. People post about what you get up to: chases, crashes,
// robberies, the plane, your new ride. Likes pile up over the next minute; a post that passes 10K goes viral.
// Viral while you're wanted: more units join the hunt (one more star, at most one a minute). Viral while you're
// clean: you're famous (+25 XP). New posts pop up on the right; B (or BayBuzz in the pause menu) opens the feed.
// The rest of the city posts too: food, traffic, the beach, the weather, the local team, lost pets, shop deals,
// gossip about Crane Holdings, and the street trouble you had nothing to do with. Those never bring heat.
// You can post too: type something or tap a suggestion that fits the moment. Likes and replies come in, followers
// grow, 1K likes is worth XP. But post while you're wanted and the cops read it too: they know where you are.
// It's a proper app: For you / Following tabs, profiles you can follow, pictures (people film you; the city posts
// its sunsets and tacos; you can snap what's on your screen), likes, an activity list and your own profile.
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
  armored: { w: 0.45, t: ['Someone is RAMMING the armored truck in {a} 💀', 'Armored truck getting bullied in {a} right now 😭', 'Bro picked a fight with an ARMORED TRUCK in {a}'] },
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
F.follows = new Set();
// every account keeps one colour, a bio and a follower count
const hash = s => { let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
const colOf = h => COLORS[hash(h) % COLORS.length];
const BIO = { surfer_kai: 'Dawn patrol every day 🏄 South beach local', 'lu.ortega': 'Nurse at Mercy General. Coffee-powered ☕', dre_w: 'Mechanic. If it has wheels I can fix it 🔧', priyaonthebay: 'Palmera Bay born and raised 🌴 Food, beaches, opinions',
  tommyvo: 'Arcade rat 🕹️ Power Punch top 10', rosadrives: 'Fast cars, faster mouth 🏁', benhale_: 'Dad jokes and traffic reports', miacheneats: 'Eating my way through Palmera Bay 🌮🍜', jprice: 'Midtown. Night shift. Sarcasm.',
  'sofi.reyes': 'Music, sunsets, good people 🎶', lou_on_the_porch: '78 years young. Watching the street since 1974 👴', baypolicescanner: 'Unofficial. What the scanner says, as it happens 🚨', ninaparks: 'Dog mom 🐶 Park Heights', marcob: 'Chef at Bellini\'s. Hot takes only 🔥',
  pbnews: 'News from Palmera Bay, as it happens 📰', bayweather: 'Your Palmera Bay forecast ☀️🌧️', pelicansfc: 'Official account of the Palmera Pelicans 🦩⚽', tacoloco_pb: 'Best tacos in the bay. Open late 🌮', sunsetmotors: 'Palmera Bay\'s finest cars 🏎️ Test drives daily',
  velvetlounge: 'Cocktails, pool and live music 🍸', pixelpalace: 'Arcade · open 24/7 🕹️', threads_pb: 'Streetwear for the bay 🧢', pbtraffic: 'Live traffic for Palmera Bay 🚗', mercygeneral: 'Mercy General Hospital. Wear your seatbelt.', seabreezemotel: 'Rooms by the night 🌊 Ocean views, mostly' };
const BIZ = new Set(Object.values(ACCOUNTS).map(a => a[1]));
const fans = h => Math.round((BIZ.has(h) ? 4000 + hash(h) % 38000 : 180 + hash(h) % 6000) + (F.follows.has(h) ? 1 : 0));
const nameOf = h => { const a = PEOPLE.concat(Object.values(ACCOUNTS)).find(q => q[1] === h); return a ? a[0] : h; };
const where = () => { const p = G.player, x = p.car ? p.car.x : p.x, z = p.car ? p.car.z : p.z; return G.world.zoneName(x, z) || 'the city'; };
const ago = s => s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + 'm' : Math.floor(s / 3600) + 'h';
const k = n => n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1) + 'K' : String(Math.round(n));
const last = {}; let gapUntil = -1e9, seq = 0;
// ---------- pictures ----------
// a photo of the game view right now (people filming you), shrunk to a feed-sized JPEG
const snap = () => {
  try {
    const r = G.renderer, c = r.domElement; r.render(G.scene, G.camera);
    const o = document.createElement('canvas'); o.width = 480; o.height = Math.round(480 * c.height / c.width) || 270;
    o.getContext('2d').drawImage(c, 0, 0, o.width, o.height); return o.toDataURL('image/jpeg', 0.72);
  } catch (e) { return null; }
};
// drawn pictures for the city's own posts: what the post is about picks the scene
const TOPICS = [['sunset', /sunset|golden hour|🌅/i], ['rain', /rain|🌧️/i], ['beach', /beach|surf|wave|🏖️|🏄|ocean|water/i], ['food', /taco|burrito|lunch|food|🌮|🌯|🌭|pizza|coffee|☕|breakfast|horchata/i],
  ['pet', /dog|cat|🐶|parrot|🦜|pigeon/i], ['sport', /pelicans|stadium|⚽|🏟️|game tonight/i], ['music', /music|trumpet|🎸|🎷|🎺|band/i], ['arcade', /score|tournament|🕹️|🥊|arcade/i],
  ['drink', /margarita|happy hour|🍹|🍸|drinks|going out/i], ['night', /night|sleep|3am|stars|🌙|✨|party|insomnia/i], ['police', /cops|police|🚔|chase|snatch/i],
  ['build', /crane|towers|sign|rent|landlord|rezoning|council/i], ['car', /car|tire|tyre|driv|traffic|park|🚗|🏎️|ghost rs|bus|fender|commute|rush hour|jacket/i]];
const ICON = { food: ['🌮', '🌯', '🌭', '☕'], pet: ['🐶', '🐱', '🦜'], sport: ['⚽', '🏆', '🦩'], music: ['🎸', '🎷', '🎺'], arcade: ['🕹️', '👾', '🥊'], drink: ['🍹', '🍸'], police: ['🚔', '🚨'], build: ['🏗️', '🏢'], car: ['🚗', '🏎️', '🚕'], beach: ['🏄', '⛱️', '🐚'] };
const picCache = {};
const paint = (topic) => {
  const v = Math.floor(Math.random() * 3), key = topic + v; if (picCache[key]) return picCache[key];
  const c = document.createElement('canvas'); c.width = 480; c.height = 300; const x = c.getContext('2d'), W2 = 480, H = 300;
  let rnd = (v + 1) * 9301 + topic.length * 49297; const r = () => ((rnd = (rnd * 9301 + 49297) % 233280) / 233280);
  const night = topic === 'night' || topic === 'drink' || (topic === 'police' && v === 2), dusk = topic === 'sunset', wet = topic === 'rain';
  const sky = x.createLinearGradient(0, 0, 0, H);
  if (night) { sky.addColorStop(0, '#070b24'); sky.addColorStop(1, '#2d2a63'); } else if (dusk) { sky.addColorStop(0, '#5b4b8a'); sky.addColorStop(0.5, '#ff7e5f'); sky.addColorStop(1, '#ffc371'); }
  else if (wet) { sky.addColorStop(0, '#4b5866'); sky.addColorStop(1, '#93a1ad'); } else { sky.addColorStop(0, '#2f8fe0'); sky.addColorStop(1, '#bfe3ff'); }
  x.fillStyle = sky; x.fillRect(0, 0, W2, H);
  if (night) { x.fillStyle = '#fff'; for (let i = 0; i < 60; i++) { x.globalAlpha = 0.3 + r() * 0.7; x.fillRect(r() * W2, r() * H * 0.6, 1.5, 1.5); } x.globalAlpha = 1; x.fillStyle = '#f4f1de'; x.beginPath(); x.arc(380 - v * 60, 70, 26, 0, 7); x.fill(); x.fillStyle = '#070b24'; x.beginPath(); x.arc(392 - v * 60, 62, 24, 0, 7); x.fill(); }
  else if (!wet) { x.fillStyle = dusk ? '#fff3c4' : '#fff7d6'; x.globalAlpha = dusk ? 1 : 0.9; x.beginPath(); x.arc(dusk ? 240 : 90 + v * 120, dusk ? 205 : 60, dusk ? 44 : 30, 0, 7); x.fill(); x.globalAlpha = 1; }
  const sea = topic === 'beach' || dusk || (topic === 'pet' && v === 1);
  if (sea) {
    const g = x.createLinearGradient(0, 200, 0, H); g.addColorStop(0, dusk ? '#c0587e' : '#1f8fa3'); g.addColorStop(1, dusk ? '#4a2c5a' : '#0f5d78'); x.fillStyle = g; x.fillRect(0, 200, W2, 70);
    x.fillStyle = dusk ? '#ffd27a55' : '#ffffff40'; for (let i = 0; i < 14; i++) x.fillRect(r() * W2, 205 + r() * 55, 30 + r() * 50, 2);
    x.fillStyle = dusk ? '#6b4a3a' : '#e8d39a'; x.beginPath(); x.moveTo(0, 270); x.quadraticCurveTo(240, 255, W2, 272); x.lineTo(W2, H); x.lineTo(0, H); x.fill();
    for (const px of [40 + v * 10, 430 - v * 20]) { x.strokeStyle = dusk ? '#2b1b2e' : '#5a4632'; x.lineWidth = 7; x.beginPath(); x.moveTo(px, 285); x.quadraticCurveTo(px + 14, 220, px + 6, 170); x.stroke();
      x.fillStyle = dusk ? '#2b1b2e' : '#2f7d3a'; for (let a = 0; a < 6; a++) { const an = a / 6 * Math.PI * 2; x.beginPath(); x.ellipse(px + 6 + Math.cos(an) * 26, 170 + Math.sin(an) * 9, 30, 7, an, 0, 7); x.fill(); } }
  } else {
    let bx = -10; while (bx < W2) { const w = 34 + r() * 46, h = 80 + r() * 140; x.fillStyle = night ? '#141834' : wet ? '#56626e' : '#7d93a8'; x.fillRect(bx, H - 40 - h, w, h + 40);
      x.fillStyle = night ? '#ffd56a' : '#ffffff30'; for (let wy = H - 30 - h; wy < H - 50; wy += 14) for (let wx = bx + 6; wx < bx + w - 8; wx += 11) if (r() < (night ? 0.45 : 0.6)) x.fillRect(wx, wy, 6, 7); bx += w + 3; }
    x.fillStyle = night ? '#0c0e1a' : '#3b3f46'; x.fillRect(0, H - 38, W2, 38); x.fillStyle = '#d6d5cf'; for (let lx = 10; lx < W2; lx += 60) x.fillRect(lx, H - 20, 30, 3);
  }
  if (wet) { x.strokeStyle = '#ffffff55'; x.lineWidth = 1.2; for (let i = 0; i < 160; i++) { const rx = r() * W2, ry = r() * H; x.beginPath(); x.moveTo(rx, ry); x.lineTo(rx - 5, ry + 14); x.stroke(); } }
  if (topic === 'police') { for (const [cx, col] of [[150, '#ff3344'], [330, '#3366ff']]) { const g = x.createRadialGradient(cx, 230, 0, cx, 230, 140); g.addColorStop(0, col + '88'); g.addColorStop(1, col + '00'); x.fillStyle = g; x.fillRect(0, 0, W2, H); } }
  const ic = ICON[topic]; if (ic) { x.font = '120px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = '#0008'; x.shadowBlur = 18; x.fillText(ic[v % ic.length], 240, sea ? 150 : 175); x.shadowBlur = 0; }
  const vg = x.createRadialGradient(240, 150, 120, 240, 150, 300); vg.addColorStop(0, '#0000'); vg.addColorStop(1, '#0006'); x.fillStyle = vg; x.fillRect(0, 0, W2, H);
  return (picCache[key] = c.toDataURL('image/jpeg', 0.8));
};
F.paint = (topic) => paint(topic);
const picFor = (text, biz) => { const t = TOPICS.find(([, re]) => re.test(text)); return t && Math.random() < (biz ? 0.8 : 0.55) ? paint(t[0]) : null; };
// a post about kind: once per kind every 45 s, at least 8 s apart
F.post = (kind, place) => {
  const S = SAY[kind]; if (!S || !g().started) return null;
  if ((last[kind] || -1e9) > G.time - 45 || G.time < gapUntil) return null;
  last[kind] = G.time; gapUntil = G.time + 8;
  const [name, handle] = pick(PEOPLE), viral = Math.random() < S.w * 0.6;
  const post = { id: ++seq, kind, name, handle, col: colOf(handle), text: pick(S.t).replace('{a}', where()).replace('{p}', place || 'the bank'),
    at: G.time, likes: 0, target: viral ? 10500 + Math.random() * 60000 : 40 + Math.random() * (S.w * 6000), shares: 0, viral: false };
  if (Math.random() < 0.6) post.pic = snap();   // they filmed it
  F.posts.unshift(post); if (F.posts.length > 40) F.posts.pop();
  show(post); return post;
};
// a chatter post: no cooldown per kind, but it waits its turn behind your posts; it never brings heat or XP
F.chatter = (quiet, at) => {
  if (!g().started) return null;
  const h = G.tod.hour, wx = G.weather && G.weather.kind, P = chatPlaces();
  const pool = CHAT.any.concat(h >= 5.5 && h < 10.5 ? CHAT.morning : h < 17 ? CHAT.day : h < 21 ? CHAT.evening : CHAT.night, wx === 'rain' || wx === 'storm' ? CHAT.rain.concat(CHAT.rain) : []);
  const e = pick(pool), [txt, acct] = Array.isArray(e) ? e : [e, null];
  // people you follow post a bit more often
  const fol = PEOPLE.filter(q => F.follows.has(q[1])), [name, handle] = acct ? ACCOUNTS[acct] : fol.length && Math.random() < 0.35 ? pick(fol) : pick(PEOPLE);
  if (F.posts.some(p => p.raw === txt)) return null;   // nothing twice in the feed
  const post = { id: ++seq, kind: 'chatter', ambient: true, raw: txt, name, handle, col: colOf(handle), text: txt.replace('{a}', P.area()).replace('{food}', pick(P.food)),
    at: at != null ? at : G.time, likes: 0, target: 20 + Math.random() * (acct ? 4000 : 1800), shares: 0, viral: false, pic: picFor(txt, !!acct) };
  if (at != null) { post.likes = post.target; post.shares = post.likes * 0.21; }
  F.posts.unshift(post); if (F.posts.length > 40) F.posts.pop();
  if (!quiet) show(post); return post;
};
// the city's own trouble (js/life.js street events) gets posted too, even when you stay out of it
F.cityEvent = (kind) => {
  const T = { mug: ['Someone just got their bag snatched in {a}. Watch your stuff out there 😡', 'Purse snatcher running down {a} right now!!'],
    chase: ['Cops chasing some car through {a} right now 🚔💨', 'Police chase just ripped past the café in {a}. Not even us this time lol'] }[kind];
  if (!T || G.time < gapUntil) return null; gapUntil = G.time + 8;
  const [name, handle] = pick(PEOPLE), post = { id: ++seq, kind: 'city', ambient: true, name, handle, col: colOf(handle), text: pick(T).replace('{a}', where()), at: G.time, likes: 0, target: 200 + Math.random() * 3000, shares: 0, viral: false, pic: Math.random() < 0.5 ? paint('police') : null };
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
  const im = el.querySelector('.pic'); if (im) { el.classList.toggle('haspic', !!p.pic); if (p.pic && im.src !== p.pic) im.src = p.pic; }
};
const show = (p) => { cur = p; shownT = 7; fill(card, p); card.classList.add('on'); G.audio.tone && G.audio.on && G.audio.tone(1320, 0.05, 'sine', 0.04); };
// ---------- the app (B): For you / Following, profiles, a composer, activity, your profile ----------
const list = $('buzzlist');
let opened = false, byKey = false;
const UI = { view: 'home', tab: 'all', who: null, sig: '', camPic: null, attach: false };
const acts = F.acts = []; let actSeen = 0;
const act = (ic, text) => { acts.unshift({ ic, text, at: G.time }); if (acts.length > 40) acts.pop(); $('bzDot').classList.toggle('on', UI.view !== 'act' && acts.length > actSeen); };
F.open = (key) => {
  opened = true; byKey = !!key; $('buzzfeed').style.display = 'grid';
  if (key && !g().paused) { g().paused = true; try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {} } else byKey = false;
  UI.camPic = snap(); UI.attach = false;   // what's on your screen right now, ready to post
  go('home');
};
F.isOpen = () => opened;
F.close = () => { const i = $('buzzin'); if (i) i.blur(); opened = false; $('buzzfeed').style.display = 'none'; if (byKey) { g().paused = false; g().resume(); } };
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const avatar = (name, col, cls = 'av') => { const a = el('div', cls, name[0].toUpperCase()); a.style.background = `linear-gradient(135deg,${col})`; return a; };
const follow = (h) => {
  if (F.follows.has(h)) F.follows.delete(h);
  else {
    F.follows.add(h); act('➕', `You followed ${nameOf(h)}`);
    // some people follow you back
    if (!BIZ.has(h) && Math.random() < 0.45) setTimeout(() => { ME.followers += 1; act('👋', `${nameOf(h)} followed you back`); }, 2500 + Math.random() * 4000);
  }
  UI.sig = ''; draw();
};
const folBtn = (h) => { const on = F.follows.has(h), b = el('button', 'fol' + (on ? ' on' : ''), on ? 'Following' : 'Follow'); b.onclick = (e) => { e.stopPropagation(); follow(h); }; return b; };
const postEl = (p) => {
  const e = el('div', 'bz' + (p.mine ? ' mine' : '') + (p.viral ? ' hot' : '')); e.dataset.id = p.id;
  const head = el('div', 'head'), who = el('button', 'who'), t = el('div'), nm = el('b', null, p.name);
  if (BIZ.has(p.handle)) nm.appendChild(el('span', 'tick', '✔'));
  t.append(nm, el('small', 'ago', '@' + p.handle + ' · ' + ago(G.time - p.at)));
  who.append(avatar(p.mine ? myHandle() : p.name, p.col), t); who.onclick = () => go(p.mine ? 'me' : 'prof', p.handle); head.appendChild(who);
  if (!p.mine) head.appendChild(folBtn(p.handle));
  e.append(head, el('p', null, p.text));
  if (p.pic) { const im = el('img', 'pic'); im.src = p.pic; im.alt = ''; e.appendChild(im); }
  const st = el('div', 'stats'), lk = el('button', 'lk' + (p.liked ? ' on' : ''), (p.liked ? '♥ ' : '♡ ') + k(p.likes));
  lk.onclick = () => { if (p.mine) return; p.liked = !p.liked; p.likes = Math.max(0, p.likes + (p.liked ? 1 : -1)); p.target = Math.max(p.target, p.likes); refresh(); };
  st.append(lk, el('span', 'rp', '↻ ' + k(p.shares)));
  if (p.reps) st.appendChild(el('span', 'cm', '💬 ' + p.reps.length));
  if (p.viral) st.appendChild(el('span', 'viral', 'viral'));
  e.appendChild(st);
  if (p.reps && p.reps.length) { const r = el('div', 'reps'); for (const q of p.reps) { const d = el('div'); d.append(el('i', null, '@' + q.h), q.t); r.appendChild(d); } e.appendChild(r); }
  return e;
};
const none = (t) => list.appendChild(el('div', 'none', t));
const views = {
  home: () => {
    const ps = UI.tab === 'fol' ? F.posts.filter(p => p.mine || F.follows.has(p.handle)) : F.posts;
    if (!ps.length) return none(UI.tab === 'fol' ? 'Nothing here yet. Follow people from their posts, or tap a name to see their profile.' : 'Nothing on BayBuzz yet.');
    for (const p of ps) list.appendChild(postEl(p));
  },
  prof: () => {
    const h = UI.who, box = el('div', 'prof'), back = el('button', 'back', '← Back'); back.onclick = () => go('home');
    const row = el('div', 'row'), t = el('div'), nm = el('h3', null, nameOf(h)); if (BIZ.has(h)) nm.appendChild(el('span', 'tick', ' ✔'));
    t.append(nm, el('small', null, '@' + h)); row.append(avatar(nameOf(h), colOf(h), 'big'), t, folBtn(h));
    const theirs = F.posts.filter(p => p.handle === h), nums = el('div', 'nums');
    nums.innerHTML = `<span><b>${k(fans(h))}</b> followers</span><span><b>${40 + hash(h) % 600}</b> following</span><span><b>${theirs.length}</b> posts today</span>`;
    box.append(back, row, el('div', 'bio', BIO[h] || 'Palmera Bay'), nums); list.appendChild(box);
    if (!theirs.length) none('No posts today.'); for (const p of theirs) list.appendChild(postEl(p));
  },
  me: () => {
    const box = el('div', 'prof'), row = el('div', 'row'), t = el('div'), mine = F.posts.filter(p => p.mine);
    t.append(el('h3', null, 'You'), el('small', null, '@' + myHandle())); row.append(avatar(myHandle(), '#ff6b3d,#ffb547', 'big'), t);
    const nums = el('div', 'nums'); nums.innerHTML = `<span><b>${k(ME.followers)}</b> followers</span><span><b>${F.follows.size}</b> following</span><span><b>${mine.length}</b> posts</span>`;
    box.append(row, el('div', 'bio', 'Just passing through Palmera Bay 😎'), nums); list.appendChild(box);
    const pics = mine.filter(p => p.pic); if (pics.length) { const gr = el('div', 'grid3'); for (const p of pics) { const im = el('img'); im.src = p.pic; im.alt = ''; gr.appendChild(im); } list.appendChild(gr); }
    if (!mine.length) none('You haven\'t posted yet. Tap + to post.'); for (const p of mine) list.appendChild(postEl(p));
  },
  act: () => {
    actSeen = acts.length; $('bzDot').classList.remove('on');
    if (!acts.length) return none('No activity yet. Post something, or follow a few people.');
    for (const a of acts) { const r = el('div', 'act'), t = el('div', null, a.text); t.appendChild(el('small', null, ago(G.time - a.at))); r.append(el('span', 'ic', a.ic), t); list.appendChild(r); }
  },
  post: () => {
    const c = el('div', 'comp'), who = el('div', 'who'), ta = el('textarea'); ta.id = 'buzzin'; ta.maxLength = 140; ta.placeholder = "What's happening in Palmera Bay?"; ta.autocomplete = 'off';
    who.append(avatar(myHandle(), '#ff6b3d,#ffb547'), ta);
    const pv = el('div', 'pv'), bar = el('div', 'bar'), cam = el('button', 'cam'), cnt = el('span', 'cnt', '0/140'), send = el('button', null, 'Post'); send.id = 'buzzpost';
    const camSet = () => { cam.classList.toggle('on', UI.attach); cam.textContent = UI.attach ? '📷 Photo added ✕' : '📷 Add a photo'; pv.innerHTML = ''; if (UI.attach && UI.camPic) { const im = el('img'); im.src = UI.camPic; im.alt = ''; pv.appendChild(im); } };
    cam.onclick = () => { if (!UI.camPic) return; UI.attach = !UI.attach; camSet(); };
    ta.oninput = () => { cnt.textContent = ta.value.length + '/140'; };
    ta.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); mePost(ta.value, 1); } else if (e.key === 'Escape') ta.blur(); e.stopPropagation(); });
    send.onclick = () => mePost(ta.value, 1);
    bar.append(cam, cnt, send);
    const sg = el('div'); sg.id = 'buzzsug';
    for (const [t2, hype] of suggest()) { const b = el('button', null, t2); b.onclick = () => mePost(t2, hype); sg.appendChild(b); }
    const msg = el('div'); msg.id = 'buzzmsg';
    c.append(el('h3', null, 'New post'), who, pv, bar, el('div', 'lab', 'Ideas · tap one to post it'), sg, msg); list.appendChild(c); camSet();
    if (!document.body.classList.contains('pad')) setTimeout(() => ta.focus(), 30);
  },
};
// switch screens. The list is only rebuilt when something in it changed, so buttons stay put (and the controller highlight too)
const go = (v, who) => {
  UI.view = v; UI.who = who || null; UI.sig = '';
  for (const b of document.querySelectorAll('#bzNav button')) b.classList.toggle('on', b.dataset.v === (v === 'prof' ? 'home' : v));
  $('bzTabs').classList.toggle('hide', v !== 'home'); list.innerHTML = ''; list.scrollTop = 0; draw();
};
const sigOf = () => UI.view + '|' + UI.tab + '|' + UI.who + '|' + F.follows.size + '|' + (UI.view === 'act' ? acts.length : F.posts.map(p => p.id + ':' + (p.reps ? p.reps.length : 0)).join(','));
const draw = () => {
  if (UI.view === 'post' && list.querySelector('.comp')) return refresh();   // never rebuild the composer while you type
  const sg = sigOf(); if (sg === UI.sig) return refresh(); UI.sig = sg;
  const top = list.scrollTop; list.innerHTML = ''; views[UI.view](); list.scrollTop = top;
};
// in place: like counts, reposts, the "3m" times
const refresh = () => {
  for (const e of list.querySelectorAll('.bz')) {
    const p = F.posts.find(q => q.id === +e.dataset.id); if (!p) continue;
    const lk = e.querySelector('.lk'); lk.textContent = (p.liked ? '♥ ' : '♡ ') + k(p.likes); lk.classList.toggle('on', !!p.liked);
    e.querySelector('.rp').textContent = '↻ ' + k(p.shares); e.querySelector('.ago').textContent = '@' + p.handle + ' · ' + ago(G.time - p.at);
  }
  const m = $('buzzmsg'); if (m && /^Slow down/.test(m.textContent)) { const left = 15 - (performance.now() / 1000 - postReal); m.textContent = left > 0 ? `Slow down: you can post again in ${Math.ceil(left)}s` : ''; }
};
const render = draw;
for (const b of document.querySelectorAll('#bzNav button')) b.onclick = () => go(b.dataset.v);
for (const b of document.querySelectorAll('#bzTabs button')) b.onclick = () => { UI.tab = b.dataset.t; for (const x of document.querySelectorAll('#bzTabs button')) x.classList.toggle('on', x === b); UI.sig = ''; list.scrollTop = 0; draw(); };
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
  const G2 = g(), msg = $('buzzmsg') || { textContent: '' }, now = performance.now() / 1000;
  text = (text || '').trim().slice(0, 140); if (!text) { msg.textContent = UI.attach ? 'Add a caption for your photo' : 'Write something first'; return; }
  if (now - postReal < 15) { msg.textContent = `Slow down: you can post again in ${Math.ceil(15 - (now - postReal))}s`; return; }
  postReal = now;
  const wanted = G2.heat > 0, viral = Math.random() < Math.min(0.35, 0.03 + ME.followers / 3000) * hype;
  const post = { id: ++seq, pic: UI.attach ? UI.camPic : null, kind: 'mine', mine: true, name: 'You', handle: myHandle(), col: '#ff6b3d,#ffb547', text, at: G.time, likes: 0, shares: 0, viral: false, reps: [],
    target: (viral ? 10500 + Math.random() * 40000 : (15 + ME.followers * 0.6 + Math.random() * 90) * hype) * (UI.attach ? 1.5 : 1),   // pictures do better
    tone: hype >= 1.8 ? 'brag' : /🏎️|🚗|🔑|drive|ride/i.test(text) ? 'ride' : /beach|sunset|drinks|chill|night|morning|rain|vibes|water/i.test(text) ? 'chill' : 'any',
    replyAt: [1.5 + Math.random() * 2, 4 + Math.random() * 4, 9 + Math.random() * 8].slice(0, 1 + Math.floor(Math.random() * 3)), age: 0 };
  F.posts.unshift(post); if (F.posts.length > 40) F.posts.pop();
  G.audio.on && G.audio.tone(1568, 0.06, 'sine', 0.05); UI.attach = false; post.p100 = post.p1k = false;
  // the police read BayBuzz too
  if (wanted) { G2.lastSeen = { x: G.player.car ? G.player.car.x : G.player.x, z: G.player.car ? G.player.car.z : G.player.z }; G2.unseen = 0; G2.toast('The cops saw your post: they know where you are'); act('🚨', 'The police saw your post. They know where you are'); }
  // back to the feed, your post on top
  UI.tab = 'all'; for (const x of document.querySelectorAll('#bzTabs button')) x.classList.toggle('on', x.dataset.t === 'all');
  if (opened) go('home'); return post;
};
F.mePost = mePost;
// your posts' likes, replies and new followers come in even while the feed is open (the game is paused then)
const growMine = (rdt) => {
  for (const p of F.posts) {
    if (!p.mine) continue;
    p.age += rdt;
    if (p.likes < p.target) { const d = Math.max(1, (p.target - p.likes) * rdt * 0.25); p.likes = Math.min(p.target, p.likes + d); p.shares = p.likes * 0.12; ME.followers += d * 0.03; }
    while (p.replyAt.length && p.age >= p.replyAt[0]) { p.replyAt.shift(); const [nm, hd] = pick(PEOPLE), t = pick(Math.random() < 0.6 ? REPLY[p.tone] : REPLY.any); p.reps.push({ h: hd, t }); act('💬', `${nm} replied: ${t}`); }
    if (!p.p100 && p.likes >= 100) { p.p100 = true; act('♥', `Your post passed 100 likes: "${p.text.slice(0, 40)}"`); }
    if (!p.k1 && p.likes >= 1000) { p.k1 = true; g().addXp(10, '1K likes'); g().toast('Your post passed 1K likes (+10 XP)'); act('🔥', 'Your post passed 1K likes (+10 XP)'); }
  }
};
G.saveHooks.push({ save: () => ({ buzz: { handle: myHandle(), followers: Math.round(ME.followers), follows: [...F.follows] } }), load: (d) => { if (d.buzz) { ME.handle = d.buzz.handle || ''; ME.followers = d.buzz.followers || 0; F.follows = new Set(d.buzz.follows || []); } } });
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
