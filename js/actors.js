// Great Thief Adventure — people (player, pedestrians, cops on foot) and AI drivers
'use strict';
(() => {
const A = G.act = { peds: [] };
const W = () => G.world, V = () => G.veh;
const skins = ['#f1c7a5', '#d9a47c', '#a86f4c', '#7a4a2e', '#ffdbbf'];
const shirts = ['#ff6b5b', '#ffd166', '#06d6a0', '#118ab2', '#f78fb3', '#ffffff', '#8338ec', '#fb8500', '#3a86ff', '#ef476f'];
const pantsC = ['#2b2d42', '#3d405b', '#6c584c', '#1d3557', '#495057', '#e9d8a6'];
const hairs = ['#2b1d14', '#5a3825', '#c99a5b', '#111111', '#8d5b3a', '#e3c16f'];

const limb = (w, h, d, mat) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, -h / 2, 0); const m = new THREE.Mesh(g, mat); m.castShadow = true; return m; };
A.person = (o = {}) => {
  const M = G.veh.mat, root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const shirt = M(o.shirt || G.pick(shirts)), pants = M(o.pants || G.pick(pantsC)), skin = M(o.skin || G.pick(skins)), hair = M(o.hair || G.pick(hairs));
  const legL = limb(0.22, 0.86, 0.24, pants), legR = limb(0.22, 0.86, 0.24, pants);
  legL.position.set(-0.13, 0.9, 0); legR.position.set(0.13, 0.9, 0);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 0.3), shirt); torso.position.y = 1.22; torso.castShadow = true;
  const armL = limb(0.16, 0.66, 0.18, shirt), armR = limb(0.16, 0.66, 0.18, shirt);
  armL.position.set(-0.37, 1.5, 0); armR.position.set(0.37, 1.5, 0);
  const handL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.16), skin); handL.position.y = -0.7; armL.add(handL);
  const handR = handL.clone(); armR.add(handR);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.34), skin); head.position.y = 1.73; head.castShadow = true;
  const hr = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.12, 0.37), hair); hr.position.y = 0.19; head.add(hr);
  let cap = null;
  if (o.cap) { cap = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.5), M(o.cap)); cap.position.set(0, 0.24, 0.05); head.add(cap); }
  body.add(legL, legR, torso, armL, armR, head);
  return { root, body, legL, legR, armL, armR, torso, head, cap, phase: Math.random() * 6 };
};
A.animate = (m, speed, dt) => {
  if (m.anim) {
    const an = m.anim; if (an.lock > 0) { an.lock -= dt; an.mixer.update(dt); return; }   // a punch or a shot plays out first
    const k = speed < 0.4 ? (m.armed ? 'rifleIdle' : 'idle') : speed < 2.6 ? (m.armed ? 'rifleWalk' : 'walk') : m.armed ? 'rifleRun' : 'run', v = an.v(k);   // armed: a clerk's shotgun
    an.play(k, v ? G.clamp(speed / v, 0.6, 2.3) : 1); an.mixer.update(dt); return;
  }
  m.phase += dt * (2 + speed * 2.2);
  const a = Math.min(1, speed / 3) * 0.75;
  m.legL.rotation.x = Math.sin(m.phase) * a; m.legR.rotation.x = -Math.sin(m.phase) * a;
  m.armL.rotation.x = -Math.sin(m.phase) * a * 0.9; m.armR.rotation.x = Math.sin(m.phase) * a * 0.9;
  m.body.position.y = Math.abs(Math.sin(m.phase)) * 0.05 * Math.min(1, speed / 2);
};

// the player: the rigged blue figure (js/hero.js), a skinned mesh. The game swings armL/armR/legL/legR like
// A.person's limbs (walking, punching, the gun pose); each frame those turns are handed to the rig's upper-arm
// and thigh bones about their joints, so shoulders and hips bend smoothly.
const WHITE = '#f0efea'; // the player: a plain white figure
let heroGeo = null;
const heroMats = {};   // one material per look, shared by everyone wearing it
// The figure's clothes are painted per pixel from the bind pose (T-pose, y up, metres), not per triangle, so hems are
// clean straight lines: trousers below the waist, skin past the cuffs (the hands) and above the collar (round the neck);
// the shirt in between. Where those lines fall comes with the model (G.heroModel.cloth: cuff |x|, collar y, waist y). Phong lights every pixel, so the low-poly body shades smoothly.
const CLOTH_VS = ['#include <begin_vertex>', '#include <begin_vertex>\nvBind = position;'];
const CLOTH_FS = ['vec4 diffuseColor = vec4( diffuse, opacity );', `
  vec3 bp = vBind;
  float cuffD = abs(bp.x) - uCut.x, collarD = bp.y - uCut.y, waistD = uCut.z - bp.y;   // the collar rings the neck just above the shoulders
  float wC = max(fwidth(cuffD), 1e-4), wN = max(fwidth(collarD), 1e-4), wW = max(fwidth(waistD), 1e-4);
  float pantsK = smoothstep(-wW, wW, waistD), skinK = max(smoothstep(-wC, wC, cuffD), smoothstep(-wN, wN, collarD));
  vec3 cloth = mix(mix(uShirt, uPants, pantsK), uSkin, skinK);
  vec4 diffuseColor = vec4( cloth, opacity );`];
