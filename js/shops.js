// Great Thief Adventure — shopping: clothes, food, stores, banks, car dealer, Dex's mods, homes, businesses
'use strict';
(() => {
const S = G.shops = { open: null, custom: {} };
const W = G.world, V = G.veh, A = G.act, $ = id => document.getElementById(id);
S.OUTFITS = [
  { name: 'Plain White', price: 0, shirt: '#f0efea', pants: '#f0efea', cap: null },   // what you start in
  { name: 'Beach Bum', price: 60, shirt: '#2ec4b6', pants: '#f4d35e', cap: '#ff9f1c' },
  { name: 'Midnight', price: 150, shirt: '#22223b', pants: '#1b1b1b', cap: '#4a4e69' },
  { name: 'Tracksuit', price: 220, shirt: '#3a86ff', pants: '#3a86ff', cap: '#ffffff' },
  { name: 'Business', price: 400, shirt: '#f8f9fa', pants: '#2b2d42', cap: null },
  { name: 'Gold Rush', price: 900, shirt: '#ffd166', pants: '#3d405b', cap: '#ffd166' },
  { name: 'Sunset Tee', price: 40, shirt: '#ff5d4a', pants: '#24364a', cap: '#ffb547' },
  { name: 'Violet Racer', price: 300, shirt: '#7b2cbf', pants: '#14141c', cap: '#14141c' },   // what Vee starts in
];
const CARS = [['compact', 900], ['scrambler', 2800], ['sedan', 1600], ['chopper', 6500], ['taxi', 1800], ['van', 2400], ['bus', 3500], ['pickup', 4200], ['muscle', 5000], ['sports', 10000], ['roadster', 16000], ['super', 28000], ['formula', 75000]];
S.CAR_PRICES = Object.fromEntries(CARS);
const MODS = [
  { id: 'engine', name: 'Engine tune', cost: [1000, 2500, 5000], desc: 'More top speed and acceleration' },
  { id: 'armor', name: 'Armor plating', cost: [1200, 2800, 6000], desc: 'Less crash damage' },
  { id: 'grip', name: 'Racing tires', cost: [800, 1800], desc: 'Better grip in corners' },
  { id: 'nitro', name: 'Nitro kit', cost: [4000], desc: 'Hold Shift while driving for a boost' },
];
// name, price, health, and how much it fills: food and drink both go into nourishment, sleep into energy
const FOOD = [['Taco', 8, 10, { hunger: 25 }], ['Burrito Grande', 25, 25, { hunger: 55 }], ['Family Feast', 60, 40, { hunger: 100, thirst: 30 }],
  ['Agua fresca', 4, 0, { thirst: 40 }], ['Horchata', 5, 0, { thirst: 45, hunger: 5 }]];
// the Velvet Lounge's menu: drinks and bar food (the pool tables are on the floor, $5 a rack). booze: how many drinks' worth of alcohol
const BAR = [['Draft beer', 8, 0, { thirst: 20, booze: 1 }], ['Glass of red wine', 12, 0, { thirst: 15, booze: 1 }], ['House margarita', 14, 0, { thirst: 25, booze: 2 }], ['Whiskey on the rocks', 18, 0, { thirst: 10, booze: 2 }],
  ['Fountain soda', 4, 0, { thirst: 40 }], ['Root beer on tap', 6, 0, { thirst: 55 }], ['Sunset punch', 12, 0, { thirst: 80, sleep: 10 }], ['Basket of wings', 14, 0, { hunger: 45 }], ['Loaded nachos', 18, 0, { hunger: 60, thirst: 10 }]];
const SNACKS = [['Water bottle', 3, 0, { thirst: 45 }], ['Chips and a soda', 6, 5, { hunger: 15, thirst: 25 }], ['Deli sandwich', 9, 5, { hunger: 40 }],
  ['Coffee', 4, 0, { sleep: 12, thirst: 10 }], ['Energy drink', 7, 0, { sleep: 22, thirst: 15 }]];
const fills = f => { const n = Math.min(100, (f.hunger || 0) + (f.thirst || 0)); return [f.booze && (f.booze > 1 ? 'strong drink' : 'alcoholic'), n && `nourishment +${n}`, f.sleep && `energy +${f.sleep}`].filter(Boolean).join(', '); };
const eat = ([n, c, hp, f]) => ({ name: n, quiet: !!f.booze, desc: `${fills(f)}${hp ? `, health +${hp}` : ''}`, price: c, act: () => { if (pay(c)) { heal(hp); G.body.feed(f); if (f.booze) G.body.drink(f.booze); else g().toast(f.thirst > f.hunger || !f.hunger ? 'Refreshing' : 'Delicious'); } } });
S.eat = (f) => eat(f);   // street carts (js/life.js)
// a first aid kit: some health back, and it bandages bleeding (bones and concussions need a doctor)
const KIT = () => ({ name: 'First aid kit', desc: 'Health +50 and stops bleeding', price: 90, act: () => { if (pay(90)) { heal(50); if (G.body.inj.bleed) { G.body.heal('bleed'); g().toast('Bandaged up'); } } } });

const g = () => G.game;
const heal = (n) => { const p = G.player; p.health = Math.min(G.body.maxHealth(), p.health + n); };
const pay = (cost) => { if (g().money < cost) { g().toast('Insufficient funds'); G.audio.sfx('fail'); return false; } g().addMoney(-cost); G.audio.sfx('cash'); return true; };

// item rows: { name, desc, price (number or label), act, danger, off }
const items = (pl) => {
  const G2 = g(), p = G.player, out = [], night = G.tod.isNight();
  if (S.custom[pl.type]) S.custom[pl.type](pl, out);   // place types other modules add (js/heist.js)
  if (pl.type === 'clothes') S.OUTFITS.forEach((o, i) => {
    const own = G2.outfits.includes(i);
    out.push({ name: o.name, desc: own ? (G2.outfit === i ? 'Wearing it' : 'In your closet') : 'New outfit · trying it on', price: own ? 'Wear' : o.price, off: G2.outfit === i, fit: o,
      act: () => { if (!own && !pay(o.price)) return; if (!own) G2.outfits.push(i); G2.outfit = i; A.dress(p.m, o); g().toast(`Looking sharp in ${o.name}`); } });
  });
  if (pl.type === 'bar') BAR.forEach(f => out.push(eat(f)));
  if (pl.type === 'food') {
    FOOD.forEach(f => out.push(eat(f)));
    bizRow(pl, out);
  }
  if (pl.type === 'store') {
    SNACKS.forEach(f => out.push(eat(f)));
    out.push(KIT());
    out.push({ name: 'Rob the register', desc: night ? 'Quiet at night: smaller alarm' : 'The clerk will call the cops', price: 'Rob', danger: true, act: () => { S.close(); G.crime.start(pl); } });
  }
  if (pl.type === 'guns') {
    // every gun on the wall, then ammo for the ones you own
    const Wp = G.weapon;
    for (const gun of Wp.GUNS) {
      const has = Wp.has(gun.id);
      out.push({ name: gun.name, desc: has ? `Yours · ${Wp.rounds(gun.id)} rounds` : `${gun.desc} · comes with ${gun.box[0]} rounds`, price: has ? 'Owned' : gun.price, off: has,
        act: () => { if (has || !pay(gun.price)) return; Wp.give(gun.id); S.close(); g().big(gun.name, 'Q to draw it · 1-9 or X to switch guns · click the game, then hold the mouse button to fire'); } });
    }
    for (const gun of Wp.owned()) out.push({ name: `${gun.name} ammo`, desc: `${gun.box[0]} rounds · you have ${Wp.rounds(gun.id)}`, price: gun.box[1], act: () => { if (pay(gun.box[1])) Wp.addAmmo(gun.id, gun.box[0]); } });
    out.push(KIT());
  }
  if (pl.type === 'arcade') {
    for (const [k, gm] of Object.entries(G.arcade.GAMES)) {
      const best = (G2.arcade && G2.arcade[k]) || 0;
      out.push({ name: gm.name, desc: `${gm.desc} · Best ${best} · ${gm.target}+ wins ${G.fmt(gm.prize)}`, price: 'Play $5', act: () => { if (!pay(5)) return; S.close(); G.arcade.start(k); } });
    }
  }
  if (pl.type === 'bank') {
    const hr = G.heist && G.heist.vaultRow(pl); if (hr) out.push(hr); else
    out.push({ name: 'Crack the vault', desc: night ? 'After hours: slower to crack, alarm trips at the end, bigger haul' : 'Alarm goes off right away. Stay inside until it opens', price: 'Rob', danger: true, act: () => { S.close(); G.crime.start(pl); } });
  }
  if (pl.type === 'cars') CARS.filter(([t]) => !pl.only || t === pl.only).forEach(([t, c]) => {
    const d = V.TYPES[t];
    out.push({ name: d.name, desc: `Top speed ${Math.round(d.top * 2.237)} mph. Delivered to the curb, yours to keep`, price: c, act: () => {
      if (!pay(c)) return;
      const sp = pl.spawn, color = G.pick(d.colors);
      if (S.mine && V.list.includes(S.mine) && S.mine !== p.car) V.remove(S.mine);
      const car = V.spawn(t, sp.x, sp.z, sp.h, { color }); car.parked = true; car.mine = true; S.mine = car;
      G2.personal = { type: t, color }; S.close(); g().big('New ride!', `Your ${d.name} is waiting at the curb`);
    } });
  });
  if (pl.type === 'mods') {
    if (!p.car) out.push({ name: 'Bring a car', desc: 'Drive into the garage to tune it up', price: '', off: true, act: () => {} });
    else {
      MODS.forEach(m => {
        const lv = G2.up[m.id] || 0, max = m.cost.length, c = m.cost[lv];
        out.push({ name: `${m.name}${max > 1 ? ` (level ${Math.min(lv + 1, max)} of ${max})` : ''}`, desc: lv >= max ? 'Fully upgraded' : m.desc, price: lv >= max ? 'Owned' : c, off: lv >= max,
          act: () => { if (lv < max && pay(c)) { G2.up[m.id] = lv + 1; g().toast(`${m.name} installed`); } } });
      });
      const dented = p.car.dent && (p.car.dent.f || p.car.dent.b || p.car.dent.s) || (p.car.parts && p.car.parts.glass.some(q => q.broken));
      out.push({ name: 'Repair', desc: `Condition ${Math.round(p.car.health)}%${dented ? ', dents and broken glass' : ''}`, price: 60, off: p.car.health >= 100 && !dented, act: () => { if (pay(60)) { p.car.health = 100; p.car.burn = 0; if (V.fix) V.fix(p.car); } } });
    }
  }
  if (pl.type === 'home') {
    if (!G2.owned[pl.name]) out.push({ name: `Buy ${pl.name}`, desc: pl.motel ? 'A room of your own: sleep here to skip time and heal, stash loot, your car parks out front' : 'Safehouse: stash loot here, sleep to skip time and heal, your own car parks out front', price: pl.price, act: () => { if (pay(pl.price)) { G2.owned[pl.name] = true; g().big(pl.motel ? 'Room 7 is yours' : 'Home sweet home', pl.motel ? 'Sea Breeze Motel · sleep here any time' : pl.name + ' is yours'); } } });
    else [['Sleep until morning', 7], ['Sleep until evening', 19], ['Sleep until midnight', 0]].forEach(([n, h]) => out.push({ name: n, desc: 'Full health, heat cleared', price: 'Sleep', act: () => { if (g().heat) { g().toast('Lose the cops first'); return; } const hrs = (h - G.tod.hour + 24) % 24 || 24; G.tod.set(h); heal(100); G.body.slept(hrs); S.close(); g().big('Rise and shine', G.tod.clock()); } }));
  }
  if (pl.type === 'court') {   // the cashier on the courthouse steps: pay off a fine you couldn't cover
    const C = G.body.court;
    if (C.debt > 0) out.push({ name: C.late ? 'Pay your overdue fine' : 'Pay your court fine', desc: C.late ? 'Collectors take half of your income until it is paid' : `Due by the end of Day ${C.debtDue}`, price: 'Pay ' + G.fmt(Math.min(C.debt, Math.max(0, g().money))) + ' of ' + G.fmt(C.debt), act: () => G.body.payBack(C) });
    else out.push({ name: 'Nothing owed', desc: 'Your slate with the court is clean', price: '', off: true, act: () => {} });
  }
  if (pl.type === 'hospital') {
    // Mercy General: treatment isn't cheap
    const Bd = G.body, ks = Object.keys(Bd.inj);
    // short of cash? Mercy General treats you anyway: pay what you have and owe the rest plus 50% by the end of the next day
    const charge = c => Bd.charge(c);
    if (Bd.debt > 0) out.push({ name: Bd.late ? 'Pay your overdue bill' : 'Pay back your bill', desc: Bd.late ? 'Collectors take half of your income until it is paid' : `Due by the end of Day ${Bd.debtDue}`, price: 'Pay ' + G.fmt(Math.min(Bd.debt, Math.max(0, g().money))) + ' of ' + G.fmt(Bd.debt), act: () => Bd.payBack() });
    ks.forEach(k => { const I = Bd.INJURIES[k]; out.push({ name: `Treat: ${I.name}`, desc: I.effect, price: I.cost, credit: true, act: () => { if (charge(I.cost)) { Bd.heal(k); g().toast(`${I.name} treated`); } } }); });
    if (ks.length > 1) out.push({ name: 'Treat everything', desc: ks.map(k => Bd.INJURIES[k].name).join(', '), price: Bd.treatCost(), credit: true, act: () => { const c = Bd.treatCost(); if (charge(c)) { ks.forEach(k => Bd.heal(k)); g().big('All patched up', 'Back on your feet'); } } });
    if (!ks.length) out.push({ name: 'No injuries', desc: 'The doctor gives you a clean bill of health', price: '', off: true, act: () => {} });
    out.push({ name: 'Check-up and stitches', desc: 'Full health', price: 600, credit: true, off: p.health >= Bd.maxHealth(), act: () => { if (charge(600)) heal(100); } });
    out.push({ name: 'Overnight stay', desc: 'Full health, fed and rested, out at 7 AM (lose the cops first)', price: 1800, credit: true, act: () => {
      if (g().heat) { g().toast('Lose the cops first'); return; }
      if (!charge(1800)) return; const hrs = (7 - G.tod.hour + 24) % 24 || 24; G.tod.set(7); heal(100); Bd.slept(hrs); Bd.feed({ hunger: 100, thirst: 100 }); S.close(); g().big('Discharged', G.tod.clock()); } });
    out.push({ name: 'Hospital cafeteria', desc: 'nourishment +100', price: 35, credit: true, act: () => { if (charge(35)) Bd.feed({ hunger: 50, thirst: 50 }); } });
  }
  if (pl.type === 'biz') {
    bizRow(pl, out);
    if (G2.owned[pl.name] && p.car) out.push({ name: 'Free wash and repair', desc: 'Perk of the owner', price: 'Free', act: () => { p.car.health = 100; p.car.burn = 0; g().toast('Squeaky clean'); } });
  }
  return out;
};
const bizRow = (pl, out) => {
  if (g().owned[pl.name]) out.push({ name: 'You own this business', desc: `Pays you ${G.fmt(pl.income)} every midnight`, price: 'Owned', off: true, act: () => {} });
  else out.push({ name: `Buy ${pl.name}`, desc: `Earns ${G.fmt(pl.income)} every day at midnight`, price: pl.price, act: () => { if (pay(pl.price)) { g().owned[pl.name] = true; g().big('Business owner', `${pl.name} now pays you daily`); } } });
};

// focus the first button without trying that outfit on (only the player's own pointing and arrow keys do)
const focusFirst = () => { const f = $('shopL').querySelector('button:not(:disabled)'); if (f) { S.quiet = true; f.focus(); S.quiet = false; } };
// anything with a price goes through checkout first
const pick = (r) => { if (typeof r.price === 'number' && r.price > 0) { S.checkout = r; render(); focusFirst(); } else { r.act(); if (S.open) render(); g().save(); } };
const buy = () => {
  const r = S.checkout; if (!r) return;
  if (g().money < r.price && !(r.credit && G.body.canCredit())) { g().toast(r.credit ? 'Pay your overdue hospital bill first' : 'Insufficient funds'); G.audio.sfx('fail'); return; }
  S.checkout = null; const before = g().money; r.act();
  if (g().money < before && !r.quiet) g().toast(`Purchased: ${r.name}`);   // drinks say their own piece
  if (S.open) { render(); focusFirst(); } g().save();
};
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const renderCheckout = (r) => {
  const list = $('shopL'), cash = g().money, short = r.price - cash;
  const box = el('div', 'checkout');
  box.append(el('h3', null, 'Checkout'), el('div', 'co-name', r.name), el('small', null, G.padText(r.desc)));
  const line = (a, b, cls) => { const d = el('div', 'co-line' + (cls ? ' ' + cls : '')); d.append(el('span', null, a), el('b', null, b)); return d; };
  box.append(line('Price', G.fmt(r.price)), line('Your cash', G.fmt(cash)));
  const credit = short > 0 && r.credit && G.body.canCredit(), Bd = G.body, due = Bd.debt > 0 ? Bd.debtDue : G.tod.day + 1;
  if (credit) { box.append(line('On credit', `owe ${G.fmt(Math.round(short * G.body.RATE))} (the ${G.fmt(short)} short plus 50%)`, 'bad'), line('Pay back by', `the end of Day ${due}`, 'total')); }
  else if (short > 0) box.append(line('Insufficient funds', r.credit ? 'pay your overdue hospital bill first' : `need ${G.fmt(short)} more`, 'bad'));
  else box.append(line('After purchase', G.fmt(cash - r.price), 'total'));
  const ok = el('button', 'co-buy', credit ? `Confirm · pay ${G.fmt(Math.max(0, cash))} now, owe ${G.fmt(Math.round(short * G.body.RATE))}` : short > 0 ? 'Insufficient funds' : `Confirm purchase · ${G.fmt(r.price)}`); ok.disabled = short > 0 && !credit; ok.onclick = buy;
  const back = el('button', 'co-back', 'Back'); back.onclick = () => { S.checkout = null; render(); };
  box.append(ok, back); list.appendChild(box);
};
// the fitting room (Threads): the outfit you point at in the list goes on you, and the camera faces you
const tryOn = (o) => { if (S.fitting && o) A.dress(G.player.m, o); };
const render = () => {
  const pl = S.open, rows = items(pl);
  $('shopT').textContent = pl.name;
  $('shopS').textContent = `Cash ${G.fmt(g().money)}${G.crime.loot ? ` · Loot ${G.fmt(G.crime.loot)}` : ''}`;
  const list = $('shopL'); list.textContent = '';
  if (S.checkout) { if (S.checkout.fit) tryOn(S.checkout.fit); renderCheckout(S.checkout); S.rows = []; return; }
  if (S.fitting) tryOn(S.OUTFITS[g().outfit] || S.OUTFITS[0]);   // back to what you're wearing until you point at another
  rows.forEach((r, i) => {
    const b = document.createElement('button'); b.className = 'item' + (r.danger ? ' danger' : ''); b.disabled = !!r.off;
    const t = document.createElement('span'); t.textContent = `${i + 1}. ${r.name}`; const sm = document.createElement('small'); sm.textContent = G.padText(r.desc); t.appendChild(sm);
    const pr = document.createElement('b'); pr.textContent = typeof r.price === 'number' ? G.fmt(r.price) : r.price;
    b.append(t, pr); b.onclick = () => pick(r);
    if (r.fit) { b.onfocus = () => { if (!S.quiet) tryOn(r.fit); }; b.onmouseenter = () => tryOn(r.fit); }
    list.appendChild(b);
  });
  S.rows = rows;
};
S.openPlace = (pl) => {
  S.open = pl; S.checkout = null; g().paused = true; try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {}
  S.fitting = pl.type === 'clothes' && !G.player.car && !!G.boutique.mirror; if (S.fitting) G.boutique.fitStart();
  $('shop').classList.toggle('fit', S.fitting); document.body.classList.toggle('fitting', S.fitting); $('shop').style.display = 'grid'; render();
  focusFirst();
};
S.back = () => { if (S.checkout) { S.checkout = null; render(); focusFirst(); } else S.close(); };
S.close = () => {
  if (!S.open) return; S.open = null; S.checkout = null; $('shop').style.display = 'none';
  if (S.fitting) { S.fitting = false; document.body.classList.remove('fitting'); A.dress(G.player.m, S.OUTFITS[g().outfit] || S.OUTFITS[0]); G.boutique.fitEnd(); }   // change back unless you bought it
  g().paused = false; g().resume();
};
S.key = (code) => {
  if (S.checkout) { if (code === 'Enter' || code === 'NumpadEnter' || code === 'KeyY') { if (document.activeElement && document.activeElement.classList.contains('co-back')) return; buy(); } }
  const n = parseInt(code.replace('Digit', ''), 10);
  if (!S.checkout && n >= 1 && n <= 9 && S.rows[n - 1] && !S.rows[n - 1].off) pick(S.rows[n - 1]);
  if (code === 'ArrowDown' || code === 'ArrowUp') {
    const bs = [...$('shopL').querySelectorAll('button:not(:disabled)')], i = bs.indexOf(document.activeElement);
    const nx = bs[(i + (code === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length]; nx && nx.focus();
  }
};
$('shopX').onclick = () => S.close();
// pointer off the list: show the outfit of the row with focus, or what you're wearing
$('shopL').onmouseleave = () => { if (!S.fitting || S.checkout) return; const r = S.rows[[...$('shopL').children].indexOf(document.activeElement)]; tryOn(r && r.fit || S.OUTFITS[g().outfit] || S.OUTFITS[0]); };
// nearest place the player can use right now
S.near = () => {
  const p = G.player, px = p.car ? p.car.x : p.x, pz = p.car ? p.car.z : p.z;
  for (const pl of W.places) {
    if (pl.type === 'arcade' || pl.noNear) continue; // walk in through the door instead (noNear: a map pin only)
    const r = pl.type === 'mods' ? 6 : pl.r + 1;
    if (G.d2(px, pz, pl.x, pl.z) > r * r) continue;
    if (p.car && pl.type !== 'mods' && pl.type !== 'biz') continue;
    if (pl.type === 'court' && !G.body.court.debt) continue;
    if (pl.type === 'mods' && (!p.car || (G.game.job && G.game.job.def.kind === 'collect'))) continue; // tuning needs a car; and a car for a Dex job is a delivery
    return pl;
  }
  return null;
};
S.label = (pl) => pl.label || (pl.only ? 'buy' : ({ bank: 'rob the bank', store: 'shop or rob', clothes: 'buy clothes', cars: 'buy a car', mods: 'upgrade your ride', food: 'grab food', hospital: 'see a doctor', court: 'pay your court fine', home: G.game.owned[pl.name] ? 'sleep' : 'view the property', biz: 'view the business', guns: 'buy a gun', arcade: 'play games', bar: 'order at the bar', vendor: 'buy a snack' }[pl.type]));
S.spawnPersonal = () => {
  const pc = g().personal; if (!pc || (S.mine && V.list.includes(S.mine))) return;
  const home = W.places.find(p => p.type === 'home' && g().owned[p.name]) || W.specials.garage;
  const c = V.spawn(pc.type, home.x + 7, home.z + 9, Math.PI / 2, { color: pc.color }); c.parked = true; c.mine = true; S.mine = c;
};
})();
