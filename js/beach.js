// The beach, how it looks: textured sand that darkens toward the water, foam washing up the shore, and
// the things people bring: striped umbrellas, towels, loungers, coolers and beach balls; lifeguard
// towers with surfboards, a volleyball court, boardwalks with showers and bins, rocks and sandcastles.
// Where they stand (and their collision) is set in js/world.js (W.beach).
(() => {
  const W = G.world, GeoB = W.GeoB, C = hex => new THREE.Color(hex);
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const q = (b, a, c, d, e, col) => b.quad(a, c, d, e, norm(cross(sub(c, a), sub(d, a))), col);
  const box = (b, x0, y0, z0, x1, y1, z1, col) => {
    q(b, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col); q(b, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col);
    q(b, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col); q(b, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col);
    q(b, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], col);
  };
  const cyl = (b, x, z, r0, r1, y0, y1, col, seg = 8) => {
    for (let k = 0; k < seg; k++) {
      const a0 = k / seg * Math.PI * 2, a1 = (k + 1) / seg * Math.PI * 2, P = (a, r, y) => [x + Math.sin(a) * r, y, z + Math.cos(a) * r];
      q(b, P(a0, r0, y0), P(a1, r0, y0), P(a1, r1, y1), P(a0, r1, y1), col);
      if (r1 > 0) b.tri([x, y1, z], P(a0, r1, y1), P(a1, r1, y1), [0, 1, 0], col);
    }
  };
  const canvas = (w, h, draw) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };

  const STRIPES = [['#e63946', '#fdf6e9'], ['#2f6fd6', '#fdf6e9'], ['#ffb703', '#fb8500'], ['#2a9d8f', '#fdf6e9'], ['#ff5fa2', '#fdf6e9']];
  const TOWELS = [['#2f6fd6', '#ffffff', '#ff9a2e'], ['#ff5fa2', '#ffd166', '#ff5fa2'], ['#2a9d8f', '#e9f5db', '#2a9d8f'], ['#e63946', '#ffffff', '#1d3557'], ['#8338ec', '#ffbe0b', '#8338ec']];
  let foam, foamMat, wet;

  W.buildBeach = (scene) => {
    const BE = W.beach; if (!BE) return;
    const B = W.bounds, b = new GeoB(), flat = new GeoB();
    // sand: grains and ripples on a warm base, then darker wet sand toward the water
    const sandTex = canvas(256, 256, (g, w, h) => {
      g.fillStyle = '#dcc28a'; g.fillRect(0, 0, w, h);
      const r = G.rng(91);
      for (let i = 0; i < 5000; i++) { const v = r(); g.fillStyle = v < 0.5 ? 'rgba(160,128,80,0.25)' : v < 0.85 ? 'rgba(255,240,205,0.3)' : 'rgba(120,100,70,0.35)'; g.fillRect(r() * w, r() * h, 1 + r() * 1.5, 1 + r() * 1.5); }
      g.strokeStyle = 'rgba(170,140,90,0.18)'; g.lineWidth = 2;
      for (let y = 8; y < h; y += 22) { g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x / 256 * Math.PI * 4 + y) * 4); g.stroke(); }
    });
    sandTex.repeat.set((B.x1 - B.x0) / 12, (BE.z1 - BE.z0) / 12);
    const sand = new THREE.Mesh(new THREE.PlaneGeometry(B.x1 - B.x0, BE.z1 - BE.z0), new THREE.MeshLambertMaterial({ map: sandTex }));
    sand.rotation.x = -Math.PI / 2; sand.position.set((B.x0 + B.x1) / 2, 0.15, (BE.z0 + BE.z1) / 2); sand.receiveShadow = true; scene.add(sand);
    const wetTex = canvas(4, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#000'); gr.addColorStop(0.7, '#9a9a9a'); gr.addColorStop(1, '#fff'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    wet = new THREE.Mesh(new THREE.PlaneGeometry(B.x1 - B.x0, 12), new THREE.MeshLambertMaterial({ color: 0x8c7448, transparent: true, opacity: 0.6, alphaMap: wetTex, depthWrite: false }));
    wet.rotation.x = -Math.PI / 2; wet.position.set((B.x0 + B.x1) / 2, 0.165, BE.z1 - 6); wet.receiveShadow = true; scene.add(wet);
    // foam: a broken white line where the water meets the sand, washing in and out
    const foamTex = canvas(512, 32, (g, w, h) => {
      const r = G.rng(17); g.clearRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) { const x = r() * w, y = h * (0.2 + 0.6 * r()), s = 1 + r() * 4; g.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.6})`; g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill(); }
    });
    foamTex.repeat.set((B.x1 - B.x0) / 40, 1);
    foamMat = new THREE.MeshBasicMaterial({ map: foamTex, transparent: true, opacity: 0.85, depthWrite: false });
    foam = new THREE.Mesh(new THREE.PlaneGeometry(B.x1 - B.x0, 2.4), foamMat);
    foam.rotation.x = -Math.PI / 2 + Math.atan(0.25);   // tilted to lie on the slope
    foam.position.set((B.x0 + B.x1) / 2, W.SEA_Y + 0.03, BE.z1 + (0.13 - W.SEA_Y) / 0.25); foam.renderOrder = 2; scene.add(foam);
    foam.userData.z = foam.position.z;

    const WOOD = C('#a87a4f'), WOOD2 = C('#8c6440'), STEEL = C('#b8bec4'), WHITE = C('#f6f4ef');
    // boardwalks from the promenade, a shower at the end and a bin at the start
    for (const w of BE.walks) {
      for (let z = BE.z0; z < w.z1; z += 0.6) flat.flat(w.x - 1.5, z, w.x + 1.5, z + 0.52, 0.2, (Math.floor(z / 0.6) % 2) ? WOOD : WOOD2);
      box(b, w.x - 1.6, 0.13, BE.z0, w.x + 1.6, 0.18, w.z1, C('#6e4f33'));
      const sx = w.x + 2.6, sz = BE.z0 + 27;
      box(b, sx - 0.7, 0.13, sz - 0.7, sx + 0.7, 0.22, sz + 0.7, C('#cfc9bc'));
      cyl(b, sx, sz, 0.07, 0.07, 0.2, 2.5, STEEL, 6); box(b, sx - 0.04, 2.42, sz - 0.04, sx + 0.04, 2.5, sz + 0.55, STEEL); cyl(b, sx, sz + 0.55, 0.16, 0.02, 2.48, 2.3, STEEL, 6);
      cyl(b, w.x - 2.6, BE.z0 + 5, 0.33, 0.3, 0.13, 1.0, C('#2a7d5b'), 8); cyl(b, w.x - 2.6, BE.z0 + 5, 0.36, 0.0, 1.0, 1.08, C('#1f5e44'), 8);
    }
    // lifeguard towers: stilts, a red and white hut with a ramp, a flag, and a surfboard rack beside each
    for (const t of BE.towers) {
      const { x, z } = t, RED = C('#d62828');
      for (const [a, c] of [[-1.3, -1.3], [1.3, -1.3], [1.3, 1.3], [-1.3, 1.3]]) box(b, x + a - 0.1, 0.13, z + c - 0.1, x + a + 0.1, 2.4, z + c + 0.1, WHITE);
      box(b, x - 1.6, 2.4, z - 1.6, x + 1.6, 2.55, z + 1.6, WOOD);
      box(b, x - 1.15, 2.55, z - 1.1, x + 1.15, 3.2, z + 1.1, RED);
      box(b, x - 1.15, 3.2, z - 1.1, x + 1.15, 3.6, z + 1.1, C('#2b3136'));                         // window band
      box(b, x - 1.15, 3.6, z - 1.1, x + 1.15, 4.3, z + 1.1, WHITE);
      box(b, x - 1.5, 4.3, z - 1.45, x + 1.5, 4.5, z + 1.45, RED);
      for (const s of [-1, 1]) box(b, x - 1.6, 2.55, z + s * 1.55 - 0.04, x + 1.6, 3.4, z + s * 1.55 + 0.04, WHITE);
      // ramp down toward the promenade
      const r0 = [z - 1.6, 2.45], r1 = [z - 6.2, 0.15];
      q(b, [x - 0.6, r0[1], r0[0]], [x + 0.6, r0[1], r0[0]], [x + 0.6, r1[1], r1[0]], [x - 0.6, r1[1], r1[0]], WOOD);
      q(b, [x + 0.6, r1[1], r1[0]], [x - 0.6, r1[1], r1[0]], [x - 0.6, r0[1], r0[0]], [x + 0.6, r0[1], r0[0]], WOOD2);
      cyl(b, x + 1.3, z + 1.3, 0.04, 0.04, 4.5, 6.6, STEEL, 5);
      q(b, [x + 1.3, 6.0, z + 1.3], [x + 1.3, 6.0, z + 2.5], [x + 1.3, 6.6, z + 2.5], [x + 1.3, 6.6, z + 1.3], RED);
      q(b, [x + 1.3, 6.6, z + 1.3], [x + 1.3, 6.6, z + 2.5], [x + 1.3, 6.0, z + 2.5], [x + 1.3, 6.0, z + 1.3], RED);
    }
    // surfboards stuck in the sand, nose up
    const SURF = ['#ff9a2e', '#2f6fd6', '#ff5fa2'];
    for (const s of BE.boards) {
      const pts = [[0, 0], [0.26, 0.3], [0.3, 1.1], [0.22, 1.9], [0, 2.25]], col = C(SURF[s.c % 3]), y0 = -0.3;
      for (const sd of [-1, 1]) for (let i = 0; i + 1 < pts.length; i++) {
        const [xa, ya] = pts[i], [xb, yb] = pts[i + 1];
        q(b, [s.x, y0 + ya, s.z], [s.x + sd * xa, y0 + ya, s.z], [s.x + sd * xb, y0 + yb, s.z], [s.x, y0 + yb, s.z], col);
        q(b, [s.x, y0 + yb, s.z], [s.x + sd * xb, y0 + yb, s.z], [s.x + sd * xa, y0 + ya, s.z], [s.x, y0 + ya, s.z], col);
      }
      box(b, s.x - 0.03, 0.5, s.z - 0.04, s.x + 0.03, 1.8, s.z + 0.04, WHITE);
    }
    // volleyball court: rope lines, two poles and a net
    { const { x, z } = BE.court, BL = C('#1d6fb8');
      for (const [a, c, d, e] of [[x - 8, z - 4, x + 8, z - 3.9], [x - 8, z + 3.9, x + 8, z + 4], [x - 8, z - 4, x - 7.9, z + 4], [x + 7.9, z - 4, x + 8, z + 4]]) flat.flat(a, c, d, e, 0.19, BL);
      for (const pz of [z - 4, z + 4]) cyl(b, x, pz, 0.07, 0.07, 0.13, 2.5, STEEL, 6);
      for (let y = 1.5; y <= 2.45; y += 0.19) box(b, x - 0.01, y, z - 4, x + 0.01, y + 0.025, z + 4, C('#222222'));
      for (let pz = z - 4; pz <= z + 4; pz += 0.2) box(b, x - 0.01, 1.5, pz, x + 0.01, 2.45, pz + 0.025, C('#222222'));
      box(b, x - 0.02, 2.4, z - 4, x + 0.02, 2.5, z + 4, WHITE);
    }
    // umbrellas with towels, loungers or a cooler
    const balls = [];
    for (const s of BE.spots) {
      const { x, z } = s, [ca, cb] = STRIPES[s.c].map(C), H = 2.55, R = 1.7, seg = 10;
      cyl(b, x, z, 0.035, 0.035, 0.13, H + 0.25, WHITE, 5);
      for (let k = 0; k < seg; k++) {
        const a0 = k / seg * Math.PI * 2, a1 = (k + 1) / seg * Math.PI * 2, col = k % 2 ? ca : cb;
        const P = (a, r, y) => [x + Math.sin(a) * r, y, z + Math.cos(a) * r];
        q(b, [x, H + 0.25, z], [x, H + 0.25, z], P(a1, R, H - 0.35), P(a0, R, H - 0.35), col);
        q(b, P(a0, R, H - 0.35), P(a1, R, H - 0.35), [x, H + 0.25, z], [x, H + 0.25, z], col);
        q(b, P(a0, R, H - 0.35), P(a1, R, H - 0.35), P(a1, R, H - 0.55), P(a0, R, H - 0.55), col);
      }
      if (s.kind === 'towels' || s.kind === 'cooler') {
        const n = s.kind === 'towels' ? 2 : 1;
        for (let i = 0; i < n; i++) {
          const tx = x - 0.7 + i * 1.5 + (n === 1 ? 0.7 : 0), cols = TOWELS[(s.c + i * 2) % TOWELS.length].map(C);
          for (let k = 0; k < 6; k++) flat.flat(tx - 0.5, z + 0.5 + k * 0.32, tx + 0.5, z + 0.5 + (k + 1) * 0.32, 0.19 + i * 0.01, cols[k % 3]);
        }
        if (s.kind === 'cooler') { box(b, x + 1.0, 0.13, z - 0.6, x + 1.55, 0.5, z - 0.2, C('#2f6fd6')); box(b, x + 0.98, 0.5, z - 0.62, x + 1.57, 0.58, z - 0.18, WHITE); }
      } else {
        for (const dx of [-1.1, 1.1]) {
          const lx = x + dx, L = WHITE;
          box(b, lx - 0.33, 0.35, z + 1.0, lx + 0.33, 0.42, z + 2.4, L);                             // seat, feet toward the sea
          q(b, [lx - 0.33, 0.42, z + 1.0], [lx + 0.33, 0.42, z + 1.0], [lx + 0.33, 0.95, z + 0.45], [lx - 0.33, 0.95, z + 0.45], L);
          q(b, [lx + 0.33, 0.95, z + 0.45], [lx - 0.33, 0.95, z + 0.45], [lx - 0.33, 0.42, z + 1.0], [lx + 0.33, 0.42, z + 1.0], C('#d9d6cf'));
          for (const [a, c] of [[-0.28, 1.05], [0.28, 1.05], [-0.28, 2.3], [0.28, 2.3]]) box(b, lx + a - 0.03, 0.13, z + c - 0.03, lx + a + 0.03, 0.35, z + c + 0.03, C('#c9c6bf'));
          flat.flat(lx - 0.28, z + 1.05, lx + 0.28, z + 2.35, 0.43, C(STRIPES[(s.c + 2) % 5][0]));       // a towel on the lounger
        }
      }
      if (s.ball) balls.push([x + 2.2, z + 2.6, s.c]);
    }
    // rocks at both ends, sandcastles near the water
    const rockGeo = new THREE.IcosahedronGeometry(1, 0), rockMat = new THREE.MeshLambertMaterial({ color: 0x8a8578, flatShading: true });
    for (const r of BE.rocks) { const m = new THREE.Mesh(rockGeo, rockMat); m.position.set(r.x, r.r * 0.25, r.z); m.scale.set(r.r, r.r * 0.65, r.r * 0.85); m.rotation.y = r.a; m.castShadow = m.receiveShadow = true; scene.add(m); }
    const CS = C('#c9ad74');
    for (const c of BE.castles) {
      box(b, c.x - 1.0, 0.13, c.z - 0.8, c.x + 1.0, 0.45, c.z + 0.8, CS);
      for (const [a, d] of [[-1, -0.8], [1, -0.8], [-1, 0.8], [1, 0.8]]) { cyl(b, c.x + a, c.z + d, 0.28, 0.24, 0.13, 0.8, CS, 7); cyl(b, c.x + a, c.z + d, 0.26, 0.0, 0.8, 1.05, CS, 7); }
      cyl(b, c.x, c.z, 0.4, 0.32, 0.45, 1.2, CS, 8); cyl(b, c.x, c.z, 0.36, 0.0, 1.2, 1.6, CS, 8);
      box(b, c.x - 0.01, 1.6, c.z - 0.01, c.x + 0.01, 1.95, c.z + 0.01, WHITE);
      q(b, [c.x, 1.95, c.z], [c.x, 1.8, c.z], [c.x, 1.8, c.z + 0.3], [c.x, 1.95, c.z + 0.3], C('#e63946'));
      q(b, [c.x, 1.95, c.z + 0.3], [c.x, 1.8, c.z + 0.3], [c.x, 1.8, c.z], [c.x, 1.95, c.z], C('#e63946'));
      for (const dx of [-1.6, 1.4]) box(b, c.x + dx, 0.13, c.z + 0.6, c.x + dx + 0.3, 0.42, c.z + 0.85, C(dx < 0 ? '#ffb703' : '#2a9d8f'));   // buckets
    }
    // beach balls in two colours
    for (const [x, z, k] of balls) {
      const g = new THREE.SphereGeometry(0.3, 12, 8), cols = [], A = C(STRIPES[k][0]), Bc = C('#ffffff'), pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) { const a = Math.atan2(pos.getX(i), pos.getZ(i)); const c = Math.floor((a + Math.PI) / (Math.PI / 3)) % 2 ? A : Bc; cols.push(c.r, c.g, c.b); }
      g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); m.position.set(x, 0.43, z); m.rotation.set(0.4, k, 0.2); m.castShadow = true; scene.add(m);
    }
    scene.add(flat.mesh(new THREE.MeshLambertMaterial({ vertexColors: true }), false));
    scene.add(b.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  };

  // the foam washes up the sand and back
  let t = 0;
  W.beachTick = (dt) => {
    if (!foam) return; t += dt;
    const s = Math.sin(t * 0.7);
    const z = foam.userData.z + 0.3 - (0.5 + 0.5 * s) * 2.8;
    foam.position.z = z; foam.position.y = 0.13 - 0.25 * (z - W.bounds.z1) + 0.04;
    foamMat.opacity = 0.55 + 0.35 * (0.5 + 0.5 * Math.cos(t * 0.7));
    foam.material.map.offset.x = Math.sin(t * 0.13) * 0.05;
  };
})();
