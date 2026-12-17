// Palmera Bay Airport: how it looks. The layout and collision live in js/world.js (W.airport); this file
// builds the terminal with its wave roof and jet bridges, two Palmera Air airliners, the control tower,
// the hangar, the fire station, the fuel farm, radar, windsock, light masts, runway lights and apron props.
// Everything is drawn from simple shapes (no outside models), merged into a few meshes.
(() => {
  const W = G.world, GeoB = W.GeoB, C = hex => new THREE.Color(hex);
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  // a quad with its normal worked out from the corners (counter-clockwise seen from the front); ds: both faces
  const q = (b, a, c, d, e, col) => b.quad(a, c, d, e, norm(cross(sub(c, a), sub(d, a))), col);
  const ds = (b, a, c, d, e, col) => { q(b, a, c, d, e, col); q(b, e, d, c, a, col); };
  // a frame: local (x, y, z) turned by heading h about y and moved to (ox, oy, oz)
  const frame = (ox, oy, oz, h) => { const c = Math.cos(h), s = Math.sin(h); return (x, y, z) => [ox + x * c + z * s, oy + y, oz - x * s + z * c]; };
  const ID = frame(0, 0, 0, 0);
  // box in a frame
  const fbox = (b, F, x0, y0, z0, x1, y1, z1, col, top = col) => {
    const p = (x, y, z) => F(x, y, z);
    q(b, p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1), col);
    q(b, p(x1, y0, z0), p(x0, y0, z0), p(x0, y1, z0), p(x1, y1, z0), col);
    q(b, p(x1, y0, z1), p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1), col);
    q(b, p(x0, y0, z0), p(x0, y0, z1), p(x0, y1, z1), p(x0, y1, z0), col);
    q(b, p(x0, y1, z1), p(x1, y1, z1), p(x1, y1, z0), p(x0, y1, z0), top);
    q(b, p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1), col);
  };
  // upright cylinder (or cone when r1 differs), with a cap on top
  const cyl = (b, F, x, z, r0, r1, y0, y1, col, seg = 10, cap = true) => {
    for (let k = 0; k < seg; k++) {
      const a0 = k / seg * Math.PI * 2, a1 = (k + 1) / seg * Math.PI * 2;
      const P = (a, r, y) => F(x + Math.sin(a) * r, y, z + Math.cos(a) * r);
      q(b, P(a0, r0, y0), P(a1, r0, y0), P(a1, r1, y1), P(a0, r1, y1), col);
      if (cap && r1 > 0) b.tri(F(x, y1, z), P(a0, r1, y1), P(a1, r1, y1), [0, 1, 0], col);
    }
  };
  // a tube along local z through rings [z, radius, centre height]; colour by (z, angle from the top)
  const tube = (b, F, x, rings, colAt, seg = 16) => {
    for (let i = 0; i + 1 < rings.length; i++) {
      const [za, ra, ya] = rings[i], [zb, rb, yb] = rings[i + 1];
      for (let k = 0; k < seg; k++) {
        const a0 = k / seg * Math.PI * 2, a1 = (k + 1) / seg * Math.PI * 2, am = (a0 + a1) / 2;
        const P = (a, r, y, z) => F(x + Math.sin(a) * r, y + Math.cos(a) * r, z);
        q(b, P(a0, ra, ya, za), P(a1, ra, ya, za), P(a1, rb, yb, zb), P(a0, rb, yb, zb), colAt((za + zb) / 2, am));
      }
    }
  };
  // a flat slab between two outlines at y (local), given as [x, z] pairs, thickness t
  const slab = (b, F, pts, y, t, col, colB = col) => {
    const n = pts.length;
    for (let i = 1; i + 1 < n; i++) {
      q(b, F(pts[0][0], y + t, pts[0][1]), F(pts[i][0], y + t, pts[i][1]), F(pts[i + 1][0], y + t, pts[i + 1][1]), F(pts[i + 1][0], y + t, pts[i + 1][1]), col);
    }
    for (let i = 0; i < n; i++) { const a = pts[i], c = pts[(i + 1) % n]; ds(b, F(a[0], y, a[1]), F(c[0], y, c[1]), F(c[0], y + t, c[1]), F(a[0], y + t, a[1]), colB); }
    for (let i = 1; i + 1 < n; i++) q(b, F(pts[i + 1][0], y, pts[i + 1][1]), F(pts[i + 1][0], y, pts[i + 1][1]), F(pts[i][0], y, pts[i][1]), F(pts[0][0], y, pts[0][1]), colB);
  };

  const WHITE = C('#f3f2ee'), CONC = C('#d9d4c8'), STEEL = C('#9aa3ab'), DARK = C('#2b3136'), TIRE = C('#1c1c1c'),
    BLUE = C('#2f6fd6'), PINK = C('#ff5fa2'), ORANGE = C('#ff9a2e'), NAVY = C('#1d4e89'), YEL = C('#f2c230'), RED = C('#c8372d');

  // ---------- Palmera Air airliner, nose toward local +z, 40 m long ----------
  function airliner(b, glass, F) {
    const R = 1.9, Y = 3.9;
    const body = (z, a) => {
      const up = Math.cos(a), side = Math.abs(Math.sin(a));
      if (z > 18.4 && z < 19.9 && up > 0.15 && up < 0.8 && side > 0.25) return DARK;     // cockpit windows
      if (up < -0.35) return C('#c9ccd1');                                                // grey belly
      return WHITE;
    };
    tube(b, F, 0, [[-19.4, 0.35, 5.2], [-18.6, 0.8, 4.95], [-17.2, 1.45, 4.5], [-15.2, R, 3.95], [16.6, R, 3.9], [18.3, 1.78, 3.82], [19.6, 1.38, 3.7], [20.6, 0.8, 3.55], [21.1, 0.05, 3.45]], body);
    // cheatline in the city's colours, and passenger windows above it (both sides)
    for (const s of [-1, 1]) {
      const X = s * (R + 0.03);
      const strip = (y0, y1, col) => q(b, F(X, y0, s > 0 ? 16 : -15), F(X, y0, s > 0 ? -15 : 16), F(X, y1, s > 0 ? -15 : 16), F(X, y1, s > 0 ? 16 : -15), col);
      strip(3.55, 3.72, BLUE); strip(3.72, 3.86, PINK); strip(3.86, 4.0, ORANGE);
      for (let z = -13.5; z < 14.5; z += 0.95) {
        if (Math.abs(z - 14.5) < 1 || Math.abs(z + 11) < 0.9) continue;                  // doors
        q(glass, F(X + s * 0.01, 4.32, s > 0 ? z + 0.42 : z), F(X + s * 0.01, 4.32, s > 0 ? z : z + 0.42), F(X + s * 0.01, 4.68, s > 0 ? z : z + 0.42), F(X + s * 0.01, 4.68, s > 0 ? z + 0.42 : z), DARK);
      }
      // door outlines
      for (const dz of [14.5, -11]) { const z0 = dz - 0.55, z1 = dz + 0.55; fbox(b, F, s > 0 ? X - 0.02 : X - 0.03, 3.0, z0, s > 0 ? X + 0.03 : X + 0.02, 5.0, z1, C('#d6d8dc')); }
    }
    // wings: swept, low on the body, a little dihedral; engines under each
    for (const s of [-1, 1]) {
      const yAt = x => 2.75 + Math.abs(x) * 0.055, P = (pt, dy) => F(pt[0], yAt(pt[0]) + dy, pt[1]);
      const pts = [[s * 1.2, 4.4], [s * 17.2, -3.2], [s * 17.2, -5.3], [s * 1.2, -4.2]];
      q(b, P(pts[0], 0.32), P(pts[1], 0.32), P(pts[2], 0.32), P(pts[3], 0.32), C('#e4e6ea'));
      q(b, P(pts[3], 0), P(pts[2], 0), P(pts[1], 0), P(pts[0], 0), C('#b9bdc3'));
      for (let k = 0; k < 4; k++) { const a = pts[k], c = pts[(k + 1) % 4]; q(b, P(a, 0), P(c, 0), P(c, 0.32), P(a, 0.32), C('#cfd2d6')); }
      // winglet
      ds(b, F(s * 17.2, yAt(17.2) + 0.3, -3.2), F(s * 17.2, yAt(17.2) + 0.3, -5.3), F(s * 17.2, yAt(17.2) + 2.1, -5.9), F(s * 17.2, yAt(17.2) + 2.1, -5.0), ORANGE);
      // engine with a dark intake, on a pylon
      const ex = s * 6;
      tube(b, F, ex, [[0.6, 0.55, 2.0], [1.4, 1.05, 2.0], [5.0, 1.18, 2.0], [6.1, 1.18, 2.0], [6.2, 1.0, 2.0]], (z, a) => (Math.cos(a) > 0.6 && z > 2 && z < 5 ? PINK : C('#e9ebee')), 12);
      cyl(b, (x, y, z) => F(x, z, -y), ex, 2.0, 0.98, 0.98, -6.21, -6.2, DARK, 12);       // intake face
      fbox(b, F, ex - 0.18, 3.0, 1.5, ex + 0.18, 3.3, 5.4, C('#cfd2d6'));
      // main gear
      fbox(b, F, s * 2.4 - 0.12, 0.6, -1.2, s * 2.4 + 0.12, 3.1, -0.8, STEEL);
      for (const dz of [-1.55, -0.45]) fbox(b, F, s * 2.4 - 0.35, 0.15, dz - 0.5, s * 2.4 + 0.35, 1.15, dz + 0.5, TIRE);
    }
    // wing box fairing under the body
    fbox(b, F, -1.5, 1.95, -5, 1.5, 2.9, 4.6, C('#c9ccd1'));
    // nose gear
    fbox(b, F, -0.1, 0.6, 16.9, 0.1, 2.3, 17.2, STEEL);
    fbox(b, F, -0.3, 0.15, 16.6, 0.3, 0.95, 17.5, TIRE);
    // tailplane
    for (const s of [-1, 1]) {
      const pts = s > 0 ? [[0.6, -15.4], [6.6, -18.4], [6.6, -19.3], [0.6, -18.4]] : [[-0.6, -18.4], [-6.6, -19.3], [-6.6, -18.4], [-0.6, -15.4]];
      slab(b, F, pts, 4.95, 0.22, C('#e4e6ea'));
    }
    // fin: blue at the root, pink, orange at the tip, blending into each other like the game's title
    const fin = [[5.2, -13.2, BLUE], [7.9, -15.8, PINK], [10.9, -18.3, ORANGE]], back = [[5.2, -19.0], [7.9, -19.2], [10.9, -19.7]];
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
      const [ya, za, ca] = fin[i], [yb, zb, cb] = fin[i + 1], X = s * 0.2;
      const P = [F(X, ya, za), F(X, ya, back[i][1]), F(X, yb, back[i + 1][1]), F(X, yb, zb)];
      const n = norm(cross(sub(P[1], P[0]), sub(P[3], P[0]))), m = s > 0 ? n : n.map(v => -v), k = b.p.length / 3;
      const cols = [ca, ca, cb, cb], ord = s > 0 ? [0, 3, 2, 1] : [0, 1, 2, 3];
      // a quad with a colour per corner, so the colours blend
      for (const o of ord) b._v(P[o], s > 0 ? m.map(v => -v) : m, cols[o], [0, 0]);
      b.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    fbox(b, F, -0.2, 10.9, -19.7, 0.2, 11.05, -18.3, ORANGE);
    fbox(b, F, -0.2, 4.6, -19.0, 0.2, 5.2, -13.2, BLUE);
  }

  // ---------- small apron vehicles (local: forward +z) ----------
  function prop(b, glass, k, F) {
    if (k === 'tug') {
      fbox(b, F, -0.9, 0.5, -1.6, 0.9, 1.3, 1.6, YEL); fbox(b, F, -0.8, 1.3, -1.4, 0.8, 2.2, -0.2, YEL);
      fbox(glass, F, -0.75, 1.5, -0.21, 0.75, 2.05, -0.19, DARK);
      for (const [x, z] of [[-0.95, -1], [0.95, -1], [-0.95, 1], [0.95, 1]]) fbox(b, F, x - 0.18, 0.15, z - 0.38, x + 0.18, 0.9, z + 0.38, TIRE);
    } else if (k === 'carts') {
      for (let i = 0; i < 3; i++) {
        const z = -4.2 + i * 3.6; fbox(b, F, -0.85, 0.5, z - 1.4, 0.85, 0.6, z + 1.4, STEEL);
        fbox(b, F, -0.85, 0.6, z - 1.4, 0.85, 1.9, z - 1.3, STEEL); fbox(b, F, -0.85, 1.9, z - 1.4, 0.85, 2.0, z + 1.4, C('#3c6fb0'));
        for (const [bx, bz, c] of [[-0.4, z - 0.6, '#6b4a2b'], [0.35, z + 0.3, '#2c4b7a'], [-0.3, z + 0.8, '#8c2a3a']]) fbox(b, F, bx - 0.32, 0.6, bz - 0.4, bx + 0.32, 1.1, bz + 0.4, C(c));
        for (const [x, dz] of [[-0.9, -1], [0.9, -1], [-0.9, 1], [0.9, 1]]) fbox(b, F, x - 0.1, 0.15, z + dz - 0.22, x + 0.1, 0.6, z + dz + 0.22, TIRE);
      }
    } else if (k === 'fuel') {
      fbox(b, F, -1.25, 0.6, 2.2, 1.25, 2.9, 4.5, WHITE); fbox(glass, F, -1.1, 2.0, 4.51, 1.1, 2.7, 4.53, DARK);
      fbox(b, F, -1.2, 0.6, -4.5, 1.2, 1.0, 2.2, STEEL);
      tube(b, F, 0, [[-4.4, 0.01, 2.2], [-4.3, 1.15, 2.2], [1.9, 1.15, 2.2], [2.0, 0.01, 2.2]], () => C('#e8e2d0'), 12);
      fbox(b, F, -1.27, 1.9, -3.5, 1.27, 2.15, 1.5, C('#c8372d'));
      for (const z of [-3.2, -1.8, 3.4]) for (const x of [-1.15, 1.15]) fbox(b, F, x - 0.2, 0.15, z - 0.5, x + 0.2, 1.15, z + 0.5, TIRE);
    } else if (k === 'stairs') {
      fbox(b, F, -1.1, 0.5, -3.5, 1.1, 1.1, 3.5, C('#f3f2ee')); fbox(b, F, -1.0, 1.1, 1.6, 1.0, 2.5, 3.4, C('#f3f2ee'));
      fbox(glass, F, -0.9, 1.7, 3.41, 0.9, 2.3, 3.43, DARK);
      // the stair flight rising backwards to a platform
      for (let i = 0; i < 12; i++) { const z = 1.4 - i * 0.42, y = 1.1 + i * 0.3; fbox(b, F, -0.75, y, z - 0.42, 0.75, y + 0.3, z, C('#bfc3c8')); }
      fbox(b, F, -0.8, 4.7, -4.4, 0.8, 4.85, -3.2, C('#bfc3c8'));
      for (const s of [-1, 1]) { fbox(b, F, s * 0.8 - 0.05, 1.1, -4.4, s * 0.8 + 0.05, 5.8, -4.3, YEL); for (let i = 0; i < 6; i++) fbox(b, F, s * 0.8 - 0.05, 2 + i * 0.75, 1.4 - i * 1.0, s * 0.8 + 0.05, 2.1 + i * 0.75, 0.4 - i * 1.0, YEL); }
      for (const z of [-2.6, 2.6]) for (const x of [-1.15, 1.15]) fbox(b, F, x - 0.18, 0.15, z - 0.45, x + 0.18, 1.05, z + 0.45, TIRE);
    }
  }

  W.buildAirport = (scene) => {
    const AP = W.airport; if (!AP) return;
    const b = new GeoB(), glass = new GeoB(), ground = new GeoB(), lights = {};
    const light = (col, x, y, z, s = 0.25) => { (lights[col] = lights[col] || []).push([x, y, z, s]); };
    const T = AP.term, roofY = z => 12.5 + 4 * Math.sin(Math.PI * (z - (T.z0 - 6)) / (T.z1 - T.z0 + 12));
    const RZ0 = T.z0 - 6, RZ1 = T.z1 + 6, RX0 = T.x0 - 2, RX1 = T.x1 + 2;

    // ---------- landside: roads, car park with its bays, drop-off curb ----------
    const tar = C('#4a4e55'), line = C('#f4f1e6'), kerb = C('#cfc9bc');
    for (const r of AP.roads) ground.flat(r.x0, r.z0, r.x1, r.z1, 0.15, tar);
    ground.flat(AP.lot.x0, AP.lot.z0, AP.lot.x1, AP.lot.z1, 0.15, C('#55595f'));
    ground.flat(AP.curb.x0 - 6, AP.curb.z0 - 0.01, AP.curb.x1 + 2, AP.curb.z1 - 5, 0.15, tar);
    ground.box(AP.curb.x0 - 2, 0, AP.curb.z1 - 5, AP.curb.x1 + 2, 0.3, T.z0, kerb, { side: C('#a9a397') });
    { const L = AP.lot;
      for (let x = L.x0 + 1.8; x < L.x1 - 1; x += 6.4) for (const [za, zb] of [[L.z0 + 1, L.z0 + 12], [L.z0 + 17, L.z0 + 28], [L.z0 + 35, L.z0 + 46], [L.z0 + 51, L.z0 + 62]]) ground.flat(x, za, x + 0.18, zb, 0.17, line);
      for (const z of [L.z0 + 14.5, L.z0 + 48.5]) for (let x = L.x0 + 3; x < L.x1 - 3; x += 6) ground.flat(x, z - 0.12, x + 3, z + 0.12, 0.17, line);
      for (let x = L.x0; x < L.x1; x += 2.5) fbox(b, ID, x, 0.15, L.z0 - 0.3, x + 0.12, 0.9, L.z0 - 0.18, STEEL);  // fence on the far side
      fbox(b, ID, L.x0, 0.75, L.z0 - 0.32, L.x1, 0.85, L.z0 - 0.16, STEEL);
    }
    for (const r of AP.roads) {                                       // dashed centre lines
      const v = r.z1 - r.z0 > r.x1 - r.x0;
      if (v) for (let z = r.z0 + 20; z < r.z1 - 4; z += 8) ground.flat((r.x0 + r.x1) / 2 - 0.12, z, (r.x0 + r.x1) / 2 + 0.12, z + 4, 0.17, line);
      else for (let x = r.x0 + 16; x < r.x1 - 4; x += 8) ground.flat(x, (r.z0 + r.z1) / 2 - 0.12, x + 4, (r.z0 + r.z1) / 2 + 0.12, 0.17, line);
    }
    // zebra crossing from the car park to the terminal
    for (let x = 770; x < 784; x += 1.6) ground.flat(x, AP.roads[1].z0 + 0.5, x + 0.8, AP.roads[1].z1 - 0.5, 0.17, line);

    // ---------- terminal: glass walls under a wave roof ----------
    const MUL = C('#eef1f3'), BAND = C('#c3ccd3'), GL = C('#6f9fbf'), GLD = C('#35566e');
    for (const [z, s] of [[T.z0, -1], [T.z1, 1]]) {
      const top = roofY(z) - 0.5;
      // glass panes between mullions, a floor band at 6 m
      for (let x = T.x0; x < T.x1 - 0.01; x += 4) {
        const xa = s > 0 ? x : x + 4, xb = s > 0 ? x + 4 : x;
        q(glass, [xa, 0.3, z], [xb, 0.3, z], [xb, 5.8, z], [xa, 5.8, z], GLD);
        q(glass, [xa, 6.6, z], [xb, 6.6, z], [xb, top, z], [xa, top, z], GL);
        fbox(b, ID, x - 0.15, 0.15, z - 0.2, x + 0.15, top, z + 0.2, MUL);
      }
      fbox(b, ID, T.x0, 5.8, z - 0.3, T.x1, 6.6, z + 0.3, BAND);
      fbox(b, ID, T.x0, 0.15, z - 0.25, T.x1, 0.4, z + 0.25, BAND);
    }
    // sliding doors on the drop-off side
    for (let x = T.x0 + 14; x < T.x1 - 8; x += 22) {
      fbox(b, ID, x - 3.3, 0.15, T.z0 - 0.45, x + 3.3, 3.6, T.z0 - 0.25, MUL);
      q(glass, [x + 3, 0.3, T.z0 - 0.47], [x - 3, 0.3, T.z0 - 0.47], [x - 3, 3.3, T.z0 - 0.47], [x + 3, 3.3, T.z0 - 0.47], C('#24394a'));
      fbox(b, ID, x - 0.06, 0.3, T.z0 - 0.5, x + 0.06, 3.3, T.z0 - 0.46, MUL);
    }
    // the end walls follow the roof's curve
    for (const [x, s] of [[T.x0, -1], [T.x1, 1]]) {
      for (let z = T.z0; z < T.z1 - 0.01; z += 2) {
        const za = s > 0 ? z + 2 : z, zb = s > 0 ? z : z + 2;
        q(b, [x, 0.15, za], [x, 0.15, zb], [x, roofY(zb) - 0.4, zb], [x, roofY(za) - 0.4, za], C('#e7e2d6'));
      }
      for (let y = 2; y < 12; y += 3) fbox(b, ID, x + s * 0.02 - 0.05, y, T.z0, x + s * 0.02 + 0.05, y + 0.25, T.z1, C('#cfc8b9'));
    }
    // the roof: a wave from the drop-off to the apron, overhanging both, white on top with a dark fascia
    const RF = C('#f4f4f2'), UND = C('#d7d3ca'), FAS = C('#7b8792');
    for (let z = RZ0; z < RZ1 - 0.01; z += 2) {
      const ya = roofY(z), yb = roofY(z + 2);
      q(b, [RX0, ya, z + 0], [RX0, yb, z + 2], [RX1, yb, z + 2], [RX1, ya, z], RF);
      q(b, [RX1, ya - 0.9, z], [RX1, yb - 0.9, z + 2], [RX0, yb - 0.9, z + 2], [RX0, ya - 0.9, z], UND);
      for (const [x, s] of [[RX0, -1], [RX1, 1]]) {
        const P = [[x, ya - 0.9, z], [x, yb - 0.9, z + 2], [x, yb, z + 2], [x, ya, z]];
        if (s > 0) q(b, P[0], P[3], P[2], P[1], FAS); else q(b, ...P, FAS);
      }
    }
    for (const [z, s] of [[RZ0, -1], [RZ1, 1]]) { const y = roofY(z); if (s > 0) q(b, [RX0, y - 0.9, z], [RX1, y - 0.9, z], [RX1, y, z], [RX0, y, z], FAS); else q(b, [RX1, y - 0.9, z], [RX0, y - 0.9, z], [RX0, y, z], [RX1, y, z], FAS); }
    // skylight strip along the crest
    q(glass, [RX0 + 4, roofY(T.z0 + 15) + 0.05, T.z0 + 15], [RX0 + 4, roofY(T.z0 + 21) + 0.05, T.z0 + 21], [RX1 - 4, roofY(T.z0 + 21) + 0.05, T.z0 + 21], [RX1 - 4, roofY(T.z0 + 15) + 0.05, T.z0 + 15], C('#86b8d4'));
    // columns under the apron overhang; the drop-off canopy on its posts
    for (let x = T.x0 + 4; x < T.x1; x += 12) cyl(b, ID, x, T.z1 + 4, 0.35, 0.35, 0.15, roofY(T.z1 + 4) - 0.9, MUL, 8, false);
    { const c = AP.curb, y = 4.5;
      fbox(b, ID, c.x0 - 2, y, c.z0, c.x1 + 2, y + 0.55, T.z0, C('#eef0f2'), C('#c9cdd2'));
      fbox(b, ID, c.x0 - 2, y + 0.55, c.z0, c.x1 + 2, y + 0.75, c.z0 + 0.4, NAVY);
      for (let x = c.x0 + 4; x < c.x1; x += 12) cyl(b, ID, x, c.z0 + 1.2, 0.3, 0.3, 0.15, y, MUL, 8, false);
      // benches and planters along the kerb
      for (let x = c.x0 + 10; x < c.x1 - 4; x += 12) { fbox(b, ID, x - 1.4, 0.3, c.z1 - 3.6, x + 1.4, 0.75, c.z1 - 3.0, C('#7a5a3c')); fbox(b, ID, x + 4, 0.3, c.z1 - 4.2, x + 5.6, 1.0, c.z1 - 2.6, C('#a9a397')); }
    }

    // ---------- jet bridges and parked airliners ----------
    for (const g of AP.gates) {
      const R = [g.x + 10, T.z1 + 8], E = [g.x + 3.9, T.z1 + 22.5], H = Math.atan2(E[0] - R[0], E[1] - R[1]), len = Math.hypot(E[0] - R[0], E[1] - R[1]);
      cyl(b, ID, R[0], R[1], 1.0, 1.0, 0.15, 3.1, STEEL, 10, false);
      cyl(b, ID, R[0], R[1], 2.3, 2.3, 3.1, 6.6, C('#e3e6e9'), 14);
      fbox(b, ID, R[0] - 1.4, 3.3, T.z1, R[0] + 1.4, 6.3, R[1] - 2, C('#e3e6e9'));              // fixed link from the terminal
      // the telescoping tunnel in three sections, each a little bigger
      const F = frame(R[0], 0, R[1], H);
      [[2.0, 0.42 * len, 1.25], [0.42 * len - 0.3, 0.75 * len, 1.33], [0.75 * len - 0.3, len - 1.2, 1.41]].forEach(([z0, z1, w], i) => {
        fbox(b, F, -w, 3.25 - i * 0.04, z0, w, 6.0 + i * 0.04, z1, C(['#dfe3e7', '#d4d9de', '#cad0d6'][i]));
        q(glass, F(w + 0.01, 4.4, z0 + 0.3), F(w + 0.01, 4.4, z1 - 0.3), F(w + 0.01, 5.4, z1 - 0.3), F(w + 0.01, 5.4, z0 + 0.3), GLD);
        q(glass, F(-w - 0.01, 4.4, z1 - 0.3), F(-w - 0.01, 4.4, z0 + 0.3), F(-w - 0.01, 5.4, z0 + 0.3), F(-w - 0.01, 5.4, z1 - 0.3), GLD);
      });
      // cab against the jet's door, with a canopy; the wheeled leg under the outer section
      const Fc = frame(E[0], 0, E[1], -Math.PI / 2);
      fbox(b, Fc, -1.9, 3.1, -1.6, 1.9, 6.3, 0.9, C('#c4cbd2'));
      fbox(b, Fc, -1.6, 3.5, 0.9, 1.6, 5.9, 1.75, C('#555d66'));
      const lx = R[0] + (E[0] - R[0]) * 0.75, lz = R[1] + (E[1] - R[1]) * 0.75;
      for (const d of [-0.6, 0.6]) fbox(b, frame(lx, 0, lz, H), d - 0.14, 0.9, -0.2, d + 0.14, 3.2, 0.2, STEEL);
      fbox(b, frame(lx, 0, lz, H), -1.3, 0.15, -0.45, 1.3, 0.95, 0.45, C('#3b4148'));
      // the airliner, nose to the terminal
      const J = AP.jets.find(j => j.x === g.x);
      airliner(b, glass, frame(J.x, 0, J.z, J.h));
      // painted lead-in line and stop bar
      ground.flat(g.x - 0.2, T.z1 + 10, g.x + 0.2, AP.apron.z1 - 30, 0.17, YEL);
      ground.flat(g.x - 2.5, T.z1 + 14.2, g.x + 2.5, T.z1 + 14.7, 0.17, YEL);
      ground.flat(g.x - 15, J.z + 16, g.x + 15, J.z + 16.4, 0.17, C('#d33d3d'));
    }
    // service road behind the gates, painted
    for (let x = AP.apron.x0 + 2; x < AP.apron.x1 - 2; x += 6) ground.flat(x, T.z1 + 10.8, x + 3, T.z1 + 11.0, 0.17, line);

    // ---------- control tower ----------
    { const t = AP.tower, x = t.x, z = t.z;
      fbox(b, ID, x - 6, 0.15, z - 6, x + 6, 6, z + 6, C('#e9e6df'), C('#b9b4a8'));
      q(glass, [x - 4, 0.4, z + 6.01], [x + 4, 0.4, z + 6.01], [x + 4, 5.2, z + 6.01], [x - 4, 5.2, z + 6.01], GLD);
      q(glass, [x + 4, 0.4, z - 6.01], [x - 4, 0.4, z - 6.01], [x - 4, 5.2, z - 6.01], [x + 4, 5.2, z - 6.01], GLD);
      cyl(b, ID, x, z, 2.6, 2.4, 6, 29, C('#ebe8e1'), 12, false);
      for (let y = 9; y < 28; y += 4) q(glass, [x - 0.5, y, z + 2.52], [x + 0.5, y, z + 2.52], [x + 0.5, y + 1.6, z + 2.52], [x - 0.5, y + 1.6, z + 2.52], GLD);
      cyl(b, ID, x, z, 2.4, 5.0, 29, 31, C('#d9d6cf'), 8);                           // the flare under the cab
      cyl(glass, ID, x, z, 4.6, 5.2, 31, 35, C('#3d6a88'), 8, false);                // slanted glass cab
      for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * Math.PI * 2; fbox(b, frame(x, 0, z, a), -0.12, 31, 4.6, 0.12, 35, 5.25, MUL); }
      cyl(b, ID, x, z, 5.6, 5.6, 35, 35.8, C('#4f5961'), 8);
      cyl(b, ID, x, z, 4.4, 2.0, 35.8, 36.6, C('#dcdad4'), 8);
      cyl(b, ID, x, z, 0.12, 0.08, 36.6, 42, STEEL, 6);
      fbox(b, ID, x - 1.6, 36.6, z - 0.06, x + 1.6, 36.8, z + 0.06, STEEL);
      AP.beacon = [x, 42.2, z];
    }

    // ---------- hangar: barrel roof, ribbed sides, big doors on the apron side ----------
    { const H = AP.hangar, cx = (H.x0 + H.x1) / 2, hw = (H.x1 - H.x0) / 2, yOf = x => 10 + 8 * Math.sqrt(Math.max(0, 1 - ((x - cx) / hw) ** 2));
      const SH = C('#c9ccd0'), RIB = C('#b2b6bb');
      for (let x = H.x0; x < H.x1 - 0.01; x += 4) {
        const ya = yOf(x), yb = yOf(x + 4);
        q(b, [x, ya, H.z0 - 0.5], [x, ya, H.z1 + 0.5], [x + 4, yb, H.z1 + 0.5], [x + 4, yb, H.z0 - 0.5], C('#a9b2ba'));
        for (const [z, s] of [[H.z0, -1], [H.z1, 1]]) {
          const P = [[x, 0.15, z], [x + 4, 0.15, z], [x + 4, yb, z], [x, ya, z]];
          if (s > 0) q(b, ...P, SH); else q(b, P[1], P[0], P[3], P[2], SH);
        }
        fbox(b, ID, x - 0.12, yOf(x) - 0.2, H.z0 - 0.6, x + 0.12, yOf(x) + 0.12, H.z1 + 0.6, RIB);
      }
      for (const [x, s] of [[H.x0, -1], [H.x1, 1]]) { const P = [[x, 0.15, H.z0], [x, 0.15, H.z1], [x, 10, H.z1], [x, 10, H.z0]]; if (s > 0) q(b, P[1], P[0], P[3], P[2], SH); else q(b, ...P, SH); }
      // door panels on the north (apron) face, one slid half open showing the dark inside
      for (let x = H.x0 + 4; x < H.x1 - 4; x += 9) fbox(b, ID, x, 0.15, H.z0 - 0.7, x + 8.8, 12.5, H.z0 - 0.2, x > cx - 6 && x < cx + 4 ? C('#20262c') : C('#d9dcdf'));
      for (let x = H.x0 + 4; x < H.x1 - 4; x += 9) fbox(b, ID, x + 4.3, 0.15, H.z0 - 0.75, x + 4.5, 12.5, H.z0 - 0.68, RIB);
      fbox(b, ID, H.x0 + 3, 12.5, H.z0 - 1.0, H.x1 - 3, 13.2, H.z0 - 0.2, C('#8b939b'));
      ground.flat(H.x0 - 6, AP.apron.z1, H.x1 + 6, H.z0, 0.15, C('#b3b0a8'));             // concrete out to the apron
      for (let x = H.x0 + 6; x < H.x1 - 4; x += 16) ground.flat(x, H.z0 - 22, x + 0.3, H.z0 - 1, 0.17, YEL);
    }

    // ---------- fire station: red with white roller doors facing the taxiway ----------
    { const F = AP.fire;
      fbox(b, ID, F.x0, 0.15, F.z0, F.x1, 8, F.z1, C('#b23a32'), C('#8a8f94'));
      for (let k = 0; k < 3; k++) { const x = F.x0 + 1.5 + k * 7.2; fbox(b, ID, x, 0.15, F.z0 - 0.12, x + 6.2, 5.6, F.z0 + 0.02, C('#eceae5')); for (let y = 0.8; y < 5.5; y += 0.7) fbox(b, ID, x, y, F.z0 - 0.16, x + 6.2, y + 0.06, F.z0 - 0.1, C('#c9c7c2')); }
      q(glass, [F.x1 + 0.01, 3, F.z0 + 4], [F.x1 + 0.01, 3, F.z1 - 4], [F.x1 + 0.01, 6, F.z1 - 4], [F.x1 + 0.01, 6, F.z0 + 4], GLD);
      fbox(b, ID, F.x0 + 4, 8, F.z0 + 4, F.x0 + 8, 11, F.z0 + 8, C('#e9e6df'));                       // hose tower
      light('red', F.x0 + 6, 11.2, F.z0 + 6, 0.35);
    }

    // ---------- fuel farm: white tanks behind a low wall ----------
    { const TK = AP.tanks, x0 = Math.min(...TK.map(t => t.x)) - 7.5, x1 = Math.max(...TK.map(t => t.x)) + 7.5, z0 = Math.min(...TK.map(t => t.z)) - 8, z1 = Math.max(...TK.map(t => t.z)) + 8;
      for (const t of TK) {
        cyl(b, ID, t.x, t.z, 5, 5, 0.15, 8, C('#f2f1ec'), 18, false);
        cyl(b, ID, t.x, t.z, 5, 0.6, 8, 9.4, C('#e0ded7'), 18);
        for (const y of [2.6, 5.3]) cyl(b, ID, t.x, t.z, 5.03, 5.03, y, y + 0.25, C('#cfcbc0'), 18, false);
        for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 0.9, y = 0.6 + i * 0.75; fbox(b, frame(t.x, 0, t.z, a), -0.35, y, 5.0, 0.35, y + 0.1, 5.5, YEL); }
      }
      for (const [a, c, d, e] of [[x0, z0, x1, z0 + 0.4], [x0, z1 - 0.4, x1, z1], [x0, z0, x0 + 0.4, z1], [x1 - 0.4, z0, x1, z1]]) fbox(b, ID, a, 0.15, c, d, 1.1, e, C('#bdb7aa'));
      ground.flat(x0, z0, x1, z1, 0.14, C('#a7a296'));
    }

    // ---------- radar, windsock, light masts ----------
    { const r = AP.radar;
      for (const [a, c] of [[-1.6, -1.6], [1.6, -1.6], [1.6, 1.6], [-1.6, 1.6]]) { const F = (x, y, z) => [r.x + x * (1 - y / 22), y, r.z + z * (1 - y / 22)]; fbox(b, F, a - 0.12, 0.15, c - 0.12, a + 0.12, 13, c + 0.12, C('#d8d8d2')); }
      for (let y = 2; y < 13; y += 2.6) { const s = 1.6 * (1 - y / 22); fbox(b, ID, r.x - s, y, r.z - s, r.x + s, y + 0.15, r.z + s, C('#d8d8d2')); }
      fbox(b, ID, r.x - 1.3, 13, r.z - 1.3, r.x + 1.3, 14, r.z + 1.3, C('#e9e6df'));
    }
    const rad = new GeoB();
    fbox(rad, ID, -4.2, 0, -0.18, 4.2, 1.7, 0.18, C('#eeeeea')); fbox(rad, ID, -0.3, -0.5, -0.6, 0.3, 0, 0.6, STEEL);
    for (let x = -4; x < 4.1; x += 0.8) fbox(rad, ID, x - 0.04, 0, 0.18, x + 0.04, 1.7, 0.26, C('#9aa3ab'));
    { const s = AP.sock; cyl(b, ID, s.x, s.z, 0.1, 0.08, 0.15, 7.4, C('#e2e2dc'), 6); fbox(b, ID, s.x - 1.2, 0.15, s.z - 1.2, s.x + 1.2, 0.3, s.z + 1.2, C('#d9d4c8')); }
    const sockG = new GeoB();
    tube(sockG, ID, 0, [[0, 0.55, 0], [1.1, 0.48, 0], [2.2, 0.41, 0], [3.3, 0.34, 0], [4.4, 0.27, 0]], (z) => (Math.floor(z / 1.1) % 2 ? C('#f4f4f2') : C('#ff6a1a')), 10);
    for (const [x, z] of AP.masts) {
      cyl(b, ID, x, z, 0.32, 0.22, 0.15, 20, C('#b8bec4'), 8);
      fbox(b, ID, x - 2.4, 20, z - 0.25, x + 2.4, 20.3, z + 0.25, STEEL);
      for (const dx of [-1.8, -0.6, 0.6, 1.8]) light('flood', x + dx, 19.8, z, 0.42);
    }
    AP.sockAt = [AP.sock.x, 7.1, AP.sock.z];

    // ---------- apron props ----------
    for (const p of AP.props) prop(b, glass, p.k, frame(p.x, 0, p.z, p.h));
    for (const [x, z] of [[742, 250], [746, 250], [806, 250], [810, 250], [770, 330], [774, 333]]) cyl(b, ID, x, z, 0.22, 0.02, 0.15, 0.85, ORANGE, 6);

    // ---------- runway and taxiway lights ----------
    const R = AP.run, TX = AP.taxi;
    for (let z = R.z0 + 4; z <= R.z1 - 4; z += 30) for (const x of [R.x0 - 1, R.x1 + 1]) light('white', x, 0.45, z);
    for (let x = R.x0 + 2; x <= R.x1 - 2; x += 3) { light('green', x, 0.45, R.z0 - 1.5); light('red', x, 0.45, R.z1 + 1.5); }
    for (let z = TX.z0 - 1; z <= TX.z1 + 1; z += TX.z1 - TX.z0 + 2) for (let x = TX.x0 - 30; x <= TX.x1; x += 10) light('blue', x, 0.4, z);
    // approach lights past the south end of the runway (the north end runs into the city's edge)
    const rc = (R.x0 + R.x1) / 2;
    for (let z = R.z1 + 12; z < W.bounds.z1 - 6; z += 15) { for (let dx = -6; dx <= 6; dx += 2) light('white', rc + dx, 1.1, z, 0.3); fbox(b, ID, rc - 7, 0.15, z - 0.1, rc + 7, 0.95, z + 0.1, C('#d33d3d')); }

    // ---------- meshes ----------
    scene.add(ground.mesh(new THREE.MeshLambertMaterial({ vertexColors: true }), false));
    const solid = b.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); scene.add(solid);
    const gm = new THREE.MeshPhongMaterial({ vertexColors: true, side: THREE.DoubleSide, shininess: 90, specular: 0x9fc4dc, emissive: 0x8a6a3a, emissiveIntensity: 0 });
    W.nightMats.push(gm); const gl = glass.mesh(gm, false); scene.add(gl);
    // the radar head turns and the windsock swings; both are their own meshes
    AP.radarMesh = rad.mesh(new THREE.MeshLambertMaterial({ vertexColors: true })); AP.radarMesh.matrixAutoUpdate = true; AP.radarMesh.position.set(AP.radar.x, 14.5, AP.radar.z); scene.add(AP.radarMesh);
    AP.sockMesh = sockG.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); AP.sockMesh.matrixAutoUpdate = true; AP.sockMesh.position.set(...AP.sockAt); scene.add(AP.sockMesh);
    // little lamps: dim by day, lit at night; the tower beacon and the fire station light blink
    const LC = { white: 0xfff4d6, green: 0x3cff6a, red: 0xff3030, blue: 0x4a7dff, flood: 0xfff1c9 }, box = new THREE.BoxGeometry(1, 1, 1), dummy = new THREE.Object3D();
    for (const [k, list] of Object.entries(lights)) {
      const used = list.filter(l => l[3] > 0); if (!used.length) continue;
      const mat = new THREE.MeshLambertMaterial({ color: LC[k], emissive: LC[k], emissiveIntensity: 0 }); W.nightMats.push(mat);
      const m = new THREE.InstancedMesh(box, mat, used.length);
      used.forEach(([x, y, z, s], i) => { dummy.position.set(x, y, z); dummy.scale.set(s, k === 'flood' ? s * 0.5 : s, s); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); });
      scene.add(m);
    }
    AP.beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2020 });
    const bc = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), AP.beaconMat); bc.position.set(...AP.beacon); scene.add(bc);
  };

  // radar sweep, windsock in the breeze, blinking beacon
  let t = 0;
  W.airportTick = (dt) => {
    const AP = W.airport; if (!AP || !AP.radarMesh) return; t += dt;
    AP.radarMesh.rotation.y += dt * 1.6;
    AP.sockMesh.rotation.set(0.25 + Math.sin(t * 1.3) * 0.08, 2.2 + Math.sin(t * 0.37) * 0.35, 0);
    AP.beaconMat.color.setHex(Math.sin(t * 4) > 0 ? 0xff2020 : 0x3a0808);
  };
})();