const clothMat = (shirt, pants, skin) => {
  const c = G.heroModel.cloth || [0.68, 1.35, 0.80];
  const u = { uShirt: { value: new THREE.Color(shirt) }, uPants: { value: new THREE.Color(pants) }, uSkin: { value: new THREE.Color(skin) }, uCut: { value: new THREE.Vector3(c[0], c[1], c[2]) } };
  const mat = new THREE.MeshPhongMaterial({ skinning: true, shininess: 10, specular: 0x161616 });
  mat.extensions = { derivatives: true }; mat.userData.u = u;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, mat.userData.u);
    sh.vertexShader = 'varying vec3 vBind;\n' + sh.vertexShader.replace(CLOTH_VS[0], CLOTH_VS[1]);
    sh.fragmentShader = 'uniform vec3 uShirt;\nuniform vec3 uPants;\nuniform vec3 uSkin;\nuniform vec3 uCut;\nvarying vec3 vBind;\n' + sh.fragmentShader.replace(CLOTH_FS[0], CLOTH_FS[1]);
  };
  return mat;
};
A.hero = (o) => {
  const H = G.heroModel;
  if (!heroGeo) {
    const g = heroGeo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(H.p.map(v => v / 1000), 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(H.n.map(v => v / 100), 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(H.j, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(H.w.map(v => v / 255), 4));
    g.setIndex(H.i);
    // smooth shading: fresh normals, averaged across vertices that share a spot (the model's seams), so the low-poly
    // body reads as smooth cloth instead of facets
    g.computeVertexNormals();
    const P = g.attributes.position, N = g.attributes.normal, key = i => Math.round(P.getX(i) * 2000) + ',' + Math.round(P.getY(i) * 2000) + ',' + Math.round(P.getZ(i) * 2000), acc = {};
    for (let i = 0; i < P.count; i++) { const a = acc[key(i)] || (acc[key(i)] = [0, 0, 0]); a[0] += N.getX(i); a[1] += N.getY(i); a[2] += N.getZ(i); }
    for (let i = 0; i < P.count; i++) { const a = acc[key(i)], l = Math.hypot(a[0], a[1], a[2]) || 1; N.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); }
  }
  const bones = H.bones.map(b => { const bn = new THREE.Bone(); bn.name = b.n; bn.position.fromArray(b.t); bn.quaternion.fromArray(b.q); return bn; });
  H.bones.forEach((b, k) => { if (b.p >= 0) bones[b.p].add(bones[k]); });
  const key = o.npc ? [o.shirt, o.pants, o.body].join() : null;
  const mat = o.npc ? heroMats[key] || (heroMats[key] = clothMat(o.shirt, o.pants, o.body)) : clothMat(WHITE, WHITE, WHITE);
  const mesh = new THREE.SkinnedMesh(heroGeo, mat);
  H.bones.forEach((b, k) => { if (b.p < 0) mesh.add(bones[k]); });
  mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones)); mesh.castShadow = true; mesh.frustumCulled = false;
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  // a driver: an empty the game turns like a limb; it passes the turn (on top of the arm's hang) to its bone
  const Z = new THREE.Vector3(0, 0, 1);
  const driver = ([name, hangZ]) => {
    const bone = bones.find(b => b.name === name), bw = bone.getWorldQuaternion(new THREE.Quaternion());
    const pwInv = bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert(), hang = new THREE.Quaternion().setFromAxisAngle(Z, hangZ), q = new THREE.Quaternion();
    const d = new THREE.Object3D();
    d.updateMatrixWorld = function (force) { if (!G.heroAnims) { q.setFromEuler(this.rotation).multiply(hang); bone.quaternion.copy(pwInv).multiply(q).multiply(bw); } THREE.Object3D.prototype.updateMatrixWorld.call(this, force); };
    body.add(d); return d;   // added before the mesh, so the bones are set before the skeleton updates
  };
  const D = H.drivers, armL = driver(D.armL), armR = driver(D.armR), legL = driver(D.legL), legR = driver(D.legR);
  body.add(mesh);
  // a cap that sits on the head, brim forward (only with outfits that have one)
  const hr = H.headR, cap = new THREE.Group();
  // the crown: a dome a touch bigger than the egg-shaped head all the way round (so no scalp pokes through), down to just
  // above the ears; the brim: a curved half-disc out front, tipped down a little; a button on top
  const capMat = new THREE.MeshPhongMaterial({ color: o.cap || '#ffffff', shininess: 8, specular: 0x111111 });
  const crown = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), capMat);
  crown.scale.set(hr * 1.07, hr * 1.02, hr * 1.12); crown.position.y = -hr * 0.31;
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(hr * 1.05, hr * 1.05, 0.016, 24, 1, false, -Math.PI / 2, Math.PI), capMat);
  brim.scale.z = 1.55; brim.position.set(0, -hr * 0.29, 0); brim.rotation.x = 0.14;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.09, 8, 6), capMat); knob.position.y = -hr * 0.31 + hr * 1.02;
  cap.add(crown, brim, knob); cap.position.set(H.headC[0], H.headTop - hr * 0.62, H.headC[1]); body.add(cap);
  cap.visible = !!o.cap; crown.castShadow = true;
  if (o.hat === 'fedora') {   // a fedora instead: a pinched crown with a band, and a wide brim all round
    crown.visible = brim.visible = knob.visible = false;
    const fm = crown.material, band = new THREE.MeshLambertMaterial({ color: '#2a2a2a' });
    const fc = new THREE.Mesh(new THREE.CylinderGeometry(hr * 0.6, hr * 0.74, hr * 0.72, 16), fm); fc.position.y = hr * 0.42;
    const fb = new THREE.Mesh(new THREE.CylinderGeometry(hr * 1.4, hr * 1.4, hr * 0.05, 24), fm); fb.position.y = hr * 0.06; fb.scale.z = 1.12;
    const fr = new THREE.Mesh(new THREE.CylinderGeometry(hr * 0.75, hr * 0.76, hr * 0.16, 16), band); fr.position.y = hr * 0.15;
    cap.add(fc, fb, fr); fc.castShadow = fb.castShadow = true;
  }
  // ride on the head bone (keeping its place in the bind pose), so the cap moves with the head when walking and running
  const headBone = bones.find(b => b.name === 'head');
  if (headBone) { root.updateMatrixWorld(true); headBone.attach(cap); }
  const m = { root, body, legL, legR, armL, armR, torso: mesh, head: mesh, cap, phase: 0, hero: o.npc ? null : { mat, crown, base: WHITE } };
  root.add(m.blob = G.veh.blob(0.95, 0.95));   // contact shadow at the feet
  if (G.heroAnims) {
    m.anim = heroMixer(mesh);
    if (o.npc) { m.anim.mixer.setTime(Math.random() * 3); return m; }
    // the Bren: grip in the right palm, barrel toward the left palm (both hands hold it in every rifle clip);
    // when the left hand lets go (reloading) it keeps its angle to the right hand instead
    const bn = n => bones.find(b => b.name === n), hR = bn('hand_r'), mR = bn('middle_01_r'), hL = bn('hand_l'), mL = bn('middle_01_l');
    const mountQ = new THREE.Quaternion().fromArray(G.heroAnims.gun.q), rp = new THREE.Vector3(), lp = new THREE.Vector3(), t = new THREE.Vector3();
    const X = new THREE.Vector3(), Y = new THREE.Vector3(), Zd = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), bq = new THREE.Quaternion(), mtx = new THREE.Matrix4();
    const palm = (h, mid, out) => body.worldToLocal(out.copy(h.getWorldPosition(t)).lerp(mid.getWorldPosition(t), 0.55));
    m.holdGun = (gun) => {
      root.updateMatrixWorld(true);   // the bones as this frame's animation left them
      palm(hR, mR, rp); palm(hL, mL, lp); const d = lp.sub(rp), len = d.length();
      if (len > 0.15 && len < 0.75 && !(G.weapon.reload > 0)) Zd.copy(d).normalize();
      else { body.getWorldQuaternion(bq).invert(); hR.getWorldQuaternion(q).premultiply(bq).multiply(mountQ); Zd.set(0, 0, 1).applyQuaternion(q); }
      X.crossVectors(UP, Zd).normalize(); Y.crossVectors(Zd, X);
      gun.quaternion.setFromRotationMatrix(mtx.makeBasis(X, Y, Zd)); gun.position.copy(rp).addScaledVector(Y, -0.02);
    };
  }
  return m;
};
// the hero's animation clips (js/heroanims.js), built once, and a mixer that cross-fades between them
let heroClips = null;
// longer strides: the legs swing further each step (the hips swing about their average pose, the knees bend a bit more),
// the hips sink so the feet still touch the ground, and the clip covers that much more ground per step
const STRIDE = { run: 1.35, walk: 1.3, rifleRun: 1.3, rifleWalk: 1.2, hurtWalk: 1.15 };
const LEG_SHARE = { thigh_l: 1, thigh_r: 1, calf_l: 0.5, calf_r: 0.5 };
const lengthenStride = (hc, k) => {
  const clip = hc.clip, H = G.heroModel, qa = new THREE.Quaternion(), qm = new THREE.Quaternion(), qi = new THREE.Quaternion();
  for (const tr of clip.tracks) {
    const [bone, prop] = tr.name.split('.'), share = LEG_SHARE[bone];
    if (!share || prop !== 'quaternion') continue;
    const v = tr.values, n = v.length / 4, f = 1 + (k - 1) * share; qm.set(0, 0, 0, 0);
    for (let i = 0; i < n; i++) { qa.fromArray(v, i * 4); if (i && qa.dot(qm) < 0) qa.set(-qa.x, -qa.y, -qa.z, -qa.w); qm.set(qm.x + qa.x, qm.y + qa.y, qm.z + qa.z, qm.w + qa.w); }
    qm.normalize(); qi.copy(qm).invert();
    for (let i = 0; i < n; i++) {
      qa.fromArray(v, i * 4).premultiply(qi); if (qa.w < 0) qa.set(-qa.x, -qa.y, -qa.z, -qa.w);
      const ang = 2 * Math.acos(Math.min(1, qa.w)), sn = Math.sin(ang / 2);
      if (sn < 1e-6) continue;
      const a2 = ang * f, s2 = Math.sin(a2 / 2) / sn; qa.set(qa.x * s2, qa.y * s2, qa.z * s2, Math.cos(a2 / 2));
      qa.premultiply(qm).toArray(v, i * 4);
    }
  }
  // how far the lowest foot ends up above the ground compared with the clip as made: sink the hips by that
  const lowFoot = (c) => {
    const box = new THREE.Object3D(), bones = H.bones.map(b => { const o = new THREE.Bone(); o.name = b.n; o.position.fromArray(b.t); o.quaternion.fromArray(b.q); return o; });
    H.bones.forEach((b, i) => (b.p >= 0 ? bones[b.p] : box).add(bones[i]));
    const mx = new THREE.AnimationMixer(box), feet = ['foot_l', 'foot_r', 'ball_l', 'ball_r'].map(nm => bones.find(o => o.name === nm)), t = new THREE.Vector3();
    mx.clipAction(c).play(); let low = 1e9;
    for (let i = 0; i < 24; i++) { mx.setTime(c.duration * i / 24); box.updateMatrixWorld(true); for (const ft of feet) low = Math.min(low, ft.getWorldPosition(t).y); }
    mx.stopAllAction(); return low;
  };
  const was = lowFoot(G.heroAnims.__built[clip.name]), now = lowFoot(clip), drop = now - was;
  const hip = clip.tracks.find(tr => tr.name === 'pelvis.position'), rootQ = new THREE.Quaternion().fromArray(H.bones[0].q).invert(), d = new THREE.Vector3(0, -drop, 0).applyQuaternion(rootQ);
  if (hip && drop > 0) for (let i = 0; i < hip.values.length; i += 3) { hip.values[i] += d.x; hip.values[i + 1] += d.y; hip.values[i + 2] += d.z; }
  hc.v *= k; hc.drop = drop;
};
const heroMixer = (mesh) => {
  if (!heroClips) {
    const H = G.heroModel, K = H.hipK || 1; heroClips = {};   // K: the clips' hip height, scaled to this model's legs
    for (const [k, c] of Object.entries(G.heroAnims.clips)) {
      const tracks = c.t.map(([b, kind, times, vals]) => {
        const name = H.bones[b].n, t = times.map(v => v / 1000);
        return kind === 0 ? new THREE.QuaternionKeyframeTrack(name + '.quaternion', t, vals.map(v => v / 10000))
          : new THREE.VectorKeyframeTrack(name + '.position', t, vals.map(v => v / 1000 * K));
      });
      if (STRIDE[k]) (G.heroAnims.__built = G.heroAnims.__built || {})[k] = new THREE.AnimationClip(k, c.d, tracks.map(tr => tr.clone()));   // as made, to compare feet with
      heroClips[k] = { clip: new THREE.AnimationClip(k, c.d, tracks), v: c.v, d: c.d };
      if (STRIDE[k]) lengthenStride(heroClips[k], STRIDE[k]);
    }
  }
  const mixer = new THREE.AnimationMixer(mesh), acts = {};
  for (const [k, c] of Object.entries(heroClips)) acts[k] = mixer.clipAction(c.clip);
  const an = { mixer, cur: null, lock: 0, v: k => heroClips[k].v, d: k => heroClips[k].d,
    // loop clip k at speed ts, fading over from whatever was playing
    play(k, ts = 1, fade = 0.2) {
      const a = acts[k]; a.timeScale = ts; if (this.cur === k) return;
      a.reset().setLoop(THREE.LoopRepeat).play(); a.fadeIn(fade); if (this.cur) acts[this.cur].fadeOut(fade); this.cur = k;
    },
    // play clip k once, and hold off other clips until it's done
    once(k, ts = 1) {
      const a = acts[k]; a.reset().setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.timeScale = ts; a.play(); a.fadeIn(0.08);
      if (this.cur && this.cur !== k) acts[this.cur].fadeOut(0.08); this.cur = k; this.lock = heroClips[k].d / ts;
    } };
  an.play('idle', 1, 0);
  return an;
};
// pick the player's clip from what they're doing: standing, walking, running, hurt, the gun out, firing, reloading
A.heroAnim = (p, speed, dt) => {
  const an = p.m.anim, Wp = G.weapon;
  if (an.lock > 0) an.lock -= dt;
  else {
    const gun = Wp.out && !p.car && !p.swim, back = p.vx * Math.sin(p.h) + p.vz * Math.cos(p.h) < -0.3, still = p.down > 0 || speed < 0.4;
    // backing up is always a walk played in reverse
    let k;
    if (p.swim) { k = still ? 'swimIdle' : 'swim'; an.play(k, k === 'swim' ? G.clamp(speed / 2.4, 0.7, 1.8) : 1, 0.35); an.mixer.update(dt); return; }
    if (p.jy > 0.05 && !gun) { an.play('run', 0.22, 0.1); an.mixer.update(dt); return; }
    if (gun) k = still ? (Wp.reload > 0 ? 'rifleReload' : G.time - (Wp.shotT || -9) < 0.25 ? 'rifleFire' : 'rifleIdle') : speed < 2.2 || back ? 'rifleWalk' : 'rifleRun';
    else k = still ? 'idle' : speed < 2.2 || back ? (p.health < 30 || G.body.limp() ? 'hurtWalk' : 'walk') : 'run';
    // moving clips play as fast as the player really moves, so the feet don't skate (backwards: in reverse)
    const v = an.v(k), ts = v ? G.clamp(speed / v, 0.6, 2.3) * (back ? -1 : 1) : k === 'rifleReload' ? an.d(k) / 2 : 1;
    an.play(k, ts);
  }
  an.mixer.update(dt);
};

