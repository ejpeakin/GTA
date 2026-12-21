// Great Thief Adventure — game controllers (PS5 DualSense, and any controller the browser maps the standard way).
// The left stick and triggers drive with analog control, the right stick turns the camera, and the buttons press
// the same keys the keyboard does, so everything that works on a keyboard works on a controller. In menus, cards and
// shops the D-pad (or the left stick) moves a highlight and Cross picks; Circle backs out.
'use strict';
(() => {
const P = G.pad = { on: false, active: false, lx: 0, ly: 0, rx: 0, ry: 0, l2: 0, r2: 0, fire: false };
const $ = id => document.getElementById(id);
// standard mapping: 0 Cross, 1 Circle, 2 Square, 3 Triangle, 4 L1, 5 R1, 6 L2, 7 R2, 8 Create, 9 Options, 10 L3, 11 R3,
// 12-15 D-pad up / down / left / right, 16 PS, 17 touchpad
const B = { X: 0, O: 1, SQ: 2, TRI: 3, L1: 4, R1: 5, L2: 6, R2: 7, CREATE: 8, OPT: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15, PAD: 17 };
const DZ = 0.18;
const dz = v => Math.abs(v) < DZ ? 0 : (v - Math.sign(v) * DZ) / (1 - DZ);

// the keys the controller is holding down right now (sent as real key events, so every key handler sees them)
const held = {};
const key = (code, down) => {
  if (!!held[code] === down) return; held[code] = down;
  dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code, bubbles: true }));
};
const release = () => { for (const c in held) key(c, false); };

// ---------- menus, cards and shops: a highlight you move with the D-pad ----------
const vis = el => el && el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden';
const overlay = () => {
  for (const [id, on] of [['scard', e => e.classList.contains('on')], ['court', e => e.classList.contains('on')], ['stop', e => e.classList.contains('on')],
    ['shop', e => e.style.display === 'grid'], ['pause', e => e.style.display === 'grid'], ['errbox', e => e.style.display === 'block' || e.style.display === 'grid']]) {
    const e = $(id); if (e && on(e)) return e;
  }
  return null;
};
let sel = null;
const buttons = root => [...root.querySelectorAll('button')].filter(b => vis(b) && !b.disabled);
const highlight = (b) => { if (sel && sel !== b) sel.classList.remove('padsel'); sel = b; if (b) { b.classList.add('padsel'); b.scrollIntoView({ block: 'nearest' }); } };
const moveSel = (root, d) => {
  const bs = buttons(root); if (!bs.length) return;
  const i = bs.indexOf(sel); highlight(bs[i < 0 ? 0 : (i + d + bs.length) % bs.length]);
};

