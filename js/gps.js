// Great Thief Adventure — GPS: the shortest way along the streets to your waypoint, job or stash
'use strict';
(() => {
const GPS = G.gps = { way: null, route: null, target: null, t: 0 };
const W = G.world, CELL = W.CELL, N = W.N;
const clampI = v => Math.max(0, Math.min(N - 1, v));
// nearest point on any street, and the two intersections at either end of that stretch
const snap = (x, z) => {
  const i = clampI(Math.round(x / CELL)), j = clampI(Math.round(z / CELL)), dx = Math.abs(x - i * CELL), dz = Math.abs(z - j * CELL);
  if (dx <= dz) { // on a north-south street
    const X = i * CELL, Z = Math.max(0, Math.min(W.SIZE, z)), j0 = clampI(Math.floor(Z / CELL)), j1 = clampI(j0 + 1);
    return { x: X, z: Z, ends: [{ i, j: j0 }, { i, j: j1 }], axis: 'z', line: i };
  }
  const Z = j * CELL, X = Math.max(0, Math.min(W.SIZE, x)), i0 = clampI(Math.floor(X / CELL)), i1 = clampI(i0 + 1);
  return { x: X, z: Z, ends: [{ i: i0, j }, { i: i1, j }], axis: 'x', line: j };
};
const P = n => ({ x: n.i * CELL, z: n.j * CELL });
const len = pts => { let s = 0; for (let k = 1; k < pts.length; k++) s += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z); return s; };
// grid streets: one turn between two intersections, keeping straight on first when we can
const between = (a, b, axis) => {
  if (a.i === b.i || a.j === b.j) return [P(a), P(b)];
  const c = axis === 'z' ? { i: a.i, j: b.j } : { i: b.i, j: a.j };
  return [P(a), P(c), P(b)];
};
GPS.plan = (fx, fz, tx, tz) => {
  const s = snap(fx, fz), d = snap(tx, tz), from = { x: fx, z: fz }, to = { x: tx, z: tz };
  if (s.axis === d.axis && s.line === d.line && s.ends[0].i === d.ends[0].i && s.ends[0].j === d.ends[0].j) return [from, s, d, to];
  let best = null;
  for (const a of s.ends) for (const b of d.ends) {
    const pts = [from, s, ...between(a, b, s.axis), d, to], L = len(pts);
    if (!best || L < best.L) best = { pts, L };
  }
  // drop zero-length hops
  return best.pts.filter((q, k, arr) => k === 0 || Math.hypot(q.x - arr[k - 1].x, q.z - arr[k - 1].z) > 0.5);
};
GPS.length = len;
// what the GPS should lead to right now
GPS.pick = (job, loot, stashes, px, pz) => {
  if (GPS.way) return { x: GPS.way.x, z: GPS.way.z, name: GPS.way.name || 'Waypoint', way: true };
  const ex = GPS.extra && GPS.extra(); if (ex && !job) return ex;   // a heist step (js/heist.js)
  if (job && job.dest) return { x: job.dest.x, z: job.dest.z, name: job.name || 'Job' };
  if (G.body && G.body.injured() && !job) { const h = W.specials.hospital; return { x: h.x, z: h.z - 9, name: 'Hospital' }; }
  if (loot > 0 && stashes.length) { let b = null, bd = 1e18; for (const s of stashes) { const d = G.d2(s.x, s.z, px, pz); if (d < bd) { bd = d; b = s; } } return { x: b.x, z: b.z, name: 'Stash the loot' }; }
  return null;
};
GPS.fmt = m => { const mi = m / 1609.34; return mi < 0.1 ? `${Math.max(10, Math.round(m * 3.281 / 10) * 10)} ft` : `${mi.toFixed(1)} mi`; };
})();