// ---------- on a motorcycle: sat on the seat, leaning with the bike, knees bent, hands on the bars ----------
const RIDE = [['thigh_l', 'x', -1.3], ['thigh_r', 'x', -1.3], ['calf_l', 'x', 1.2], ['calf_r', 'x', 1.2], ['upperarm_l', 'x', 0.75], ['upperarm_r', 'x', 0.75], ['upperarm_l', 'z', 0.6], ['upperarm_r', 'z', -0.6], ['spine_02', 'x', 0.15]];
const AX = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
// where the hands go: the handlebar grips on each bike, in the bike's own space (from the models)
const GRIPS = { scrambler: [0.36, 1.13, 0.28], chopper: [0.22, 1.08, 0.125] };
const ARMS = [['upperarm_l', 'lowerarm_l', 'hand_l'], ['upperarm_r', 'lowerarm_r', 'hand_r']];
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3(), _v5 = new THREE.Vector3(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
// turn a bone by a rotation given in world space
const turnWorld = (bone, q) => { bone.parent.getWorldQuaternion(_q2); _q3.copy(_q2).invert().multiply(q).multiply(_q2); bone.quaternion.premultiply(_q3); bone.updateMatrixWorld(true); };
// two-bone IK: bend the elbow so the arm spans the distance, point the shoulder at the target, then swing the elbow toward the pole
const reach = (U, L, H, T, pole) => {
  const S = U.getWorldPosition(_v1), E = L.getWorldPosition(_v2), P = H.getWorldPosition(_v3);
  const a = S.distanceTo(E), b = E.distanceTo(P), d = G.clamp(S.distanceTo(T), Math.abs(a - b) + 1e-3, a + b - 1e-3);
  const u = _v4.copy(S).sub(E), w = _v5.copy(P).sub(E), cur = u.angleTo(w), want = Math.acos(G.clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
  const n = u.clone().cross(w); if (n.lengthSq() < 1e-8) n.copy(pole).sub(E).cross(u);
  turnWorld(L, _q1.setFromAxisAngle(n.normalize(), want - cur));
  // shoulder: hand onto the target
  U.getWorldPosition(_v1); H.getWorldPosition(_v3);
  turnWorld(U, _q1.setFromUnitVectors(_v3.sub(_v1).normalize(), _v4.copy(T).sub(_v1).normalize()));
  // elbow toward the pole: a twist about the shoulder-to-hand line
  U.getWorldPosition(_v1); L.getWorldPosition(_v2);
  const ax = _v4.copy(T).sub(_v1).normalize(), e = _v2.sub(_v1), pl = pole.clone().sub(_v1);
  e.sub(ax.clone().multiplyScalar(e.dot(ax))); pl.sub(ax.clone().multiplyScalar(pl.dot(ax)));
  if (e.lengthSq() > 1e-8 && pl.lengthSq() > 1e-8) { let ang = e.angleTo(pl); if (e.clone().cross(pl).dot(ax) < 0) ang = -ang; turnWorld(U, _q1.setFromAxisAngle(ax, ang)); }
};
A.ride = (p, c, dt) => {
  const m = p.m, an = m.anim; if (!an) return;
  an.play('idle', 1, 0.15); an.mixer.update(dt);
  const bones = m.rideBones || (m.rideBones = Object.fromEntries(m.torso.skeleton.bones.map(b => [b.name, b]))), base = m.rideBase || (m.rideBase = {}), out = m.rideOut || (m.rideOut = {});
  const posed = m.ridePosed || (m.ridePosed = [...new Set([...RIDE.map(r => r[0]), ...ARMS.flat()])].filter(n => bones[n]));
  // bones the clip doesn't move would keep turning every frame: put those back where they were before the bend
  for (const n of posed) { const bn = bones[n]; if (out[n] && bn.quaternion.equals(out[n])) bn.quaternion.copy(base[n]); base[n] = bn.quaternion.clone(); }
  for (const [n, ax, a] of RIDE) { const bn = bones[n]; if (bn) bn.rotateOnAxis(AX[ax], a); }
  // the seat, carried round with the bike's heading and lean (the bike leans about its own ground line)
  const [sy, sz] = c.d.seat, h = c.h, ln = c.mesh.rotation.z, y = sy - 0.78;
  m.root.position.set(c.x + Math.sin(h) * sz + Math.cos(h) * Math.sin(ln) * -y, Math.cos(ln) * y, c.z + Math.cos(h) * sz - Math.sin(h) * Math.sin(ln) * -y);
  m.root.rotation.set(0, h, ln);
  // hands on the grips: bend each arm (elbow, then shoulder) until the hand reaches its grip
  const gp = GRIPS[c.type];
  if (gp) {
    c.mesh.position.set(c.x, c.y, c.z); c.mesh.rotation.y = c.h;   // the bike where it is this frame (it's drawn there a moment later)
    m.root.updateMatrixWorld(true); c.mesh.updateMatrixWorld(true);
    const gl = c.mesh.localToWorld(new THREE.Vector3(gp[0], gp[1], gp[2])), gr = c.mesh.localToWorld(new THREE.Vector3(-gp[0], gp[1], gp[2]));
    for (const [u, l, hd] of ARMS) {
      const U = bones[u], L = bones[l], H = bones[hd]; if (!U || !L || !H) continue;
      H.getWorldPosition(_v1); const near = _v1.distanceToSquared(gl) < _v1.distanceToSquared(gr), tg = near ? gl : gr;
      // elbows out to the side and down, behind the grips
      const pole = c.mesh.localToWorld(new THREE.Vector3((near ? 1 : -1) * gp[0] * 2.2, gp[1] - 0.45, gp[2] - 0.35));
      reach(U, L, H, tg, pole);
    }
  }
  for (const n of posed) out[n] = bones[n].quaternion.clone();
};

// ---------- sat on a bar stool (js/bar.js): knees bent, feet hanging, leaning on the counter with both hands on it ----------
const SIT = [['thigh_l', 'x', -1.45], ['thigh_r', 'x', -1.45], ['calf_l', 'x', 1.5], ['calf_r', 'x', 1.5], ['spine_02', 'x', 0.12]];
// s: { x, y (top of the seat), z, h (facing), hands: two points on the counter }
A.sit = (p, s, dt) => {
  const m = p.m, an = m.anim;
  m.root.position.set(s.x, s.y - 0.78, s.z); m.root.rotation.set(0, s.h, 0);
  if (!an) return;
  an.play('idle', 1, 0.2); an.mixer.update(dt);
  const bones = m.rideBones || (m.rideBones = Object.fromEntries(m.torso.skeleton.bones.map(b => [b.name, b]))), base = m.sitBase || (m.sitBase = {}), out = m.sitOut || (m.sitOut = {});
  const posed = m.sitPosed || (m.sitPosed = [...new Set([...SIT.map(r => r[0]), ...ARMS.flat()])].filter(n => bones[n]));
  for (const n of posed) { const bn = bones[n]; if (out[n] && bn.quaternion.equals(out[n])) bn.quaternion.copy(base[n]); base[n] = bn.quaternion.clone(); }
  for (const [n, ax, a] of SIT) { const bn = bones[n]; if (bn) bn.rotateOnAxis(AX[ax], a); }
  m.root.updateMatrixWorld(true);
  let taken = null;   // each hand to the counter spot on its own side
  if (s.hands) for (const [u, l, hd] of ARMS) {
    const U = bones[u], L = bones[l], H = bones[hd]; if (!U || !L || !H) continue;
    H.getWorldPosition(_v1); const [a, b] = s.hands;
    const ta = taken ? (taken === a ? b : a) : (_v1.distanceToSquared(_v2.set(a.x, a.y, a.z)) < _v1.distanceToSquared(_v3.set(b.x, b.y, b.z)) ? a : b); taken = ta;
    const tg = new THREE.Vector3(ta.x, ta.y, ta.z), side = Math.sign(ta.x - s.x) || 1;
    reach(U, L, H, tg, new THREE.Vector3(s.x + side * 0.7, s.y + 0.15, s.z + 0.2));   // elbows out and down
  }
  for (const n of posed) out[n] = bones[n].quaternion.clone();
};

// bend bones on top of whatever the animation left them at (crouching in cover); bones the clip doesn't move are put
// back first, so the bend doesn't pile up frame after frame
A.pose = (m, list) => {
  const bones = m.rideBones || (m.rideBones = Object.fromEntries(m.torso.skeleton.bones.map(b => [b.name, b]))), base = m.poseBase || (m.poseBase = {}), out = m.poseOut || (m.poseOut = {});
  for (const [n] of list) { const bn = bones[n]; if (!bn) continue; if (out[n] && bn.quaternion.equals(out[n])) bn.quaternion.copy(base[n]); base[n] = bn.quaternion.clone(); }
  for (const [n, ax, a] of list) if (bones[n]) bones[n].rotateOnAxis(AX[ax], a);
  for (const [n] of list) if (bones[n]) out[n] = bones[n].quaternion.clone();
};
A.CROUCH = [['thigh_l', 'x', -1.25], ['thigh_r', 'x', -1.25], ['calf_l', 'x', 1.9], ['calf_r', 'x', 1.9], ['spine_01', 'x', 0.35]];

// ---------- player on foot ----------
A.makePlayer = (x, z) => {
  const m = A.hero({});
  G.scene.add(m.root);
  return { x, z, h: Math.PI, vx: 0, vz: 0, health: 100, car: null, m, down: 0 };
};

// change the player's clothes (own materials so pedestrians keep theirs)
A.dress = (m, o) => {
  if (m.hero) {   // the player: recolour the shirt and trousers parts of the figure (Plain White keeps it all white), and the cap
    const h = m.hero, u = h.mat.userData.u; u.uShirt.value.set(o.shirt || h.base); u.uPants.value.set(o.pants || h.base);
    m.cap.visible = !!o.cap; if (o.cap) h.crown.material.color.set(o.cap);
    return;
  }
  const shirt = new THREE.MeshLambertMaterial({ color: o.shirt }), pants = new THREE.MeshLambertMaterial({ color: o.pants });
  m.torso.material = shirt; m.armL.material = shirt; m.armR.material = shirt; m.legL.material = pants; m.legR.material = pants;
  if (m.cap) { m.cap.visible = !!o.cap; if (o.cap) m.cap.material = new THREE.MeshLambertMaterial({ color: o.cap }); }
};
// push a walker out of cars; returns hitting car if struck hard
const carPush = (p, r) => {
  let struck = null;
  for (const c of V().list) {
    if (G.d2(p.x, p.z, c.x, c.z) > (c.offs.length > 2 ? 64 : 36)) continue;
    const fx = Math.sin(c.h), fz = Math.cos(c.h);
    for (const s of c.offs.length > 2 ? [1, 0.5, 0, -0.5, -1] : [1, -1, 0]) {
      const cx = c.x + fx * c.off * s, cz = c.z + fz * c.off * s, dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz), rr = r + c.r;
      if (d >= rr || d < 1e-5) continue;
      const nx = dx / d, nz = dz / d; p.x += nx * (rr - d); p.z += nz * (rr - d);
      // only a car coming at you knocks you down: running into a parked or slow car just stops you (your own speed adds a little)
      const carIn = c.vx * nx + c.vz * nz, rel = carIn + Math.max(0, -((p.vx || 0) * nx + (p.vz || 0) * nz)) * 0.3;
      if (carIn > 4.5 && !struck) struck = { c, rel, nx, nz };
    }
  }
  return struck;
};
A.carPush = carPush;

A.updatePlayerFoot = (p, dt) => {
  const c = G.ctrl();
  // in the sea: swimming once the water is deeper than about a metre, slower than running
  const sea = W().seaAt(p.x, p.z), wasSwim = p.swim;
  p.swim = !sea.land && sea.depth > 1.05; p.sea = sea;
  if (p.swim && !wasSwim) { p.down = 0; V().fx.puff(p.x, W().SEA_Y + 0.2, p.z, 0xffffff, 0, 2.2, 1.6); G.audio.sfx('thud'); }
  const bm = G.body.speedMul(), run = (p.swim ? 4.3 : 9.2) * bm, walk = (p.swim ? 2.6 : 5.1) * bm;   // on foot: 5.1 m/s, 9.2 sprinting
  if (p.down > 0) { p.jy = 0; p.jv = 0; p.down -= dt; p.vx *= 0.9; p.vz *= 0.9; p.x += p.vx * dt; p.z += p.vz * dt; W().collide(p, 0.4, true); syncPerson(p, dt, 0); return; }
  let tx, tz;
  if (G.mouseLook) { // camera-relative: W goes where the camera looks, A/D strafe
    const yaw = G.camYaw, fx = Math.sin(yaw), fz = Math.cos(yaw), mx = fx * c.f + fz * c.s, mz = fz * c.f - fx * c.s, m = Math.hypot(mx, mz);
    const spd = m > 0.1 ? (c.sprint && !G.game.tired && G.body.canSprint() ? run : walk) : 0;
    tx = m > 0.1 ? mx / m * spd : 0; tz = m > 0.1 ? mz / m * spd : 0;
    if (m > 0.1) p.h += G.angDiff(p.h, Math.atan2(mx, mz)) * Math.min(1, dt * (p.swim ? 5 : 12));
  } else {
    p.h += c.s * 3.4 * dt;
    const spd = c.f > 0 ? (c.sprint && !G.game.tired && G.body.canSprint() ? run : walk) * c.f : c.f * (p.swim ? 1.2 : 2.4);
    tx = Math.sin(p.h) * spd; tz = Math.cos(p.h) * spd;
  }
  // jump: Space on foot, gun out or not (fire with the mouse); costs a little stamina, keeps your run going
  const air = p.jy > 0 || p.jv > 0;
  if (G.hit('Space') && !air && !p.swim && G.game.stamina > 6) {
    p.jv = 7.2; p.jy = 0.001; G.game.stamina -= 6; G.audio.tone && G.audio.on && G.audio.tone(320, 0.08, 'triangle', 0.05);
  }
  if (air) {
    p.jv -= 19 * dt; p.jy += p.jv * dt;
    if (p.jy <= 0) {   // touch down: a little squash, and a thud after a long drop
      p.jy = 0; if (p.jv < -6.5) G.audio.sfx('thud'); p.jv = 0; p.land = 0.16;
    }
  }
  if (p.land > 0) p.land -= dt;
  const grip = Math.min(1, dt * (p.swim ? 2.5 : air ? 1.2 : 10)); // water: you glide in and out of a stroke; in the air you carry your speed
  p.vx = G.lerp(p.vx, tx, grip); p.vz = G.lerp(p.vz, tz, grip);
  p.x += p.vx * dt; p.z += p.vz * dt;
  W().collide(p, 0.4, true);
  if (p.swim && Math.hypot(p.vx, p.vz) > 1 && Math.random() < dt * 6) V().fx.puff(p.x - Math.sin(p.h) * 0.8, W().SEA_Y + 0.1, p.z - Math.cos(p.h) * 0.8, 0xffffff, 0, 0.7, 0.5);
  const hit = p.jy > 1 ? null : carPush(p, 0.4);
  if (hit) {   // a cruiser knocking you down is trying to stop you, not kill you: a bit less damage, a few less broken bones
    const cop = hit.c.ai && hit.c.ai.cop, k = cop ? 0.8 : 1;
    p.down = 1.6; p.vx = hit.nx * hit.rel * 0.8; p.vz = hit.nz * hit.rel * 0.8; G.game.hurt(hit.rel * 2.5 * k, 'car', { rel: hit.rel * (cop ? 0.9 : 1) }); G.audio.sfx('thud');
  }
  syncPerson(p, dt, Math.hypot(p.vx, p.vz));
};
const syncPerson = (p, dt, speed) => {
  p.m.root.position.set(p.x, 0, p.z); p.m.root.rotation.y = p.h;
  p.m.root.rotation.x = G.lerp(p.m.root.rotation.x, p.down > 0 ? -Math.PI / 2 : 0, Math.min(1, dt * 10));
  // the player's height: on the ground, down the beach into the water, or floating with the head out (lower when stroking)
  const sea = p.sea, SY = W().SEA_Y;
  const want = p.swim ? SY - (speed > 0.4 ? 1.02 : 1.42) : sea && !sea.land ? (sea.isle ? sea.floor : Math.min(0, sea.floor)) : 0;
  p.baseY = p.baseY == null ? want : G.lerp(p.baseY, want, Math.min(1, dt * 5));
  p.crouchK = G.lerp(p.crouchK || 0, p.crouch && p.down <= 0 ? 1 : 0, Math.min(1, dt * 12));   // ducked in cover (js/combat.js)
  p.m.root.position.y = p.baseY + (p.down > 0 ? 0.25 : 0) + (p.jy || 0) - (p.land > 0 ? Math.sin(p.land / 0.16 * Math.PI) * 0.12 : 0) - p.crouchK * 0.34;
  if (p.m.blob) { const b = p.m.blob; b.visible = !p.swim && !p.car && p.down <= 0; b.position.y = 0.04 + (p.baseY || 0) - p.m.root.position.y; const s = Math.max(0.55, 1 - (p.jy || 0) * 0.5); b.scale.set(0.95 * s, 1, 0.95 * s); }   // stays on the ground, shrinks as you jump
  if (p.m.anim) A.heroAnim(p, p.down > 0 ? 0 : speed, dt); else A.animate(p.m, p.down > 0 ? 0 : speed, dt);
  if (p.m.anim && (p.crouchK > 0.01 || p.m.poseOut)) A.pose(p.m, A.CROUCH.map(([n, ax, a]) => [n, ax, a * p.crouchK]));
};

// ---------- pedestrians ----------
const ring = b => ({ x0: b.x0 + 1.7, z0: b.z0 + 1.7, x1: b.x1 - 1.7, z1: b.z1 - 1.7 });
const ringPos = (R, t) => {
  const w = R.x1 - R.x0, d = R.z1 - R.z0, P = 2 * (w + d); t = ((t % P) + P) % P;
  if (t < w) return { x: R.x0 + t, z: R.z0, h: Math.PI / 2 };
  if (t < w + d) return { x: R.x1, z: R.z0 + t - w, h: 0 };
  if (t < 2 * w + d) return { x: R.x1 - (t - w - d), z: R.z1, h: -Math.PI / 2 };
  return { x: R.x0, z: R.z1 - (t - 2 * w - d), h: Math.PI };
};
const ringT = (R, x, z) => {
  const w = R.x1 - R.x0, d = R.z1 - R.z0;
  const c = [[Math.abs(z - R.z0), G.clamp(x - R.x0, 0, w)], [Math.abs(x - R.x1), w + G.clamp(z - R.z0, 0, d)], [Math.abs(z - R.z1), w + d + G.clamp(R.x1 - x, 0, w)], [Math.abs(x - R.x0), 2 * w + d + G.clamp(R.z1 - z, 0, d)]];
  c.sort((a, b) => a[0] - b[0]); return c[0][1];
};
// people on foot are the player's own figure, each in one colour of their own; cops in navy with a cap
const NPC_COLS = ['#ff6b5b', '#ffd166', '#06d6a0', '#118ab2', '#f78fb3', '#8338ec', '#fb8500', '#3a86ff', '#ef476f', '#7fb069', '#e9c46a', '#a26769', '#c77dff', '#4ecdc4'];
// Victor Crane: a black suit and a black fedora
A.CRANE = { npc: true, shirt: '#151515', pants: '#101010', body: '#1d1d1d', cap: '#0b0b0b', hat: 'fedora' };
A.npcLook = cop => {
  if (cop) return { npc: true, shirt: '#1f3b73', pants: '#1a2238', body: '#1f3b73', cap: '#1a2238' };
  const c = G.pick(NPC_COLS); return { npc: true, shirt: c, pants: c, body: c };
};
A.spawnPed = (x, z, o = {}) => {
  const b = W().blockAt(x, z) || W().blocks[0], R = ring(b);
  const m = G.heroModel ? A.hero(o.look || A.npcLook(o.cop)) : A.person(o.cop ? { shirt: '#1f3b73', pants: '#1a2238', cap: '#1a2238' } : {});
  G.scene.add(m.root);
  const ped = { x, z, h: 0, vx: 0, vz: 0, m, b, R, t: ringT(R, x, z), dir: Math.random() < 0.5 ? 1 : -1, speed: 1.2 + Math.random() * 0.5, flee: 0, down: 0, cop: !!o.cop, fx: 0, fz: 0, hp: 2 };
  A.peds.push(ped); return ped;
};
A.removePed = p => { G.scene.remove(p.m.root); const i = A.peds.indexOf(p); if (i >= 0) A.peds.splice(i, 1); };
A.scare = (x, z, rad) => { for (const p of A.peds) if (!p.cop && G.d2(p.x, p.z, x, z) < rad * rad && p.down <= 0) { p.flee = 3 + Math.random() * 3; p.fx = x; p.fz = z; } };

A.PEDS = 26;   // people out walking around the player
A.updatePeds = (dt) => {
  const pl = G.player, cx = pl.car ? pl.car.x : pl.x, cz = pl.car ? pl.car.z : pl.z;
  // spawn / despawn
  for (const p of A.peds.slice()) if (G.d2(p.x, p.z, cx, cz) > 110 * 110 && !p.keep) A.removePed(p);
  let tries = 4;
  while (A.peds.filter(p => !p.cop).length < A.PEDS && tries-- > 0) {
    const s = W().sidewalkPoint(); const dd = G.d2(s.x, s.z, cx, cz);
    if (dd > 25 * 25 && dd < 100 * 100) A.spawnPed(s.x, s.z);
  }
  for (const p of A.peds) {
    let speed = 0;
    if (p.cop && p.down > 0) p.out = true;   // a cop who goes down stays down
    if (p.held) speed = p.walk || 0;   // a cutscene is moving this one
    else if (p.out) { p.down = 1; p.x += p.vx * dt; p.z += p.vz * dt; p.vx *= 0.92; p.vz *= 0.92; }
    else if (p.down > 0) {
      p.down -= dt; p.x += p.vx * dt; p.z += p.vz * dt; p.vx *= 0.92; p.vz *= 0.92; W().collide(p, 0.35);
      if (p.down <= 0) { p.flee = 5; p.fx = cx; p.fz = cz; }
    } else if (p.cop) {
      const ls = G.game.unseen > 1.5 && G.game.lastSeen, tx = ls ? ls.x : pl.car ? pl.car.x : pl.x, tz = ls ? ls.z : pl.car ? pl.car.z : pl.z, dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz) || 1;
      p.h = Math.atan2(dx, dz); speed = d > 1.1 ? (ls ? 3.2 : 5.4) : 0;   // lost you: they walk over to where you were
      p.vx = dx / d * speed; p.vz = dz / d * speed; p.x += p.vx * dt; p.z += p.vz * dt; W().collide(p, 0.35);
    } else if (p.calling > 0) {   // a witness on the phone to the police: stands still, facing you
      p.calling -= dt; p.h = Math.atan2(cx - p.x, cz - p.z); p.vx = p.vz = 0;
    } else if (p.flee > 0) {
      p.flee -= dt;
      let dx = p.x - p.fx, dz = p.z - p.fz; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
      speed = 5.5; p.h = Math.atan2(dx, dz); p.vx = dx * speed; p.vz = dz * speed;
      p.x += p.vx * dt; p.z += p.vz * dt; W().collide(p, 0.35);
      if (p.flee <= 0) { const b = W().blockAt(p.x, p.z); if (b) { p.b = b; p.R = ring(b); } p.t = ringT(p.R, p.x, p.z); }
    } else {
      p.t += p.dir * p.speed * dt;
      const q = ringPos(p.R, p.t), dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
      if (d > 0.05) { const k = Math.min(1, (p.speed * 1.6 * dt) / d); p.x += dx * k; p.z += dz * k; p.h = Math.atan2(dx, dz); }
      p.vx = dx / Math.max(dt, 1e-3); p.vz = dz / Math.max(dt, 1e-3); speed = p.speed;
      // react to fast cars nearby
      for (const c of V().list) {
        if (c.driver !== 'player' && !c.siren) continue;
        const sp = V().speed(c); if (sp < 7 || G.d2(c.x, c.z, p.x, p.z) > 100) continue;
        p.flee = 2 + Math.random() * 2; p.fx = c.x; p.fz = c.z;
      }
    }
    if (p.down <= 0 && !p.held) {
      const hit = carPush(p, 0.35);
      if (hit && !p.cop) {
        p.down = 3.5; p.vx = hit.nx * hit.rel * 0.9; p.vz = hit.nz * hit.rel * 0.9; G.audio.sfx('thud');
        if (hit.c.driver === 'player') G.game.crime('ped', p);
        A.scare(p.x, p.z, 18);
      } else if (hit && p.cop) { p.down = 1.5; p.vx = hit.nx * hit.rel; p.vz = hit.nz * hit.rel; if (hit.c.driver === 'player') G.game.crime('cop'); }
    }
    p.m.root.position.set(p.x, p.down > 0 ? 0.25 : 0, p.z); p.m.root.rotation.y = p.h;
    p.m.root.rotation.x = G.lerp(p.m.root.rotation.x, p.down > 0 ? -Math.PI / 2 : 0, Math.min(1, dt * 10));
    A.animate(p.m, speed, dt);
  }
};

