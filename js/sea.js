// Great Thief Adventure — the open sea: swim out into deep water and sharks come for you
'use strict';
(() => {
const W = G.world, V = G.veh;
const S = G.sea = { sharks: [], spawnT: 3, deepT: 0, warned: false, seen: false };
const DEEP = 40;          // metres out from land where the sharks start hunting
const SHALLOW = 2.6;      // sharks won't swim where the water is shallower than this

// ---------- models: one geometry per kind, one material per shark so each can swish its own tail ----------
const geos = {}, texs = {};
const geo = k => {
  if (geos[k]) return geos[k];
  const M = G.sharkModels[k], g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(M.p.map(v => v / 1000), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(M.u.map(v => v / 4096), 2));
  g.setIndex(M.i); g.computeVertexNormals();
  return (geos[k] = g);
};
const mat = k => {
  if (!texs[k]) { const t = new THREE.TextureLoader().load(G.sharkModels[k].tex); t.flipY = false; t.anisotropy = 4; texs[k] = t; }
  const m = new THREE.MeshLambertMaterial({ map: texs[k], color: k === 'great' ? 0xd8d8d8 : 0xffffff, side: THREE.DoubleSide });
  const u = { uT: { value: Math.random() * 6 }, uAmp: { value: 0.06 } };
  // swim: a wave runs down the body, bigger toward the tail (the model is 1 unit long, nose at +0.5)
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'uniform float uT;\nuniform float uAmp;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nfloat tl = clamp(0.3 - position.z, 0.0, 1.0);\ntransformed.x += uAmp * sin(uT - position.z * 6.5) * tl * tl * 2.4;');
  };
  m.userData.u = u;
  return m;
};

const spawn = (x, z) => {
  const k = G.gfx.safe || Math.random() < 0.35 ? 'low' : 'great', len = k === 'great' ? 4.4 + Math.random() * 0.8 : 3.4 + Math.random() * 0.5;
  const mesh = new THREE.Mesh(geo(k), mat(k)); mesh.scale.setScalar(len); mesh.castShadow = false;
  const p = G.player, h = Math.atan2(p.x - x, p.z - z) + (Math.random() - 0.5) * 1.5;
  const s = { mesh, k, len, x, z, h, v: 5, y: 0, roll: 0, state: 'circle', t: 6 + Math.random() * 4, a: Math.atan2(x - p.x, z - p.z), r: 20 + Math.random() * 6, dir: Math.random() < 0.5 ? 1 : -1, cool: 0 };
  // the dorsal fin breaks the surface while it cruises
  s.cruiseY = W.SEA_Y + 0.28 - 0.19 * len; s.y = s.cruiseY - 1.5;
  G.scene.add(mesh); S.sharks.push(s);
  return s;
};
const remove = s => { G.scene.remove(s.mesh); s.mesh.material.dispose(); S.sharks.splice(S.sharks.indexOf(s), 1); };
S.clear = () => { for (const s of S.sharks.slice()) remove(s); };

// a point in water deep enough for a shark?
const swimmable = (x, z) => { const w = W.seaAt(x, z); return !w.land && w.depth > SHALLOW; };

const bite = (s, p) => {
  const g = G.game, dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz) || 1;
  p.vx += dx / d * 5; p.vz += dz / d * 5;
  for (let n = 0; n < 6; n++) V.fx.puff(p.x + (Math.random() - 0.5) * 1.5, W.SEA_Y + 0.15, p.z + (Math.random() - 0.5) * 1.5, n % 2 ? 0x9e0f22 : 0xd11a33, 0, 1.6 + Math.random(), 0.8);
  G.audio.sfx('crash', 1.2); G.shake = 0.8;
  g.hurt(16 + Math.random() * 6, 'bite');
  if (p.health > 0) g.toast('Shark bite! Get to shallow water');
};

