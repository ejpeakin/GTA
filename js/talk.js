// Great Thief Adventure — what the officer hears when you type your side of the story (traffic stops and arrests, js/game.js).
// Reads tone (polite, rude, shouting, threats), excuses that fit the charges, owning up, lying, claiming the car, and bribes.
(() => {
const W = {
  polite: ['sorry', 'apolog', 'please', 'officer', ' sir ', ' maam ', "ma'am", 'thank', 'respect', 'excuse me', 'understand'],
  own: ['my fault', 'my bad', 'i messed up', 'i was wrong', "i'll pay", 'i will pay', 'pay the fine', 'wont happen again', "won't happen again", 'never again', 'lesson', 'i regret', 'i admit', 'shouldnt have', "shouldn't have"],
  accident: ['accident', 'didnt mean', "didn't mean", 'did not mean', 'didnt see', "didn't see", 'did not see', 'brakes', 'slipped', 'swerv', 'out of nowhere', 'jumped in front', 'ran in front', 'walked into', 'walked in front', 'ran into me', 'lost control', 'by mistake', 'skid', 'didnt notice', "didn't notice"],
  hero: ['emergency', 'hospital', 'saving', 'saved', ' save ', 'rescue', 'helping', ' help ', 'mugger', 'mugging', 'thief', 'robber', 'stole her', 'stole his', 'stole a bag', 'purse', 'bleeding', 'ambulance', 'on fire', 'dying', 'injured', 'heart attack', 'having a baby', 'in labor', 'getaway', 'chasing'],
  defend: ['self defense', 'self-defense', 'defend', 'attacked me', 'he started', 'she started', 'they started', 'swung first', 'shot at me', 'shooting at me', 'tried to kill', 'jumped me', 'came at me', 'tried to rob me', 'protect'],
  mine: ['my car', 'my own car', 'my ride', 'my truck', 'my bike', 'i own it', 'i bought', 'its mine', "it's mine", 'my vehicle'],
  deny: ["wasn't me", 'wasnt me', 'i didnt do', "i didn't do", 'not guilty', 'innocent', 'did nothing', "didn't do anything", 'didnt do anything', 'framed', 'wrong guy', 'wrong person', 'not me'],
  insult: ['stupid', 'idiot', 'dumb', ' pig', 'moron', 'loser', 'shut up', 'screw you', 'hate you', 'make me', 'bite me', 'clown', 'donut', 'fuck', 'shit', 'bitch', 'damn', ' ass ', 'asshole', 'bozo', 'trash', 'noob', 'leave me alone', 'whatever', 'cry about it', 'skill issue'],
  threat: ['kill you', 'shoot you', 'hurt you', 'beat you', 'fight me', 'punch you', 'i have a gun', 'gonna get you', 'smoke you', 'end you', 'you will regret', 'watch your back'],
  bribe: ['bribe', 'look the other way', 'keep the change', 'between us', 'pay you', 'slip you', 'under the table', 'for your trouble', 'make it worth', 'how much to', 'cash for you', 'forget this', 'forget about this'],
};
const has = (t, k) => W[k].some(w => t.includes(w));
// ctx: { kinds: rap-sheet keys, heat, mine: you're in your own car, serious: big crimes, mad: a furious officer }
const hear = (raw, ctx) => {
  const kinds = ctx.kinds || [], ch = (...k) => k.some(x => kinds.includes(x));
  const t = ' ' + raw.toLowerCase().replace(/[^a-z0-9$'\- ]/g, ' ').replace(/\s+/g, ' ') + ' ';
  const words = raw.trim().split(/\s+/).filter(Boolean).length, letters = raw.replace(/[^a-z]/gi, '');
  const weak = ctx.serious ? 0.4 : 1;   // a sob story only goes so far after a bank job
  const r = { d: 0, says: [], tag: 'none', rude: false };
  if (!raw.trim()) { r.d = -0.5; r.tag = 'silent'; r.says.push('Nothing to say? Fine.'); return r; }
  if (has(t, 'threat')) { r.tag = 'threat'; r.says.push('Did you just threaten a police officer?!'); return r; }
  if (has(t, 'bribe') || /\$\s?\d|\d+\s?(dollars|bucks|grand)\b/.test(t)) { r.tag = 'bribe'; return r; }
  if (has(t, 'insult')) { r.d -= 3; r.rude = true; r.tag = 'insult'; r.says.push(G.pick(['Watch your mouth.', 'Real mature.', 'Keep talking like that. See where it gets you.'])); }
  if (letters.length > 8 && letters.replace(/[^A-Z]/g, '').length / letters.length > 0.6) { r.d -= 1; r.says.push('Lower your voice.'); }
  if (has(t, 'polite')) { r.d += ctx.mad ? 0.6 : 1; if (!r.rude) r.says.push(G.pick(['At least you\u2019re being polite.', 'Alright. I\u2019m listening.', 'I appreciate the respect.'])); }
  if (has(t, 'own')) { r.d += 1.5; r.says.push('Owning up to it counts for something.'); }
  if (has(t, 'accident') && ch('ped', 'bump', 'speed', 'cop')) { r.d += 1.5 * weak; r.says.push('An accident, huh?'); if (r.tag === 'none') r.tag = 'accident'; }
  if (has(t, 'hero')) { r.d += (ch('ped', 'shots', 'speed') ? 2 : 1.2) * weak; r.says.push(ch('ped', 'shots') ? G.pick(['You were helping someone? Okay, that changes things.', 'A rescue, huh. Witnesses did mention a thief.']) : G.pick(['An emergency, huh?', 'That\u2019s a good reason to hurry. Not a good reason to drive like that.'])); r.tag = 'hero'; }
  if (has(t, 'defend')) { r.d += (ch('ped', 'shots') ? 1.5 : 0.6) * weak; r.says.push('Self-defense is a serious claim.'); r.tag = 'defend'; }
  if (has(t, 'mine') && ch('steal', 'copcar')) {
    if (ctx.mine) { r.d += 4; r.tag = 'mine'; r.says.push('...Plates check out. It\u2019s registered to you. My mistake.'); }
    else { r.d -= 1.5; r.says.push('The plates say otherwise. That car isn\u2019t yours.'); }
  }
  if (has(t, 'deny')) { r.d += (ctx.heat || 1) >= 3 ? -1 : -0.3; r.says.push(G.pick(['Witnesses say otherwise.', 'Funny, that\u2019s what everybody says.', 'I saw it myself.'])); if (r.tag === 'none') r.tag = 'deny'; }
  if (words >= 8) r.d += 0.5; if (words >= 18) r.d += 0.5;
  if (words <= 2 && r.d <= 0) { r.d -= 0.5; r.says.push('That\u2019s all you\u2019ve got?'); }
  if (!r.says.length) r.says.push(G.pick(['Uh huh.', 'Hm.', 'I\u2019m writing that down.']));
  return r;
};
// the typing box under a police conversation: Enter says it, keys stay out of the game
const box = (parent, onSay) => {
  let f = parent.querySelector('.talkf');
  if (!f) {
    f = document.createElement('form'); f.className = 'talkf';
    f.innerHTML = '<input maxlength="160" autocomplete="off" placeholder="Or type your own answer and press Enter"><button type="submit">Say it</button>';
    for (const ev of ['keydown', 'keyup']) f.firstChild.addEventListener(ev, e => e.stopPropagation());
    parent.appendChild(f);
  }
  const inp = f.firstChild; inp.value = ''; inp.disabled = false; f.lastChild.disabled = false; f.style.display = 'flex';
  f.onsubmit = (e) => { e.preventDefault(); const v = inp.value.trim().slice(0, 160); if (!v) return; inp.disabled = true; f.lastChild.disabled = true; onSay(v); };
  return f;
};
const said = (parent, text) => { let m = parent.querySelector('.me'); if (!m) { m = document.createElement('p'); m.className = 'me'; parent.insertBefore(m, parent.querySelector('.say')); } m.textContent = text ? 'You: \u201c' + text + '\u201d' : ''; m.style.display = text ? 'block' : 'none'; };
G.talk = { hear, box, said, hide: (parent) => { const f = parent.querySelector('.talkf'); if (f) f.style.display = 'none'; } };
})();