// ---------- AI drivers ----------
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const valid = (i, j) => i >= 0 && j >= 0 && i < W().N && j < W().N;
const chooseNext = (ai) => {
  const [dx, dz] = ai.dir, opts = [];
  const cand = [[dx, dz, 3], [dz, -dx, 1], [-dz, dx, 1]];
  for (const [a, b, w] of cand) if (valid(ai.bi + a, ai.bj + b)) for (let k = 0; k < w; k++) opts.push([a, b]);
  ai.next = opts.length ? G.pick(opts) : [-dx, -dz];
};
A.trafficFromCar = c => {
  const n = W().nearestNode(c.x, c.z), fx = Math.sin(c.h), fz = Math.cos(c.h);
  const ds = DIRS.filter(([a, b]) => valid(n.i + a, n.j + b)).sort((p, q) => (q[0] * fx + q[1] * fz) - (p[0] * fx + p[1] * fz));
  return A.newTrafficAI(n.i, n.j, ds[0]);
};
A.newTrafficAI = (ai, aj, dir) => { const ai2 = { bi: ai + dir[0], bj: aj + dir[1], dir, lane: G.world.LANE }; chooseNext(ai2); return ai2; };
A.laneTarget = (c, ai) => {
  const CELL = W().CELL, Bx = ai.bi * CELL, Bz = ai.bj * CELL, [dx, dz] = ai.dir, rx = -dz, rz = dx;
  const s = (Bx - c.x) * dx + (Bz - c.z) * dz;
  const [nx, nz] = ai.next, nrx = -nz, nrz = nx;
  const q = (c.x - Bx) * nx + (c.z - Bz) * nz;
  const turning = nx !== dx || nz !== dz;
  if ((turning && q > 2.5 && s < 6) || (!turning && s < -1)) { // entered next segment
    ai.dir = ai.next; ai.bi += nx; ai.bj += nz;
    if (!valid(ai.bi, ai.bj)) { ai.bi -= nx * 2; ai.bj -= nz * 2; ai.dir = [-nx, -nz]; }
    chooseNext(ai); return A.laneTarget(c, ai);
  }
  if (s > 10 || !turning) return { x: Bx + rx * ai.lane - dx * (s - 8), z: Bz + rz * ai.lane - dz * (s - 8), s, turning };
  return { x: Bx + nrx * ai.lane + nx * 6, z: Bz + nrz * ai.lane + nz * 6, s, turning };
};
const blockedAhead = (c, range) => {
  const fx = Math.sin(c.h), fz = Math.cos(c.h); let best = range;
  const chk = (x, z, lat) => { const rx = x - c.x, rz = z - c.z, al = rx * fx + rz * fz; if (al <= 0 || al > best) return; const la = Math.abs(rx * fz - rz * fx); if (la < lat) best = al; };
  for (const o of V().list) if (o !== c) chk(o.x, o.z, 2.1);
  for (const p of A.peds) if (p.down <= 0) chk(p.x, p.z, 1.6);
  if (!G.player.car) chk(G.player.x, G.player.z, 1.6);
  return best;
};
A.driveTraffic = (c, dt) => {
  const ai = c.ai, t = A.laneTarget(c, ai);
  const want = Math.atan2(t.x - c.x, t.z - c.z);
  const steer = G.clamp(G.angDiff(c.h, want) * 2.2, -1, 1);
  let target = ai.cruise || 12;
  if (t.turning && t.s < 22) target = 6.5;
  const free = blockedAhead(c, 16);
  if (free < 16) target = Math.min(target, Math.max(0, (free - 5.5) * 1.1));
  if (ai.panic > 0) { ai.panic -= dt; target = 17; }
  const vf = c.vx * Math.sin(c.h) + c.vz * Math.cos(c.h);
  const f = target < 0.3 && vf < 0.6 ? 0 : G.clamp((target - vf) * 0.6, -1, 1);
  if (free < 7 && vf > 2 && Math.random() < dt * 0.6 && G.d2(c.x, c.z, G.player.x, G.player.z) < 900) G.audio.sfx('horn');
  V().drive(c, { f, s: steer, hb: false }, dt);
};
A.drivePolice = (c, dt) => {
  const pl = G.player, tx0 = pl.car ? pl.car.x : pl.x, tz0 = pl.car ? pl.car.z : pl.z;
  const pv = pl.car || pl, CELL = W().CELL, ai = c.ai;
  const d = Math.hypot(tx0 - c.x, tz0 - c.z);
  const lvl = G.game.heat, top = ([0, 32, 37, 42, 46, 50][lvl] || 32) + (d > 90 ? 6 : 0);   // a unit far behind floors it
  let tx, tz, target = top;
  if (d < 70 && W().clearLine(c.x, c.z, tx0, tz0)) {
    // low stars: tail you from behind; three stars and up: cut you off and ram
    const vx = pv.vx || 0, vz = pv.vz || 0, sp = Math.hypot(vx, vz);
    if (lvl >= 3) { tx = tx0 + vx * 0.5; tz = tz0 + vz * 0.5; }
    else if (sp > 2) { tx = tx0 - vx / sp * 9; tz = tz0 - vz / sp * 9; target = Math.min(top, sp + (d - 12) * 0.8); }
    else { tx = tx0; tz = tz0; target = Math.min(top, Math.max(0, d - 7)); }
    if (!pl.car) target = d < 10 ? 0 : Math.min(16, d);
    ai.node = null;
  } else {
    if (!ai.node || G.d2(c.x, c.z, ai.node.i * CELL, ai.node.j * CELL) < 64) {
      const gm = G.game, ls = gm.unseen > 1.5 && gm.lastSeen;
      if (ls && ai.node && G.d2(c.x, c.z, ls.x + (ai.sx || 0), ls.z + (ai.sz || 0)) < 30 * 30) { const r = (gm.searchR || 120) * 1.6; ai.sx = (Math.random() - 0.5) * r; ai.sz = (Math.random() - 0.5) * r; }   // nothing here: search the streets in the search area
      if (!ls) ai.sx = ai.sz = 0;
      const cur = ai.node || W().nearestNode(c.x, c.z), goal = ls ? W().nearestNode(ls.x + (ai.sx || 0), ls.z + (ai.sz || 0)) : W().nearestNode(tx0, tz0);
      if (ai.node) {
        const opts = DIRS.map(([a, b]) => ({ i: cur.i + a, j: cur.j + b })).filter(n => valid(n.i, n.j));
        opts.sort((a, b) => (Math.abs(a.i - goal.i) + Math.abs(a.j - goal.j)) - (Math.abs(b.i - goal.i) + Math.abs(b.j - goal.j)) + (Math.random() - 0.5) * 0.1);
        ai.node = opts[0];
      } else ai.node = cur;
    }
    tx = ai.node.i * CELL; tz = ai.node.j * CELL;
    const nd = Math.hypot(tx - c.x, tz - c.z); if (nd < 26) target = 19;
  }
  const want = Math.atan2(tx - c.x, tz - c.z), diff = G.angDiff(c.h, want);
  const vf = c.vx * Math.sin(c.h) + c.vz * Math.cos(c.h);
  // reverse out when stuck
  ai.stuck = (Math.abs(vf) < 1 && target > 5) ? (ai.stuck || 0) + dt : 0;
  if (ai.stuck > 1.2) ai.rev = 1.1;
  if (ai.rev > 0) { ai.rev -= dt; V().drive(c, { f: -1, s: -Math.sign(diff), hb: false }, dt); return; }
  if (Math.abs(diff) > 1.4 && vf > 8) target = 8;
  const f = G.clamp((target - vf) * 0.5, -1, 1);
  V().drive(c, { f, s: G.clamp(diff * 2.5, -1, 1), hb: Math.abs(diff) > 1.2 && vf > 12 }, dt);
};
})();