S.update = (dt) => {
  const p = G.player, g = G.game;
  const inSea = !p.car && p.swim && g.over <= 0, out = inSea ? p.sea.d : 0, deep = inSea && out > DEEP;
  S.deepT = deep ? S.deepT + dt : 0;
  if (deep && !S.warned) { S.warned = true; g.toast('Deep water. Sharks hunt out here'); }
  if (!inSea || out < DEEP * 0.5) S.warned = false;
  if (!deep) S.spawnT = Math.max(S.spawnT, 5);   // the first fin shows up a few seconds after you reach deep water
  // more sharks the further out you go
  const want = deep ? (out > 150 ? 3 : 2) : 0;
  if (S.sharks.length < want) {
    S.spawnT -= dt;
    if (S.spawnT <= 0) {
      for (let t = 0; t < 12; t++) {
        const a = Math.random() * Math.PI * 2, r = 40 + Math.random() * 20, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r;
        if (swimmable(x, z) && W.seaAt(x, z).d > DEEP * 0.6) { spawn(x, z); break; }
      }
      S.spawnT = 5 + Math.random() * 5;
      if (!S.seen) { S.seen = true; g.toast('A fin in the water…'); }
    }
  }

  for (const s of S.sharks.slice()) {
    const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz);
    s.cool -= dt; s.t -= dt;
    // you got out of the water (or out of reach): they lose interest and swim off
    if (!inSea && s.state !== 'leave') { s.state = 'leave'; s.t = 12; }
    if (s.state === 'leave' && (d > 90 || s.t <= 0) || d > 200) { remove(s); continue; }
    let tx, tz, v, turn = 1.5, ty = s.cruiseY;
    if (s.state === 'circle') {
      // close the circle little by little, then go for it
      s.r = Math.max(10, s.r - dt * 0.8); s.a += s.dir * dt * 5.5 / s.r;
      tx = p.x + Math.sin(s.a) * s.r; tz = p.z + Math.cos(s.a) * s.r; v = 5.5;
      if (s.t <= 0 && s.cool <= 0) { s.state = 'charge'; s.t = 4.5; }
    } else if (s.state === 'charge') {
      tx = p.x + p.vx * 0.4; tz = p.z + p.vz * 0.4; v = Math.min(12, 6 + (4.5 - s.t) * 4); turn = 2.4; ty = s.cruiseY - 0.35;
      if (d < s.len * 0.5 + 0.9 && s.cool <= 0) { bite(s, p); s.cool = 7; s.state = 'retreat'; s.t = 3; }
      else if (s.t <= 0) { s.state = 'circle'; s.t = 3 + Math.random() * 3; s.r = 16; s.a = Math.atan2(s.x - p.x, s.z - p.z); }
    } else if (s.state === 'retreat') {
      tx = s.x - dx; tz = s.z - dz; v = 8; ty = s.cruiseY - 0.6;
      if (s.t <= 0) { s.state = 'circle'; s.t = 5 + Math.random() * 4; s.r = 18 + Math.random() * 6; s.a = Math.atan2(s.x - p.x, s.z - p.z); s.dir = Math.random() < 0.5 ? 1 : -1; }
    } else { tx = s.x - dx; tz = s.z - dz; v = 7; ty = s.cruiseY - 1.2; } // leave: away from you, sinking out of sight
    // never into the shallows: turn back out to sea instead
    const fx = s.x + Math.sin(s.h) * (s.len + 4), fz = s.z + Math.cos(s.h) * (s.len + 4);
    if (!swimmable(fx, fz) || !swimmable(tx, tz)) {
      const w = W.seaAt(s.x, s.z), b = W.bounds, cx = G.clamp(s.x, b.x0, b.x1), cz = G.clamp(s.z, b.z0, b.z1);
      tx = s.x + (s.x - cx) * 3 + (w.land ? 0 : Math.sin(s.h)); tz = s.z + (s.z - cz) * 3 + (w.land ? 0 : Math.cos(s.h));
      if (s.state === 'charge') { s.state = 'circle'; s.t = 3; s.r = 18; s.a = Math.atan2(s.x - p.x, s.z - p.z); }
    }
    const want = Math.atan2(tx - s.x, tz - s.z), diff = G.angDiff(s.h, want), dh = G.clamp(diff, -turn * dt, turn * dt);
    s.h += dh; s.v = G.lerp(s.v, v, Math.min(1, dt * 1.5));
    s.x += Math.sin(s.h) * s.v * dt; s.z += Math.cos(s.h) * s.v * dt;
    s.y = G.lerp(s.y, ty, Math.min(1, dt * 1.2));
    s.roll = G.lerp(s.roll, -dh / dt * 0.25, Math.min(1, dt * 3));
    s.mesh.position.set(s.x, s.y, s.z); s.mesh.rotation.set(0, s.h, s.roll);
    const u = s.mesh.material.userData.u; u.uT.value += dt * (3 + s.v * 0.8); u.uAmp.value = 0.045 + s.v * 0.004;
  }
};
})();