// ---------- reading the controller ----------
let prev = [], rep = 0, last = 0, shakeWas = 0;
const poll = (now) => {
  requestAnimationFrame(poll);
  const dt = Math.min(0.1, (now - last) / 1000 || 0.016); last = now;
  const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
  const gp = pads.find(p => p.connected && p.mapping === 'standard') || pads.find(p => p.connected);
  if (!gp) { if (P.on) { P.on = false; P.active = false; P.fire = false; release(); document.body.classList.remove('pad'); } return; }
  if (!P.on) { P.on = true; document.body.classList.add('pad'); if (G.game && G.game.started) G.game.toast('Controller connected'); }
  const bt = gp.buttons.map(b => b.pressed || b.value > 0.5), was = prev; prev = bt;
  const pr = k => bt[k] && !was[k];          // just pressed
  const val = k => (gp.buttons[k] ? gp.buttons[k].value : 0);
  P.lx = dz(gp.axes[0] || 0); P.ly = dz(gp.axes[1] || 0); P.rx = dz(gp.axes[2] || 0); P.ry = dz(gp.axes[3] || 0);
  P.l2 = val(B.L2); P.r2 = val(B.R2);
  if (bt.some(Boolean) || P.lx || P.ly || P.rx || P.ry) P.active = true;
  const g = G.game, ST = G.story || {};

  // the title screen: up / down through the menu, Cross picks
  if (g && !g.started) {
    P.fire = false; release();
    const stick = P.ly < -0.6 ? -1 : P.ly > 0.6 ? 1 : 0;
    rep -= dt; const dir = pr(B.UP) ? -1 : pr(B.DOWN) ? 1 : stick && rep <= 0 ? stick : 0;
    if (dir) { rep = 0.28; key(dir < 0 ? 'ArrowUp' : 'ArrowDown', true); key(dir < 0 ? 'ArrowUp' : 'ArrowDown', false); }
    if (!stick) rep = 0;
    if (pr(B.X) || pr(B.OPT)) { const b = document.querySelector('#menu button.sel') || $('play'); if (b) b.click(); }
    if (pr(B.O)) document.querySelectorAll('#title .panel.on').forEach(p => p.classList.remove('on'));
    const pn = document.querySelector('#title .panel.on'); if (pn && P.ry) pn.scrollTop += P.ry * 700 * dt;   // the right stick scrolls a long panel
    return;
  }
  // the arcade cabinet: the stick and D-pad are the arrow keys, Cross is Space (Enter for another go), Circle leaves
  if (G.arcade && G.arcade.open) {
    P.fire = false;
    key('ArrowLeft', bt[B.LEFT] || P.lx < -0.5); key('ArrowRight', bt[B.RIGHT] || P.lx > 0.5);
    key('ArrowUp', bt[B.UP] || P.ly < -0.5); key('ArrowDown', bt[B.DOWN] || P.ly > 0.5);
    key('Space', bt[B.X]); if (pr(B.X)) { key('Enter', true); key('Enter', false); }
    if (pr(B.O) || pr(B.OPT)) { key('Escape', true); key('Escape', false); }
    return;
  }
  // a card, a dialog, a shop or the pause menu: move the highlight, Cross presses it
  const ov = overlay();
  if (ov) {
    P.fire = false; release();
    if (!sel || !ov.contains(sel) || !vis(sel)) highlight(buttons(ov)[0] || null);
    const stick = P.ly < -0.6 || P.lx < -0.6 ? -1 : P.ly > 0.6 || P.lx > 0.6 ? 1 : 0;
    rep -= dt; const dir = pr(B.UP) || pr(B.LEFT) ? -1 : pr(B.DOWN) || pr(B.RIGHT) ? 1 : stick && rep <= 0 ? stick : 0;
    if (dir) { rep = 0.28; moveSel(ov, dir); }
    if (!stick) rep = 0;
    if (pr(B.X) && sel) sel.click();
    if (pr(B.O) || (pr(B.OPT) && ov.id === 'pause')) {   // back out: close the shop, leave the pause menu
      const x = ov.id === 'shop' ? $('shopX') : ov.id === 'pause' ? $('resume') : null; if (x) x.click();
    }
    return;
  }
  if (sel) highlight(null);
  // a conversation or the finale: Cross (or Triangle) moves it on
  if (ST.talking || ST.cine) {
    P.fire = false; release();
    if (pr(B.X) || pr(B.TRI)) { key('Enter', true); key('Enter', false); }
    if (pr(B.OPT)) { key('KeyP', true); key('KeyP', false); }
    return;
  }
  // ---------- playing ----------
  const car = G.player && G.player.car;
  key('ShiftLeft', bt[B.X]);                    // Cross: sprint on foot, nitro in a car (dive in the plane)
  key('Space', bt[B.SQ] || bt[B.R1]);           // Square: jump; R1 (or Square) in a car: handbrake (climb in the plane)
  key('KeyE', bt[B.TRI]);                       // Triangle: get in or out; hold it to shop or rob
  key('KeyQ', bt[B.O]);                         // Circle: draw or holster your gun
  key('KeyX', bt[B.L1]);                        // L1: next gun
  key('KeyH', bt[B.L3]);                        // L3: horn
  key('KeyY', bt[B.UP]); key('KeyN', bt[B.DOWN]); // D-pad up / down: take or turn down a job text
  key('KeyR', bt[B.RIGHT]);                     // D-pad right: change the radio station
  key('KeyM', bt[B.CREATE] || bt[B.PAD]);       // Create or the touchpad: the city map
  key('KeyP', bt[B.OPT]);                       // Options: pause
  P.fire = !car && P.r2 > 0.35;                 // R2 on foot: shoot (in a car it's the gas)
  // rumble with crashes, blasts and bites
  const sh = G.shake || 0;
  if (sh > shakeWas + 0.12 && gp.vibrationActuator && gp.vibrationActuator.playEffect) {
    try { gp.vibrationActuator.playEffect('dual-rumble', { duration: 120 + sh * 260, strongMagnitude: Math.min(1, sh * 1.2), weakMagnitude: Math.min(1, sh) }); } catch (e) {}
  }
  shakeWas = sh;
};
// on-screen prompts name the controller's buttons while you're using one
G.padText = t => !P.on || !P.active || !t ? t : t.replace(/<b>E<\/b>/g, '<b>△</b>').replace(/<kbd>E<\/kbd>/g, '<kbd>△</kbd>').replace(/<kbd>Space<\/kbd>/g, '<kbd>□</kbd>')
  .replace(/\b(Tap|Hold|hold|tap|Press|press) E\b/g, '$1 △').replace(/\bE to\b/g, '△ to');
addEventListener('gamepadconnected', () => { P.on = false; });   // say hello on the next poll
requestAnimationFrame(poll);
})();
