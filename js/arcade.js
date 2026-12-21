// Great Thief Adventure — Pixel Palace arcade: three little cabinet games, $5 a play, beat the target score for a cash prize
'use strict';
(() => {
const AR = G.arcade = { open: false };
const $ = id => document.getElementById(id);
const W = 480, H = 600;
AR.GAMES = {
  serpent: { name: 'Neon Serpent', desc: "Eat the glowing orbs, don't bite your own tail", target: 150, prize: 20, help: 'Arrows / WASD to steer · swipe on touch' },
  drifter: { name: 'Star Drifter', desc: 'Blast the falling rocks before they reach you', target: 300, prize: 30, help: 'Arrows / A D to move · Space to fire · drag on touch' },
  pool: { name: 'Pool', desc: 'Sink the balls in 10 shots. Scratch and you lose 10', target: 50, prize: 25, help: 'Aim: mouse or ← → · Shoot: hold click or Space, let go', place: 'table' },
  smash: { name: 'Wall Smash', desc: 'Bounce the ball and break every brick', target: 400, prize: 40, help: 'Arrows / A D to move · Space to launch · drag on touch' },
};
let cv, g, key, st, raf = 0, last = 0, ptr = { x: null, down: false, sx: 0, sy: 0, swipe: null };
const rand = (a, b) => a + Math.random() * (b - a);
const L = () => G.down('ArrowLeft', 'KeyA') || ptr.dir === 'l', R = () => G.down('ArrowRight', 'KeyD') || ptr.dir === 'r';
const beep = (f, d = 0.06, type = 'square', v = 0.06) => G.audio.on && G.audio.tone(f, d, type, v);
const glow = (c, b = 14) => { g.shadowColor = c; g.shadowBlur = b; };

// ---------- Neon Serpent ----------
const serpent = {
  init() {
    st.cell = 24; st.cols = 20; st.rows = 23; st.top = 48;
    st.snake = [{ x: 9, y: 11 }, { x: 8, y: 11 }, { x: 7, y: 11 }]; st.dir = { x: 1, y: 0 }; st.next = st.dir; st.t = 0; st.speed = 0.13; st.orb = this.spot();
  },
  spot() { for (;;) { const p = { x: Math.floor(rand(0, st.cols)), y: Math.floor(rand(0, st.rows)) }; if (!st.snake.some(s => s.x === p.x && s.y === p.y)) return p; } },
  update(dt) {
    const d = st.dir, want = G.down('ArrowLeft', 'KeyA') || ptr.swipe === 'l' ? { x: -1, y: 0 } : G.down('ArrowRight', 'KeyD') || ptr.swipe === 'r' ? { x: 1, y: 0 } : G.down('ArrowUp', 'KeyW') || ptr.swipe === 'u' ? { x: 0, y: -1 } : G.down('ArrowDown', 'KeyS') || ptr.swipe === 'd' ? { x: 0, y: 1 } : null;
    ptr.swipe = null;
    if (want && (want.x !== -d.x || want.y !== -d.y)) st.next = want;
    st.t += dt;
    while (st.t >= st.speed && !st.over) {
      st.t -= st.speed; st.dir = st.next;
      const h = { x: st.snake[0].x + st.dir.x, y: st.snake[0].y + st.dir.y };
      if (h.x < 0 || h.y < 0 || h.x >= st.cols || h.y >= st.rows || st.snake.some(s => s.x === h.x && s.y === h.y)) { end(); return; }
      st.snake.unshift(h);
      if (h.x === st.orb.x && h.y === st.orb.y) { st.score += 10; st.speed = Math.max(0.055, st.speed * 0.95); st.orb = this.spot(); beep(880); beep(1320, 0.05, 'square', 0.04); }
      else st.snake.pop();
    }
  },
  draw() {
    const c = st.cell, ox = (W - st.cols * c) / 2, oy = st.top;
    g.strokeStyle = '#2a1f4a'; g.lineWidth = 1;
    for (let i = 0; i <= st.cols; i++) { g.beginPath(); g.moveTo(ox + i * c, oy); g.lineTo(ox + i * c, oy + st.rows * c); g.stroke(); }
    for (let j = 0; j <= st.rows; j++) { g.beginPath(); g.moveTo(ox, oy + j * c); g.lineTo(ox + st.cols * c, oy + j * c); g.stroke(); }
    g.strokeStyle = '#ff2fd6'; g.lineWidth = 3; glow('#ff2fd6'); g.strokeRect(ox, oy, st.cols * c, st.rows * c);
    const pulse = 0.6 + Math.sin(performance.now() / 150) * 0.25;
    g.fillStyle = '#ffe66d'; glow('#ffe66d', 22); g.beginPath(); g.arc(ox + (st.orb.x + 0.5) * c, oy + (st.orb.y + 0.5) * c, c * 0.32 * (0.8 + pulse * 0.3), 0, 7); g.fill();
    st.snake.forEach((s, i) => { const k = 1 - i / (st.snake.length + 4); g.fillStyle = `rgba(57,255,${Math.round(140 + 100 * k)},${0.5 + k * 0.5})`; glow('#39ff9c', i ? 8 : 20); g.fillRect(ox + s.x * c + 2, oy + s.y * c + 2, c - 4, c - 4); });
    g.shadowBlur = 0;
  },
};

// ---------- Star Drifter ----------
const drifter = {
  init() { st.ship = { x: W / 2, y: H - 50 }; st.shots = []; st.rocks = []; st.spawn = 0.6; st.cool = 0; st.lives = 3; st.hurt = 0; st.stars = [...Array(60)].map(() => ({ x: rand(0, W), y: rand(0, H), v: rand(20, 90) })); },
  update(dt) {
    const s = st.ship, sp = 330;
    if (ptr.x != null && ptr.down) s.x += G.clamp(ptr.x - s.x, -sp * dt * 1.5, sp * dt * 1.5); else s.x += ((R() ? 1 : 0) - (L() ? 1 : 0)) * sp * dt;
    s.x = G.clamp(s.x, 20, W - 20);
    st.cool -= dt; st.hurt -= dt;
    if ((G.down('Space', 'ArrowUp', 'KeyW') || ptr.down || ptr.tap) && st.cool <= 0) { ptr.tap = false; st.shots.push({ x: s.x, y: s.y - 18 }); st.cool = 0.2; beep(1400, 0.03, 'square', 0.03); }
    for (const b of st.shots) b.y -= 560 * dt;
    st.shots = st.shots.filter(b => b.y > -10 && !b.hit);
    st.spawn -= dt;
    if (st.spawn <= 0) { st.spawn = Math.max(0.32, 1.05 - st.score / 1400); const r = rand(12, 28); st.rocks.push({ x: rand(r, W - r), y: -r, r, vy: rand(80, 150) + st.score * 0.18, vx: rand(-30, 30), a: 0, va: rand(-2, 2), pts: [...Array(8)].map(() => rand(0.75, 1.15)) }); }
    for (const k of st.rocks) {
      k.y += k.vy * dt; k.x += k.vx * dt; k.a += k.va * dt;
      if (k.x < k.r || k.x > W - k.r) k.vx *= -1;
      for (const b of st.shots) if (!b.hit && Math.hypot(b.x - k.x, b.y - k.y) < k.r + 3) { b.hit = true; k.dead = true; st.score += k.r > 20 ? 10 : 15; beep(220, 0.08, 'sawtooth', 0.05); }
      if (!k.dead && (k.y > H + k.r || Math.hypot(k.x - s.x, k.y - s.y) < k.r + 12)) { k.dead = true; st.lives--; st.hurt = 0.4; beep(110, 0.25, 'sawtooth', 0.08); if (st.lives <= 0) { end(); return; } }
    }
    st.rocks = st.rocks.filter(k => !k.dead);
    for (const p of st.stars) { p.y += p.v * dt; if (p.y > H) { p.y = 0; p.x = rand(0, W); } }
  },
  draw() {
    g.fillStyle = '#ffffff'; for (const p of st.stars) g.fillRect(p.x, p.y, p.v > 60 ? 2 : 1, p.v > 60 ? 2 : 1);
    g.strokeStyle = '#ff2fd6'; g.lineWidth = 2.5; glow('#ff2fd6');
    for (const k of st.rocks) { g.beginPath(); k.pts.forEach((m, i) => { const a = k.a + i / k.pts.length * 6.283, x = k.x + Math.cos(a) * k.r * m, y = k.y + Math.sin(a) * k.r * m; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.stroke(); }
    g.fillStyle = '#ffe66d'; glow('#ffe66d'); for (const b of st.shots) g.fillRect(b.x - 2, b.y - 8, 4, 12);
    const s = st.ship; if (st.hurt <= 0 || Math.floor(st.hurt * 20) % 2) { g.strokeStyle = '#2ff3ff'; glow('#2ff3ff', 18); g.beginPath(); g.moveTo(s.x, s.y - 18); g.lineTo(s.x + 15, s.y + 14); g.lineTo(s.x, s.y + 6); g.lineTo(s.x - 15, s.y + 14); g.closePath(); g.stroke(); }
    g.shadowBlur = 0; lives();
  },
};

// ---------- Wall Smash ----------
const smash = {
  wall() { st.bricks = []; const cols = ['#ff2fd6', '#ff7a45', '#ffe66d', '#39ff9c', '#2ff3ff', '#9b6bff']; for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) st.bricks.push({ x: 24 + c * 55, y: 80 + r * 24, w: 51, h: 18, col: cols[r] }); },
  init() { st.pad = { x: W / 2, w: 86, y: H - 40 }; st.lives = 3; st.speed = 330; this.wall(); this.stick(); },
  stick() { st.ball = { x: st.pad.x, y: st.pad.y - 12, vx: 0, vy: 0, stuck: true }; },
  update(dt) {
    const p = st.pad, b = st.ball, sp = 420;
    if (ptr.x != null && ptr.down) p.x += G.clamp(ptr.x - p.x, -sp * dt * 1.6, sp * dt * 1.6); else p.x += ((R() ? 1 : 0) - (L() ? 1 : 0)) * sp * dt;
    p.x = G.clamp(p.x, p.w / 2 + 8, W - p.w / 2 - 8);
    if (b.stuck) { b.x = p.x; b.y = p.y - 12; if (G.down('Space', 'ArrowUp', 'KeyW') || ptr.tap) { b.stuck = false; const a = rand(-0.5, 0.5); b.vx = Math.sin(a) * st.speed; b.vy = -Math.cos(a) * st.speed; } ptr.tap = false; return; }
    const steps = 3;
    for (let n = 0; n < steps; n++) {
      b.x += b.vx * dt / steps; b.y += b.vy * dt / steps;
      if (b.x < 14) { b.x = 14; b.vx = Math.abs(b.vx); beep(660, 0.03); } if (b.x > W - 14) { b.x = W - 14; b.vx = -Math.abs(b.vx); beep(660, 0.03); }
      if (b.y < 56) { b.y = 56; b.vy = Math.abs(b.vy); beep(660, 0.03); }
      if (b.vy > 0 && b.y > p.y - 10 && b.y < p.y + 6 && Math.abs(b.x - p.x) < p.w / 2 + 7) { const off = (b.x - p.x) / (p.w / 2), a = off * 1.05; b.vx = Math.sin(a) * st.speed; b.vy = -Math.cos(a) * st.speed; b.y = p.y - 10; beep(440, 0.04); }
      for (const k of st.bricks) if (!k.dead && b.x > k.x - 7 && b.x < k.x + k.w + 7 && b.y > k.y - 7 && b.y < k.y + k.h + 7) {
        k.dead = true; st.score += 10; beep(990, 0.04, 'square', 0.05);
        const ox = Math.min(b.x - (k.x - 7), k.x + k.w + 7 - b.x), oy = Math.min(b.y - (k.y - 7), k.y + k.h + 7 - b.y);
        if (ox < oy) b.vx *= -1; else b.vy *= -1;
        break;
      }
    }
    if (st.bricks.every(k => k.dead)) { st.speed *= 1.12; this.wall(); this.stick(); beep(1320, 0.2, 'triangle', 0.08); }
    if (b.y > H + 10) { st.lives--; beep(110, 0.3, 'sawtooth', 0.08); if (st.lives <= 0) { end(); return; } this.stick(); }
  },
  draw() {
    for (const k of st.bricks) if (!k.dead) { g.fillStyle = k.col; glow(k.col, 10); g.fillRect(k.x, k.y, k.w, k.h); }
    const p = st.pad, b = st.ball;
    g.fillStyle = '#2ff3ff'; glow('#2ff3ff', 16); g.fillRect(p.x - p.w / 2, p.y, p.w, 10);
    g.fillStyle = '#ffffff'; glow('#ffffff', 16); g.beginPath(); g.arc(b.x, b.y, 7, 0, 7); g.fill();
    g.shadowBlur = 0; lives();
    if (b.stuck) { g.fillStyle = '#ffffffaa'; g.font = '600 15px Barlow, sans-serif'; g.textAlign = 'center'; g.fillText(G.padText('Space or tap to launch'), W / 2, H - 70); }
  },
};
// ---------- Pool (the Velvet Lounge): ten balls in a rack, ten shots. Aim, hold to power up, let go to strike ----------
const pool = {
  T: { x0: 52, y0: 92, x1: 428, y1: 548 }, BR: 11, PR: 19,
  init() {
    const T = this.T, r = this.BR;
    st.pockets = [[T.x0, T.y0], [T.x1, T.y0], [T.x0 - 3, (T.y0 + T.y1) / 2], [T.x1 + 3, (T.y0 + T.y1) / 2], [T.x0, T.y1], [T.x1, T.y1]];
    st.balls = [{ x: 240, y: 450, vx: 0, vy: 0, c: '#f4f1e8', cue: true }];
    const cols = ['#f2c230', '#1f4fd8', '#d62828', '#6a1b9a', '#f77f00', '#1b7f3b', '#7b2d26', '#111111', '#2ec4b6', '#ff5d8f'];
    let k = 0; for (let row = 0; row < 4; row++) for (let i = 0; i <= row; i++) st.balls.push({ x: 240 + (i - row / 2) * (r * 2 + 1), y: 210 - row * (r * 1.75 + 1), vx: 0, vy: 0, c: cols[k++] });
    st.aim = -Math.PI / 2; st.pow = 0; st.charging = false; st.shots = 10; st.moving = false; st.sunk = 0; st.inShot = 0; st.msg = ''; st.msgT = 0; st.lives = 0;
  },
  cue() { return st.balls.find(b => b.cue); },
  update(dt) {
    const cue = this.cue();
    if (!st.moving) {
      // aim: the mouse over the table points the cue, the arrow keys turn it
      if (ptr.hx != null && ptr.hmove) { st.aim = Math.atan2(ptr.hy - cue.y, ptr.hx - cue.x); }
      if (L()) { st.aim -= dt * 1.5; ptr.hmove = false; } if (R()) { st.aim += dt * 1.5; ptr.hmove = false; }
      const hold = G.down('Space') || ptr.down;
      if (hold) { st.charging = true; st.pow = Math.min(1, st.pow + dt * 0.9); }
      else if (st.charging) {   // let go: strike
        const v = 160 + st.pow * 940; cue.vx = Math.cos(st.aim) * v; cue.vy = Math.sin(st.aim) * v;
        st.charging = false; st.pow = 0; st.moving = true; st.shots--; st.inShot = 0; beep(260, 0.05, 'triangle', 0.1);
      }
    } else {
      const n = 6, h = dt / n;
      for (let k = 0; k < n; k++) this.step(h);
      if (st.balls.every(b => Math.hypot(b.vx, b.vy) < 1)) {
        st.balls.forEach(b => { b.vx = b.vy = 0; }); st.moving = false;
        if (!this.cue()) {   // scratched: back on the spot, minus 10
          st.score = Math.max(0, st.score - 10); this.say('Scratch! −10');
          const b = { x: 240, y: 450, vx: 0, vy: 0, c: '#f4f1e8', cue: true }; while (st.balls.some(o => Math.hypot(o.x - b.x, o.y - b.y) < this.BR * 2.2)) b.y -= 6; st.balls.push(b);
        } else if (st.inShot > 1) this.say(`${st.inShot} in one shot! +${(st.inShot - 1) * 5} bonus`);
        if (st.inShot > 1) st.score += (st.inShot - 1) * 5;
        const left = st.balls.filter(b => !b.cue).length;
        if (!left) { st.score += st.shots * 5; this.say('Table cleared!'); end(); return; }
        if (st.shots <= 0) { end(); return; }
      }
    }
    if (st.msgT > 0) st.msgT -= dt;
  },
  say(m) { st.msg = m; st.msgT = 1.8; },
  step(h) {
    const T = this.T, r = this.BR, bs = st.balls;
    for (const b of bs) {
      b.x += b.vx * h; b.y += b.vy * h;
      const sp = Math.hypot(b.vx, b.vy); if (sp > 0) { const ns = Math.max(0, sp - (28 + sp * 0.32) * h); b.vx *= ns / sp; b.vy *= ns / sp; }
    }
    // pockets first, so a ball rolling into one isn't bounced off the cushion beside it
    for (let i = bs.length - 1; i >= 0; i--) {
      const b = bs[i];
      if (st.pockets.some(([px, py]) => Math.hypot(b.x - px, b.y - py) < this.PR)) {
        bs.splice(i, 1);
        if (b.cue) beep(150, 0.25, 'sawtooth', 0.07); else { st.score += 10; st.sunk++; st.inShot++; beep(660, 0.06, 'square', 0.06); beep(990, 0.08, 'square', 0.04); }
      }
    }
    for (const b of bs) {
      if (b.x < T.x0 + r) { b.x = T.x0 + r; b.vx = Math.abs(b.vx) * 0.78; } else if (b.x > T.x1 - r) { b.x = T.x1 - r; b.vx = -Math.abs(b.vx) * 0.78; }
      if (b.y < T.y0 + r) { b.y = T.y0 + r; b.vy = Math.abs(b.vy) * 0.78; } else if (b.y > T.y1 - r) { b.y = T.y1 - r; b.vy = -Math.abs(b.vy) * 0.78; }
    }
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
      const a = bs[i], b = bs[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d >= r * 2 || d === 0) continue;
      const nx = dx / d, ny = dy / d, o = (r * 2 - d) / 2; a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o;
      const rv = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (rv <= 0) continue;
      const k = rv * 0.96; a.vx -= k * nx; a.vy -= k * ny; b.vx += k * nx; b.vy += k * ny;
      if (rv > 40) beep(1400, 0.015, 'square', Math.min(0.05, rv / 8000));
    }
  },
  draw() {
    const T = this.T, r = this.BR;
    g.shadowBlur = 0;
    g.fillStyle = '#4a2410'; g.fillRect(T.x0 - 30, T.y0 - 30, T.x1 - T.x0 + 60, T.y1 - T.y0 + 60);
    g.fillStyle = '#5a2e14'; g.fillRect(T.x0 - 22, T.y0 - 22, T.x1 - T.x0 + 44, T.y1 - T.y0 + 44);
    g.fillStyle = '#17643c'; g.fillRect(T.x0 - 8, T.y0 - 8, T.x1 - T.x0 + 16, T.y1 - T.y0 + 16);
    g.fillStyle = '#1f7a4a'; g.fillRect(T.x0, T.y0, T.x1 - T.x0, T.y1 - T.y0);
    g.fillStyle = '#ffffff18'; g.fillRect(T.x0, 450, T.x1 - T.x0, 1.5);
    g.fillStyle = '#e8d5a8'; for (const f of [0.25, 0.5, 0.75]) { g.beginPath(); g.arc(T.x0 - 15, T.y0 + (T.y1 - T.y0) * f, 2.5, 0, 7); g.arc(T.x1 + 15, T.y0 + (T.y1 - T.y0) * f, 2.5, 0, 7); g.fill(); }
    g.fillStyle = '#050505'; for (const [px, py] of st.pockets) { g.beginPath(); g.arc(px, py, this.PR - 2, 0, 7); g.fill(); }
    for (const b of st.balls) {
      g.fillStyle = '#00000055'; g.beginPath(); g.arc(b.x + 2, b.y + 3, r, 0, 7); g.fill();
      g.fillStyle = b.c; g.beginPath(); g.arc(b.x, b.y, r, 0, 7); g.fill();
      g.fillStyle = '#ffffff66'; g.beginPath(); g.arc(b.x - 3, b.y - 3, 3.2, 0, 7); g.fill();
    }
    const cue = this.cue();
    if (cue && !st.moving && !st.over) {
      const ca = Math.cos(st.aim), sa = Math.sin(st.aim);
      // the guide line up to the first ball or cushion it would hit
      let t = 600; for (const b of st.balls) if (!b.cue) { const px = b.x - cue.x, py = b.y - cue.y, along = px * ca + py * sa; if (along <= 0) continue; const off = Math.abs(px * sa - py * ca); if (off < r * 2) t = Math.min(t, along - Math.sqrt(r * r * 4 - off * off)); }
      g.setLineDash([6, 6]); g.strokeStyle = '#ffffffaa'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cue.x, cue.y); g.lineTo(cue.x + ca * t, cue.y + sa * t); g.stroke(); g.setLineDash([]);
      if (t < 600) { g.strokeStyle = '#ffffff88'; g.beginPath(); g.arc(cue.x + ca * t, cue.y + sa * t, r, 0, 7); g.stroke(); }
      const back = 16 + st.pow * 60;
      g.strokeStyle = '#d9b98c'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(cue.x - ca * back, cue.y - sa * back); g.lineTo(cue.x - ca * (back + 250), cue.y - sa * (back + 250)); g.stroke();
      g.strokeStyle = '#3a2010'; g.lineWidth = 8; g.beginPath(); g.moveTo(cue.x - ca * (back + 190), cue.y - sa * (back + 190)); g.lineTo(cue.x - ca * (back + 250), cue.y - sa * (back + 250)); g.stroke(); g.lineCap = 'butt';
    }
    // power meter and shots left
    g.fillStyle = '#ffffff22'; g.fillRect(120, H - 26, 240, 10); g.fillStyle = st.pow > 0.8 ? '#ff6b6b' : '#ffe66d'; g.fillRect(120, H - 26, 240 * st.pow, 10);
    g.fillStyle = '#fff'; g.font = '700 14px Barlow, sans-serif'; g.textAlign = 'right'; g.fillText(`Shots ${st.shots}`, W - 14, 30);
    g.textAlign = 'center'; g.fillText(`Sunk ${st.sunk} / 10`, W / 2, 30);
    if (st.msgT > 0) { g.fillStyle = '#ffe66d'; g.font = '400 22px Bungee, Impact, sans-serif'; g.fillText(st.msg, W / 2, 70); }
  },
};
const GAMEFN = { serpent, drifter, smash, pool };
const lives = () => { g.fillStyle = '#ff2fd6'; g.font = '700 14px Barlow, sans-serif'; g.textAlign = 'right'; g.fillText('♥'.repeat(Math.max(0, st.lives)), W - 14, 30); };

// ---------- cabinet ----------
const best = k => (G.game.arcade && G.game.arcade[k]) || 0;
const hud = () => { $('arcS').textContent = 'Score ' + st.score; $('arcB').textContent = 'Best ' + Math.max(best(key), st.score); };
const end = () => {
  if (st.over) return; st.over = true;
  const gm = AR.GAMES[key], g2 = G.game; g2.arcade = g2.arcade || {};
  st.record = st.score > best(key); if (st.record) g2.arcade[key] = st.score;
  st.won = st.score >= gm.target; if (st.won) { g2.addMoney(gm.prize); G.audio.sfx('cash'); } else beep(196, 0.4, 'triangle', 0.08);
  // XP for every game: more for a better score, a bonus for beating the target
  g2.addXp(10 + 15 * Math.min(2, st.score / gm.target) + (st.won ? 20 : 0), 'arcade');
  g2.save();
};
const reset = () => { st = { score: 0, over: false }; ptr.tap = false; ptr.swipe = null; GAMEFN[key].init(); };
const frame = (now) => {
  if (!AR.open) return;
  raf = requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!st.over) GAMEFN[key].update(dt);
  g.fillStyle = '#0b0618'; g.fillRect(0, 0, W, H);
  GAMEFN[key].draw();
  g.fillStyle = '#ffffff'; g.font = '400 18px Bungee, Impact, sans-serif'; g.textAlign = 'left'; g.fillText(String(st.score).padStart(5, '0'), 14, 30);
  if (st.over) {
    const gm = AR.GAMES[key];
    g.fillStyle = '#0b0618d9'; g.fillRect(0, 0, W, H); g.textAlign = 'center';
    g.fillStyle = '#ff2fd6'; glow('#ff2fd6', 20); g.font = '400 44px Bungee, Impact, sans-serif'; g.fillText(key === 'pool' ? 'RACK OVER' : 'GAME OVER', W / 2, 220); g.shadowBlur = 0;
    g.fillStyle = '#fff'; g.font = '700 22px Barlow, sans-serif'; g.fillText(`Score ${st.score}${st.record ? '  ·  New best!' : ''}`, W / 2, 270);
    g.fillStyle = st.won ? '#39ff9c' : '#c9bfe6'; g.font = '700 18px Barlow, sans-serif';
    g.fillText(st.won ? `Prize won: ${G.fmt(gm.prize)}` : `Score ${gm.target}+ to win ${G.fmt(gm.prize)}`, W / 2, 304);
    g.fillStyle = '#ffe66d'; g.font = '700 17px Barlow, sans-serif'; g.fillText(G.padText('Enter or tap: play again ($5)'), W / 2, 360);
    g.fillStyle = '#c9bfe6'; g.fillText(G.padText(`Esc: leave the ${gm.place || 'cabinet'}`), W / 2, 388);
  }
  hud();
};
const again = () => {
  if (G.game.money < 5) { G.game.toast('Insufficient funds'); G.audio.sfx('fail'); return; }
  G.game.addMoney(-5); G.audio.sfx('cash'); reset();
};
AR.start = (k) => {
  key = k; AR.open = true; G.game.paused = true;
  try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {}
  cv = $('arcC'); g = cv.getContext('2d');
  $('arcT').textContent = AR.GAMES[k].name; $('arcH').textContent = G.padText ? G.padText(AR.GAMES[k].help) : AR.GAMES[k].help;
  $('arcade').classList.toggle('pool', k === 'pool'); document.querySelector('#arcade .marq').textContent = k === 'pool' ? 'VELVET LOUNGE' : 'PIXEL PALACE'; $('arcade').style.display = 'grid'; reset(); last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
};
AR.peek = () => st;
AR.close = () => { if (!AR.open) return; AR.open = false; cancelAnimationFrame(raf); $('arcade').style.display = 'none'; G.game.paused = false; G.game.resume(); };
const SW = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
addEventListener('keydown', e => {
  if (!AR.open) return;
  if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); AR.close(); G.pressed = {}; G.keys = {}; }
  else if (key === 'serpent' && !st.over && SW[e.code]) { e.preventDefault(); ptr.swipe = SW[e.code]; }
  else if ((e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') && !st.over) { e.preventDefault(); ptr.tap = true; }
  else if ((e.code === 'Enter' || e.code === 'NumpadEnter') && st.over) again();
});
// touch / mouse on the screen: drag to steer, swipe for the serpent, tap to fire or launch
const toCanvas = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
addEventListener('pointerdown', e => { if (!AR.open || e.target !== cv) return; const q = toCanvas(e); ptr.down = true; ptr.tap = true; ptr.x = q.x; ptr.sx = q.x; ptr.sy = q.y; if (st.over) { again(); ptr.down = false; } });
addEventListener('pointermove', e => { if (!AR.open || !ptr.down) return; const q = toCanvas(e); ptr.x = q.x; if (key === 'serpent') { const dx = q.x - ptr.sx, dy = q.y - ptr.sy; if (Math.hypot(dx, dy) > 24) { ptr.swipe = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'd' : 'u'); ptr.sx = q.x; ptr.sy = q.y; } } });
addEventListener('pointerup', () => { ptr.down = false; });
// the pool cue follows the mouse over the table
addEventListener('pointermove', e => { if (!AR.open || key !== 'pool' || !cv) return; const q = toCanvas(e); ptr.hx = q.x; ptr.hy = q.y; ptr.hmove = true; });
$('arcX').onclick = () => AR.close();
})();
