// Great Thief Adventure — game loop, camera, police heat, jobs, HUD
'use strict';
(() => {
const $ = id => document.getElementById(id);
const W = G.world, V = G.veh, A = G.act;
// js/flight.js (the C-17 and the police chopper) loads after this file; until it does, nothing flies
G.flight = { on: false, heli: null, board: () => false, tapE() {}, drive() {}, hint: () => '', update() {}, reset() {}, heliAim: () => null, heliHit: () => null };
const game = G.game = { money: 0, heat: 0, heatT: 0, unseen: 0, paused: true, started: false, job: null, jobsDone: 0, over: 0, msgT: 0, toastT: 0, radioT: 0, up: {}, owned: {}, outfits: [0], outfit: 0, personal: null, nitro: 1, stamina: 100, slow: 1 };
G.time = 0; G.shake = 0;

// ---------- renderer / scene ----------
// Graphics: Auto, High or Safe. New players start on High; it still drops shadows when the game runs
// slowly and switches to Safe on its own if the picture comes up blank. Safe (no shadows or smoothing,
// lower resolution) is for school laptops and older devices. #safe / #high / #auto in the address also pick one.
const GFX = ['auto', 'high', 'safe'], GFXK = 'gta-graphics';
const gfxPick = (location.hash.match(/#(safe|high|auto)\b/) || [])[1] || (() => { try { return localStorage.getItem(GFXK); } catch (e) { return null; } })() || 'high';
const gfxSet = (m) => { try { localStorage.setItem(GFXK, m); } catch (e) {} };
const weak = (navigator.deviceMemory || 8) <= 4 || /CrOS/.test(navigator.userAgent);
const safe = gfxPick === 'safe' || (gfxPick === 'auto' && weak);
G.gfx = { pick: GFX.includes(gfxPick) ? gfxPick : 'high', safe };
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: !safe, powerPreference: safe ? 'default' : 'high-performance', preserveDrawingBuffer: safe }); }
catch (e) { document.getElementById('gfxerr').style.display = 'grid'; document.getElementById('gfxmsg').textContent = 'This browser could not start 3D graphics (WebGL). Try updating the browser, turning on hardware acceleration, or another device.'; throw e; }
G.renderer = renderer;
renderer.setPixelRatio(safe ? Math.min(devicePixelRatio, 1) : Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = !safe; renderer.shadowMap.type = THREE.PCFShadowMap;
$('view').appendChild(renderer.domElement);
// report (never undo) anything outside the game that hides, removes or covers the 3D view
const startEls = new Set(document.querySelectorAll('*'));
// added inside one of the game's own panels (shop list, arcade, phone…), not by something else
const ownUI = (el) => { for (let a = el.parentElement; a; a = a.parentElement) if (startEls.has(a)) return a !== document.body && a !== document.documentElement; return false; };
const descEl = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
let viewReported = false;
const viewCheck = () => {
  if (viewReported || !game.started || !G.showErr) return;
  const cvEl = renderer.domElement, box = $('view'), why = [];
  if (!cvEl.isConnected || !box || !box.isConnected) why.push('the 3D view was removed from the page');
  else {
    for (const [el, name] of [[box, 'its box'], [cvEl, 'the 3D view']]) {
      const cs = getComputedStyle(el), r = el.getBoundingClientRect();
      if (cs.display === 'none') why.push(name + ' is set to display:none');
      else if (cs.visibility !== 'visible') why.push(name + ' is set to visibility:' + cs.visibility);
      else if (+cs.opacity < 0.5) why.push(name + ' is see-through (opacity ' + cs.opacity + ')');
      else if (r.width < 20 || r.height < 20) why.push(name + ' was shrunk to ' + Math.round(r.width) + 'x' + Math.round(r.height));
      if (cs.filter && cs.filter !== 'none' && !(el === box && /^blur\(/.test(cs.filter))) why.push(name + ' has a filter: ' + cs.filter.slice(0, 60));
    }
    const stack = document.elementsFromPoint(innerWidth / 2, innerHeight / 2), i = stack.indexOf(cvEl);
    const over = (i < 0 ? stack : stack.slice(0, i)).filter(el => !startEls.has(el) && !ownUI(el) && !el.closest('#punchUI, #barchat') && el !== document.documentElement && el !== document.body);
    if (over.length) why.push('something added to the page is covering it: ' + over.slice(0, 3).map(descEl).join(', '));
    else if (i < 0) why.push('the 3D view is not on screen at the centre');
  }
  // only speak up when the view is really hidden: extensions often add styles that change nothing
  if (!why.length) return;
  const extra = [...document.querySelectorAll('body > *')].filter(el => !startEls.has(el) && !['punchUI', 'barchat'].includes(el.id) && el.tagName !== 'SCRIPT' && el.tagName !== 'STYLE');
  // where does a hiding rule come from? (inline style, an added <style>, another site's stylesheet, adopted sheets)
  const src = [];
  if (box && box.getAttribute('style')) src.push('inline style on its box: "' + box.getAttribute('style').slice(0, 80) + '"');
  const sheets = [...document.styleSheets, ...(document.adoptedStyleSheets || [])];
  for (const sh of sheets) {
    const where = sh.href ? sh.href : sh.ownerNode ? ('<' + sh.ownerNode.tagName.toLowerCase() + (sh.ownerNode.id ? ' id=' + sh.ownerNode.id : '') + '>' + (startEls.has(sh.ownerNode) ? ' in the game page' : ' added after the page loaded') + (sh.ownerNode.textContent ? ': ' + sh.ownerNode.textContent.trim().slice(0, 60) : '')) : 'a sheet added by script';
    let rules; try { rules = [...sh.cssRules]; } catch (e) { if (!/fonts\.googleapis/.test(sh.href || '')) src.push('unreadable stylesheet from ' + where); continue; }
    for (const r of rules) {
      if (!r.selectorText || !r.style) continue; let hit = false;
      try { hit = (box && box.matches(r.selectorText)) || cvEl.matches(r.selectorText); } catch (e) {}
      if (hit && (r.style.display === 'none' || r.style.visibility === 'hidden' || r.style.opacity === '0')) src.push('rule "' + r.cssText.slice(0, 90) + '" from ' + where);
    }
  }
  const addedScripts = [...document.querySelectorAll('script, style, link[rel=stylesheet]')].filter(el => !startEls.has(el) && !(el.tagName === 'STYLE' && el.textContent.startsWith('#punchUI')) && !(el.dataset && el.dataset.game));   // data-game: our own lazy-loaded models
  if (addedScripts.length) src.push('added to the page after it loaded: ' + addedScripts.slice(0, 4).map(el => el.tagName.toLowerCase() + (el.src || el.href ? ' ' + (el.src || el.href).slice(0, 70) : '')).join(', '));
  if (src.length) why.push('SOURCE: ' + src.join(' | '));
  if (why.length) {
    viewReported = true;
    G.showErr('The 3D city is drawing fine, but something outside the game is hiding it: ' + why.join('; ') + (extra.length ? '. Added to the page by something else: ' + extra.slice(0, 4).map(descEl).join(', ') : '') + '. None of this is in the game\u2019s own code.');
  }
};
setInterval(viewCheck, 2000);
const gpuName = (() => { try { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); return x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); } catch (e) { return 'unknown'; } })();
G.gfx.gpu = gpuName;
// something went wrong with the 3D view: switch to Safe graphics and reload once, otherwise explain on screen
const gfxFail = (why) => {
  if (G.gfx.failed) return; G.gfx.failed = true;
  let tried = false; try { tried = sessionStorage.getItem('gta-safe-tried') === '1'; } catch (e) {}
  if (!safe || !tried) {
    try { sessionStorage.setItem('gta-safe-tried', '1'); } catch (e) {}
    gfxSet('safe'); try { if (G.game.started) G.game.save(); } catch (e) {}
    $('gfxerr').style.display = 'grid'; $('gfxmsg').textContent = 'The 3D view had a problem (' + why + '). Restarting in Safe graphics…';
    setTimeout(() => location.replace(location.pathname + location.search), 1200);
  } else {
    $('gfxerr').style.display = 'grid';
    $('gfxmsg').textContent = 'The 3D view still is not working on this device (' + why + '). Graphics chip: ' + gpuName + '. Try closing other tabs, turning on hardware acceleration in the browser settings, or another browser or device.';
  }
};
renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gfxFail('graphics context lost'); });
// any error while playing is shown on screen (with the browser and graphics chip), so it can be reported
let errShown = 0;
const showErr = (msg) => {
  if (errShown++ > 0) return; const el = $('errbox'); if (!el) return;
  el.querySelector('p').textContent = String(msg).slice(0, 900);
  el.querySelector('small').textContent = `Graphics: ${gpuName} · ${G.gfx.safe ? 'Safe' : 'High'} · ${navigator.userAgent.replace(/^Mozilla\/5\.0 /, '').slice(0, 140)}`;
  el.style.display = 'block';
};
G.showErr = showErr;
addEventListener('error', (e) => { const m = e.message || (e.error && e.error.message) || 'unknown error'; showErr(m + (e.filename ? ` (${e.filename.split('/').pop()}:${e.lineno})` : '')); if (!G.gfx.failed && game.started && /WebGL|shader|program|GL_/i.test(String(m))) gfxFail(String(m).slice(0, 120)); });
addEventListener('unhandledrejection', (e) => showErr((e.reason && e.reason.message) || String(e.reason)));
// after the first frames: is anything actually being drawn? (the sky is never pure black)
let gfxChecks = 0;
const gfxCheck = () => {
  const gl = renderer.getContext();
  if (gl.isContextLost()) return gfxFail('graphics context lost');
  const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(4); let lit = 0;
  for (const fx of [0.2, 0.5, 0.8]) for (const fy of [0.15, 0.5, 0.85]) { gl.readPixels(Math.floor(w * fx), Math.floor(h * fy), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (px[0] + px[1] + px[2] > 6) lit++; }
  if (!lit && ++gfxChecks >= 2) gfxFail('blank picture');
  else if (lit) { gfxChecks = 0; try { sessionStorage.removeItem('gta-safe-tried'); } catch (e) {} }
};
const scene = G.scene = new THREE.Scene();
const sky = document.createElement('canvas'); sky.width = 2; sky.height = 256;
{ const g = sky.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#4fa3d9'); gr.addColorStop(0.55, '#ffd29a'); gr.addColorStop(1, '#ffb27a'); g.fillStyle = gr; g.fillRect(0, 0, 2, 256); }
scene.background = new THREE.CanvasTexture(sky);
scene.fog = new THREE.Fog(0xffcf9e, 160, 520);
const camera = G.camera = new THREE.PerspectiveCamera(62, 1, 0.5, 1600);
const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x8a7a5e, 0.62); scene.add(hemi);
const sun = G.sun = new THREE.DirectionalLight(0xffe2b8, 0.78);
sun.castShadow = !safe; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 400 });
sun.shadow.bias = -0.0006; scene.add(sun); scene.add(sun.target);
let viewW = 0, viewH = 0;
// match the drawing buffer to the canvas's real on-screen size (checked every frame, not only on resize events)
const resize = () => {
  const el = renderer.domElement, w = el.clientWidth || innerWidth, h = el.clientHeight || innerHeight;
  if (!w || !h || (w === viewW && h === viewH)) return;
  viewW = w; viewH = h; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
};
addEventListener('resize', resize); resize();

W.build(scene);
G.palace.build(scene, hemi);
G.boutique.build(scene, hemi);
G.bar.build(scene, hemi);
G.showroom.build(scene, hemi);
G.bank.build(scene, hemi);
V.fx.init();
G.tod.init(scene, hemi, sun);
// window reflections: a cube camera high over the middle of town sees the sky and the buildings around; the glass mirrors
// it. It re-renders, one face a frame, when the light changes (time of day, weather), so it never stalls a frame
const envCap = (() => {
  if (safe || !W.glassMats || !THREE.WebGLCubeRenderTarget) return null;
  const rt = new THREE.WebGLCubeRenderTarget(96, { format: THREE.RGBFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const cc = new THREE.CubeCamera(2, 1400, rt), mid = W.CELL * (W.N - 1) / 2; cc.position.set(mid, 38, mid); scene.add(cc);
  W.envMap = rt.texture; for (const m of W.glassMats) { m.envMap = rt.texture; m.needsUpdate = true; }
  let face = 6, hour = -99, wx = '';
  const one = (f) => {
    const prev = renderer.getRenderTarget(), au = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
    rt.texture.generateMipmaps = f === 5; renderer.setRenderTarget(rt, f); renderer.render(scene, cc.children[f]);
    renderer.setRenderTarget(prev); renderer.shadowMap.autoUpdate = au;
  };
  return () => {
    const n = G.tod.night || 0, k = (G.weather && G.weather.kind) || '';
    for (const m of W.glassMats) m.reflectivity = m.userData.reflect * (1 - n * 0.8);   // lit windows at night, not mirrors
    if (face >= 6) {
      const dh = Math.abs(G.tod.hour - hour); if (Math.min(dh, 24 - dh) < 0.4 && k === wx) return;
      const first = hour === -99; hour = G.tod.hour; wx = k; face = 0;
      if (first) { scene.updateMatrixWorld(); for (let f = 0; f < 6; f++) one(f); face = 6; return; }
    }
    one(face++);
  };
})();

// ---------- markers ----------
const markers = [];
const mkMarker = (x, z, color, r = 2.2) => {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 3, 24, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
  ring.position.y = 1.5; g.add(ring);
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.4, 4), new THREE.MeshBasicMaterial({ color })); arrow.rotation.x = Math.PI; arrow.position.y = 5; g.add(arrow);
  g.position.set(x, 0.2, z); scene.add(g);
  const m = { g, arrow, x, z, r, color }; markers.push(m); return m;
};
const rmMarker = m => { if (!m) return; scene.remove(m.g); markers.splice(markers.indexOf(m), 1); };

// ---------- pickups ----------
const pickups = [];
const cashGeo = new THREE.BoxGeometry(0.9, 0.45, 0.5), cashMat = new THREE.MeshLambertMaterial({ color: 0x3ccf6e, emissive: 0x0f5a28 });
const heartGeo = new THREE.OctahedronGeometry(0.5), heartMat = new THREE.MeshLambertMaterial({ color: 0xff4d6d, emissive: 0x6a0f20 });
const spawnPickup = (kind) => {
  const s = W.sidewalkPoint(); const m = new THREE.Mesh(kind === 'cash' ? cashGeo : heartGeo, kind === 'cash' ? cashMat : heartMat);
  m.position.set(s.x, 1, s.z); m.castShadow = true; scene.add(m); pickups.push({ kind, m, x: s.x, z: s.z, v: kind === 'cash' ? 50 + Math.floor(Math.random() * 6) * 25 : 35 });
};
for (let i = 0; i < 10; i++) spawnPickup('heart');

// ---------- jobs ----------
const JOBS = [
  // foot: no vehicles allowed (5 s to get out of one, 12 s if the text came while you were driving). Half the jobs are on foot
  { title: 'Hot Pizza', give: 'Run a pizza to a customer a few blocks away before it gets cold. On foot: no cars.', kind: 'deliver', pay: 250, time: 1.15, foot: true, near: [90, 190] },
  { title: 'Lost Luggage', give: 'A tourist left a suitcase at a café. Carry it back to the hotel. On foot: no cars.', kind: 'deliver', pay: 300, time: 1.2, foot: true, near: [110, 220] },
  { title: 'Getaway Driver', give: 'Pick up the crew, then lose the cops.', kind: 'getaway', pay: 700 },
  { title: 'Fast Fare', give: 'A passenger is late for a flight. Step on it!', kind: 'deliver', pay: 400, time: 0.85 },
  { title: 'Car Collector', give: 'Bring any Viento GT sports car to Dex\'s Garage.', kind: 'collect', pay: 900, want: 'sports' },
  { title: 'Street Race', give: 'Beat Rosa\'s crew through every checkpoint to the finish.', kind: 'race', pay: 550 },
  // unlocked at level 3 (XP from swimming, the arcade and driving)
  { title: 'Deep Dive', give: 'Swim out past the surf for a lost crate and bring it back to Marisol on the beach. Mind the sharks. On foot: no boats, no cars.', kind: 'dive', pay: 1500, lvl: 3, foot: true },
  { title: 'VIP Transfer', give: 'A film star is late for a premiere. Get them there on time.', kind: 'deliver', pay: 600, time: 0.95 },
  { title: 'Muscle Order', give: 'Bring a Bandera SS to Dex\'s Garage.', kind: 'collect', pay: 1200, want: 'muscle' },
  // the big money: level 4 and up
  { title: 'Fragile Cargo', give: 'Carry a case of rare wine across town by hand. Every knock you take breaks a bottle. On foot: no cars.', kind: 'deliver', pay: 2000, time: 1.3, fragile: 20, lvl: 4, foot: true, near: [200, 340] },
  { title: 'Long Haul', give: 'Rush a sealed package to the far side of the city. No stopping.', kind: 'deliver', pay: 2000, time: 0.85, far: [560, 950], lvl: 4 },
  { title: 'Ghost Order', give: 'A collector wants a Ghost RS. Find one and bring it to Dex\'s Garage.', kind: 'collect', pay: 2000, want: 'super', lvl: 4 },
  // level 6: the jobs everybody wants
  { title: 'The Big Getaway', give: 'A bank crew needs a wheelman. Pick them up, survive a 4-star chase, drop them at Dex\'s.', kind: 'getaway', pay: 4000, heat: 4, lvl: 6 },
  { title: 'Hot Property', give: 'Lift an Apex GP race car. It has a tracker: lose the cops before you bring it to Dex\'s Garage.', kind: 'collect', pay: 4000, want: 'formula', hot: 3, lvl: 6 },
  // more on foot (added at the end so saved progress keeps its place; ORDER below sets when each one is offered)
  { title: 'Flyer Run', give: 'Put up Pixel Palace flyers at 3 spots around the neighbourhood. On foot: no cars.', kind: 'rounds', pay: 300, stops: 3, hop: [50, 120], time: 1.3, foot: true, stopMsg: 'Flyer up' },
  { title: 'Taco Run', give: 'Two lunch orders from Taco Loco, two different doors. Hurry, they\'re hot. On foot: no cars.', kind: 'rounds', pay: 350, stops: 2, hop: [70, 150], time: 1.15, foot: true, stopMsg: 'Order delivered' },
  { title: 'Dead Drop', give: 'Pick up an envelope and leave it at the drop. The cameras watch the roads, so walk. On foot: no cars.', kind: 'rounds', pay: 1200, stops: 2, hop: [140, 260], time: 1.25, foot: true, stopMsg: 'Envelope picked up', lvl: 3 },
  { title: 'Marathon Bet', give: 'Rosa bet her crew you can\'t run across town in time. Prove her right. On foot: no cars.', kind: 'deliver', pay: 1000, time: 1.0, foot: true, near: [300, 420], lvl: 3 },
  { title: 'Hot Bag', give: 'Carry a bag of stolen cash to the fence with 2 stars on you. Lose the cops before the drop: cut through alleys, duck into a shop or crouch behind cover. On foot: no cars.', kind: 'deliver', pay: 2000, foot: true, near: [220, 360], heat: 2, clean: true, lvl: 4 },
  { title: 'The Long Run', give: 'Diamonds split across 4 drops, and 3 stars on you from the start. Lose the cops before the last one: cut through alleys, duck into a shop or crouch behind cover. On foot: no cars.', kind: 'rounds', pay: 4000, stops: 4, hop: [110, 220], foot: true, heat: 3, clean: true, stopMsg: 'Drop made', lvl: 6 },
];
// the order texts come in: on-foot and driving jobs take turns (indices into JOBS)
const ORDER = [0, 14, 2, 1, 3, 15, 4, 5, 6, 16, 7, 17, 8, 9, 18, 10, 11, 19, 12, 13];
const TEXTS = [
  { from: "Luigi's Pizza", c: '#e63946', msg: "My delivery guy quit. Customer's only a few blocks away: run this pie over before it's cold? On foot, no cars." },
  { from: 'Bayview Hotel', c: '#2a9d8f', msg: 'A guest left a suitcase at a café near you. Could you carry it back to us on foot? We tip well.' },
  { from: 'Vinnie', c: '#6d597a', msg: "Crew needs a wheelman. Pick 'em up, shake the cops, drop 'em at Dex's. Easy money." },
  { from: 'Sunny Cab Dispatch', c: '#f4a261', msg: "Passenger's about to miss a flight. Can you step on it?" },
  { from: 'Dex', c: '#1d7a6b', msg: 'Got a buyer for a Viento GT. Find one and bring it to the garage, I pay top dollar.' },
  { from: 'Rosa', c: '#ff5d8f', msg: 'Street race in an hour, winner takes the pot. Meet my crew at the start line. You in?' },
  { from: 'Marisol', c: '#0096c7', msg: "Word is you can swim now. A crate went off my boat way out past the beach. Sharks out there, so be quick. Swim it back to me, no boats." },
  { from: 'Starlight Talent', c: '#c9a227', msg: 'Our client is stuck in traffic and the red carpet starts in minutes. Can you drive? Discretion appreciated.' },
  { from: 'Dex', c: '#1d7a6b', msg: 'Buyer wants a Bandera SS, any colour. Find one, bring it in, get paid.' },
  { from: 'Casa Vinho', c: '#7b2d43', msg: "Twelve bottles, older than you are, $2,000 to carry them across town by hand. Cars shake them. Don't trip." },
  { from: 'Palmera Couriers', c: '#3a86ff', msg: 'Sealed package, far side of the city, tight deadline. $2,000 if it makes it in time.' },
  { from: 'Dex', c: '#1d7a6b', msg: 'Big one. A collector wants a Ghost RS. Find one and bring it to the garage. $2,000.' },
  { from: 'Vinnie', c: '#6d597a', msg: "The big score. My best crew, a bank job, and every cop in town after you. $4,000 if you get them to Dex's." },
  { from: 'Rosa', c: '#ff5d8f', msg: "Some rich kid keeps an Apex GP on the street. It's got a tracker, so it'll get loud. Lose the heat, bring it to Dex. $4,000." },
  { from: 'Pixel Palace', c: '#9b5de5', msg: 'Tournament Friday! Can you stick our flyers up at 3 spots around here? On foot, we want people to see you.' },
  { from: 'Taco Loco', c: '#f77f00', msg: 'Two orders, two doors, close by. Run them over while they are hot? No car, it is quicker on foot.' },
  { from: 'Vinnie', c: '#6d597a', msg: "Envelope to pick up, envelope to drop. Cameras read plates, so walk it. Don't open it." },
  { from: 'Rosa', c: '#ff5d8f', msg: "I bet my crew $500 you can run across town before the clock does. Don't make me look stupid. No cars!" },
  { from: 'Vinnie', c: '#6d597a', msg: "Bag of hot cash, cops already sniffing. Walk it to my fence, lose the badges first. $2,000." },
  { from: 'Vinnie', c: '#6d597a', msg: "The big one. Diamonds, four drops, and the cops are already on it. On foot the whole way. $4,000." },
];
game.done = {};
// a job with a level (lvl) stays locked until the player has the XP for it
const unlocked = k => !JOBS[k].lvl || game.level() >= JOBS[k].lvl;
const showJobs = () => { if (JOBS.every((j, k) => game.done[k] || !unlocked(k))) { game.done = {}; game.replay = true; } };
// ---------- phone: job offers by text ----------
const phone = { offer: null, wait: 10, skip: -1 };
const nextOffer = () => {
  const open = ORDER.filter(k => !game.done[k] && unlocked(k));
  if (phone.fresh != null && open.includes(phone.fresh)) return phone.fresh;   // a mission just unlocked: that text comes first
  const pick = open.filter(k => k !== phone.skip);
  return (pick.length ? pick : open)[0];
};
const showPhone = (k) => {
  const T = TEXTS[k], J = JOBS[k], el = $('phone');
  phone.offer = { k, t: 25 };
  if (k === phone.fresh) phone.fresh = null;   // a new mission jumps the queue once
  el.querySelector('.av').textContent = T.from[0]; el.querySelector('.av').style.background = T.c;
  el.querySelector('.who').textContent = T.from; el.querySelector('.bub').textContent = T.msg;
  el.querySelector('.pay').textContent = `${J.title} · pays ${G.fmt(J.pay)}${J.foot ? ' · 🚶 on foot' : ''}`;
  el.classList.add('on');
  if (G.audio.on) { G.audio.tone(1318, 0.09, 'sine', 0.12); G.audio.tone(1760, 0.14, 'sine', 0.1, 0, 0.11); }
};
const hidePhone = (wait) => { phone.offer = null; phone.wait = wait; $('phone').classList.remove('on'); };
const acceptOffer = () => { const o = phone.offer; if (!o || game.job) return; hidePhone(20); if (JOBS[o.k].kind === 'race') bookRace(o.k); else startJob(o.k); };
const declineOffer = () => { const o = phone.offer; if (!o) return; phone.skip = o.k; hidePhone(30); toast('Declined'); };
const updatePhone = (dt) => {
  if (phone.offer) {
    phone.offer.t -= dt; $('phone').querySelector('.tm i').style.width = Math.max(0, phone.offer.t / 25 * 100) + '%';
    if (G.hit('KeyY')) acceptOffer(); else if (G.hit('KeyN')) declineOffer();
    else if (phone.offer.t <= 0 || game.job || game.over > 0) { phone.skip = phone.offer.k; hidePhone(25); }
    return;
  }
  if (!phoneOn() || game.job || game.race || game.heat > 0 || game.over > 0 || G.crime.job || G.shops.open || G.arcade.open || G.palace.busy || G.bar.seated || (G.cab && G.cab.st)) return;   // not while a cab is coming or you're in one
  phone.wait -= dt;
  if (phone.wait <= 0) showPhone(nextOffer());
};
$('phY').onclick = acceptOffer; $('phN').onclick = declineOffer;
const roadPoint = (minD, maxD, fx, fz) => {
  for (let t = 0; t < 200; t++) {
    const i = Math.floor(Math.random() * W.N), j = Math.floor(Math.random() * (W.N - 1)), along = Math.random() < 0.5;
    const x = along ? (j + 0.5) * W.CELL : i * W.CELL + W.ROAD * 0.37, z = along ? i * W.CELL + W.ROAD * 0.37 : (j + 0.5) * W.CELL;
    const d = Math.hypot(x - fx, z - fz); if (d > minD && d < maxD) return { x, z };
  }
  return { x: W.SIZE / 2, z: W.SIZE / 2 };
};
// a spot on a sidewalk at the right distance, for jobs done on foot
const footPoint = (minD, maxD, fx, fz) => {
  for (let t = 0; t < 300; t++) { const s = W.sidewalkPoint(), d = Math.hypot(s.x - fx, s.z - fz); if (d > minD && d < maxD) return s; }
  return roadPoint(minD, maxD, fx, fz);
};
const startJob = (k, def = JOBS[k]) => {
  const pl = G.player, px = pl.car ? pl.car.x : pl.x, pz = pl.car ? pl.car.z : pl.z;
  const job = game.job = { def, k, stage: 0, t: 0 };
  if (def.kind === 'deliver' && !def.foot) { const p = roadPoint(...(def.far || [250, 520]), px, pz); job.dmg = 0; job.dest = mkMarker(p.x, p.z, 0x3ccf6e, 3); job.t = Math.round(Math.hypot(p.x - px, p.z - pz) / 9 * def.time + 12); }
  // on foot: a spot on the sidewalk, and a clock set for a run (about 5 m/s with breathers, round the blocks)
  if (def.foot) { job.grace = !!pl.car; job.hp = pl.health; job.dmg = 0; if (def.heat) { setHeat(Math.max(game.heat, def.heat)); game.dispatchT = 12; toast('Head start: the first car is 12 seconds out. Get off the main roads.'); } }
  if (def.kind === 'deliver' && def.foot) { const p = footPoint(...def.near, px, pz); job.dest = mkMarker(p.x, p.z, 0x3ccf6e, 3); if (def.time) job.t = Math.round(Math.hypot(p.x - px, p.z - pz) * 1.35 / 5 * def.time + 15); }
  if (def.kind === 'rounds') {
    job.stops = []; let fx = px, fz = pz, run = 0;
    for (let i = 0; i < def.stops; i++) { const s = footPoint(...def.hop, fx, fz); run += Math.hypot(s.x - fx, s.z - fz); job.stops.push(s); fx = s.x; fz = s.z; }
    job.dest = mkMarker(job.stops[0].x, job.stops[0].z, 0x3ccf6e, 3); job.stage = 0;
    if (def.time) job.t = Math.round(run * 1.35 / 5 * def.time + 10 + def.stops * 5);
  }
  if (def.kind === 'getaway') { const p = roadPoint(120, 260, px, pz); job.dest = mkMarker(p.x, p.z, 0x5ab0ff, 3); }
  if (def.kind === 'collect') { job.dest = mkMarker(W.specials.garage.x, W.specials.garage.z, 0x3ccf6e, 4); if (def.want) { const s = roadPoint(60, 140, px, pz); const c = V.spawn(def.want, s.x, s.z, Math.random() * 6); c.parked = true; } }
  if (def.kind === 'dive') {
    // meet at the beach straight south of wherever you are, then swim far enough out that the sharks come
    const bx = G.clamp(px, 30, 820);
    job.dest = mkMarker(bx, W.bounds.z1 - 6, 0x3ccf6e, 3);
    job.crateAt = { x: G.clamp(bx + (Math.random() - 0.5) * 60, 20, 830), z: W.bounds.z1 + 60 + Math.random() * 12 };
  }
  big(def.title, def.give); G.audio.sfx('job');
};
const endJob = (ok, msg, title) => {
  const j = game.job; if (!j) return;
  if (j.def.story) { game.job = null; phone.wait = 20; G.story.end(ok, msg, title); save(); return; }
  rmMarker(j.dest); game.job = null;
  if (j.race) endRace();
  if (j.crate) scene.remove(j.crate);
  const st = j.def.starter;
  if (ok && !st) game.done[j.k] = true;
  const left = JOBS.filter((x, k) => !game.done[k] && unlocked(k)).length;
  showJobs();
  if (ok && !left && !st) toast('Every job done! Your contacts will text you for replays');
  if (!st) phone.skip = j.k;
  phone.wait = ok ? 15 : 25;
  if (ok) { addMoney(j.def.pay); game.jobsDone++; game.addXp(25, 'job done'); big('Job done!', `${msg || j.def.title} · +${G.fmt(j.def.pay)}`); G.audio.sfx('job'); }
  else { big(title || 'Job failed', msg); G.audio.sfx('fail'); }
  if (ok && st && phoneOn()) { phone.wait = 8; toast('Word is out. Your phone will buzz when there\'s work'); }
  save();
};
// ---------- starter missions: the job texts only start once a couple of jobs are done ----------
const STARTERS = [
  { title: 'Test Drive', give: 'Dex wants to see you drive. Reach the green marker before the clock runs out.', kind: 'deliver', pay: 150, time: 1.6, starter: true },
  { title: 'First Wheels', give: 'Dex has a buyer waiting. Bring him any car, just not your own.', kind: 'collect', pay: 300, starter: true },
];
const phoneOn = () => game.jobsDone >= STARTERS.length;
const starter = { m: null, i: -1 };
const updateStarter = () => {
  const want = phoneOn() || game.job ? -1 : game.jobsDone;
  if (starter.i !== want) {
    rmMarker(starter.m); starter.m = null; starter.i = want;
    if (want >= 0) { const gz = W.specials.garage, s = want === 0 ? roadPoint(25, 80, gz.x, gz.z) : roadPoint(140, 260, gz.x, gz.z); starter.m = mkMarker(s.x, s.z, 0xffcc00, 3); }
  }
  const m = starter.m; if (!m) return '';
  const pl = G.player, px = pl.car ? pl.car.x : pl.x, pz = pl.car ? pl.car.z : pl.z;
  if (G.d2(px, pz, m.x, m.z) > (m.r + 1.5) ** 2) return '';
  if (game.heat > 0) return 'Lose the cops before you start a job';
  if (game.over > 0 || G.crime.job) return '';
  startJob(-1, STARTERS[starter.i]); return '';
};
const updateJob = (dt) => {
  const j = game.job; if (!j) return;
  const pl = G.player, car = pl.car, px = car ? car.x : pl.x, pz = car ? car.z : pl.z;   // pl: also used by on-foot jobs
  const at = m => m && G.d2(px, pz, m.x, m.z) < (m.r + 1.5) ** 2;
  if (j.t) { j.t -= dt; if (j.t <= 0) return endJob(false, 'Out of time.'); }
  const d = j.def;
  // on-foot jobs: no cars, bikes, boats or planes. A few seconds to get out, then the job's off
  if (d.foot) {
    if (car || (G.flight && G.flight.on)) {
      const lim = j.grace ? 12 : 5; j.inCar = (j.inCar || 0) + dt;
      if (j.inCar > lim) return endJob(false, 'This job was on foot only. No vehicles.', 'Job failed');
      objective(`<b>On foot only!</b> ${j.grace ? 'Park and get out' : 'Get out of the vehicle'} · ${Math.ceil(lim - j.inCar)}s`); return;
    }
    j.inCar = 0; j.grace = false;
    // fragile on foot: every hit you take breaks a bottle
    if (d.fragile) { j.dmg += Math.max(0, j.hp - pl.health); j.hp = pl.health; if (j.dmg >= d.fragile) return endJob(false, 'You took one knock too many. The wine is ruined.'); }
  }
  const tag = d.foot ? ' · <b>on foot</b>' : '';
  if (d.kind === 'deliver' && d.foot) {
    const wait = d.clean && game.heat > 0;
    objective((wait ? '<b>Lose the cops</b>, then get to the green marker' : 'Get to the <b>green marker</b>') + tag + (d.fragile ? ` · wine ${Math.round(100 - j.dmg / d.fragile * 100)}% intact` : ''));
    if (at(j.dest)) { if (wait) objective('The fence won\'t open with cops around. <b>Lose them</b> first' + tag); else endJob(true, 'Delivered'); }
    return;
  }
  if (d.kind === 'rounds') {
    const last = j.stage === j.stops.length - 1, wait = last && d.clean && game.heat > 0;
    objective(`${wait ? '<b>Lose the cops</b>, then make the last stop' : `Stop ${j.stage + 1} of ${j.stops.length}: the <b>green marker</b>`}${tag}`);
    if (at(j.dest) && !wait) {
      if (last) return endJob(true, d.title === 'Dead Drop' ? 'Envelope dropped' : 'All done');
      rmMarker(j.dest); j.stage++; const s = j.stops[j.stage]; j.dest = mkMarker(s.x, s.z, 0x3ccf6e, 3);
      toast(`${d.stopMsg || 'Stop done'} · ${j.stage} of ${j.stops.length}`); G.audio.sfx('cash');
    } else if (at(j.dest)) objective('Not with cops on you. <b>Lose them</b>, then make the drop' + tag);
    return;
  }
  if (d.kind === 'deliver') {
    // fragile cargo: every bit of damage to the car you're driving breaks something
    if (d.fragile) {
      if (car && j.car === car) j.dmg += Math.max(0, j.carH - car.health);
      j.car = car; j.carH = car ? car.health : 0;
      if (j.dmg >= d.fragile) return endJob(false, 'Too many dents. The cargo is ruined.');
    }
    objective(`Get to the <b>green marker</b>${car ? '' : ' (a car would help)'}${d.fragile ? ` · cargo ${Math.round(100 - j.dmg / d.fragile * 100)}% intact` : ''}`);
    if (at(j.dest)) endJob(true, 'Delivered');
  } else if (d.kind === 'getaway') {
    if (j.stage === 0) { objective('Drive to the <b>blue marker</b> to pick up the crew'); if (at(j.dest) && car) { j.stage = 1; rmMarker(j.dest); j.dest = null; setHeat(Math.max(game.heat, d.heat || 2)); toast(d.heat >= 4 ? 'Crew aboard, and the whole force is coming. Lose them!' : 'Crew aboard: lose the cops!'); } }
    else if (j.stage === 1) { objective('Lose the cops'); if (game.heat === 0) { j.stage = 2; j.dest = mkMarker(W.specials.garage.x, W.specials.garage.z, 0x3ccf6e, 4); } }
    else { objective('Drop the crew at <b>Dex\'s Garage</b>'); if (at(j.dest)) endJob(true, 'Clean getaway'); }
    if (!car && j.stage > 0) endJob(false, 'You ditched the crew.');
  } else if (d.kind === 'collect') {
    const fits = car && !car.cab && (d.want ? car.type === d.want : !car.mine);
    // anywhere in the yard in front of the garage counts, not just the middle of the marker
    const there = car && G.d2(px, pz, j.dest.x, j.dest.z) < 9 * 9;
    const nm = d.want && V.TYPES[d.want].name, an = nm && /^[AEIOU]/.test(nm) ? 'an' : 'a';
    // a car with a tracker: the cops come as soon as you're in it, and Dex won't take it until they're gone
    if (d.hot && fits && !j.hot) { j.hot = true; setHeat(Math.max(game.heat, d.hot)); big('Tracker!', `The ${nm} is calling the cops. Lose them before Dex's`); }
    const why = there && !fits ? (d.want ? `Dex wants ${an} <b>${nm}</b>, not a ${car.d.name}` : 'Dex won\'t take <b>your own car</b>. Bring him a different one') : there && d.hot && game.heat > 0 ? '<b>Lose the cops</b> first. Dex won\'t open up with a tracker screaming' : '';
    objective(why || (d.hot && fits && game.heat > 0 ? `<b>Lose the cops</b>, then take the ${nm} to Dex's Garage` : `Bring ${d.want ? `${an} <b>${nm}</b>` : 'any <b>car</b> (not your own)'} to Dex's Garage${fits ? ` · condition ${Math.round(car.health)}%` : ''}`));
    if (there && fits && !(d.hot && game.heat > 0)) { endJob(true, 'Nice wheels'); car.driver = null; G.player.car = null; exitCar(car, true); V.remove(car); }
  } else if (d.kind === 'race') {
    updateRaceJob(j, car, at, dt);
  } else if (d.kind === 'story') {
    G.story.update(j, dt);
  } else if (d.kind === 'dive') {
    if (j.stage === 0) {
      objective('Get to the <b>beach</b>');
      if (at(j.dest)) {
        j.stage = 1; rmMarker(j.dest); const c = j.crateAt;
        j.dest = mkMarker(c.x, c.z, 0xffcc00, 3); j.dest.g.position.y = W.SEA_Y;
        j.crate = crateMesh(); j.crate.position.set(c.x, W.SEA_Y, c.z); scene.add(j.crate);
        toast('Swim out to the crate. Watch for sharks!');
      }
    } else if (j.stage === 1) {
      objective(`Swim out to the <b>crate</b> · ${Math.round(Math.hypot(j.crateAt.x - px, j.crateAt.z - pz))} m`);
      j.crate.position.y = W.SEA_Y + 0.05 + Math.sin(G.time * 1.6) * 0.15; j.crate.rotation.z = Math.sin(G.time * 1.1) * 0.12;
      if (!car && at(j.dest)) {
        scene.remove(j.crate); j.crate = null; rmMarker(j.dest);
        j.stage = 2; j.dest = mkMarker(G.clamp(px, 30, 820), W.bounds.z1 - 6, 0x3ccf6e, 3); toast('Got the crate! Swim it back to Marisol on the beach'); G.audio.sfx('cash');
      }
    } else {
      objective('Bring the crate back to <b>Marisol</b> on the beach');
      if (at(j.dest)) endJob(true, 'Crate delivered');
    }
  }
};

// the lost crate: a wooden box with an orange float, bobbing on the swell
const crateMesh = () => {
  const g = new THREE.Group(), wood = new THREE.MeshLambertMaterial({ color: 0xa87a4f }), band = new THREE.MeshLambertMaterial({ color: 0x5b4029 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.9, 1.0), wood); b.position.y = 0.1; b.castShadow = true; g.add(b);
  for (const x of [-0.45, 0.45]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.92, 1.02), band); s.position.set(x, 0.1, 0); g.add(s); }
  const f = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), new THREE.MeshLambertMaterial({ color: 0xff7a1a, emissive: 0x552200 })); f.position.set(0, 0.85, 0); g.add(f);
  return g;
};

// ---------- XP: swimming, the arcade, driving and jobs all earn it; new levels unlock missions ----------
game.xp = 0;
const LEVEL_CASH = 5000;                               // each new level pays $5,000
const xpFor = L => 50 * (L - 1) * L;                    // total XP for level L: 2 at 100, 3 at 300, 4 at 600, 5 at 1000...
const levelOf = xp => { let L = 1; while (xp >= xpFor(L + 1)) L++; return L; };
game.level = () => levelOf(game.xp);
const xp = { drive: 0, swim: 0, pop: null, dirty: 0 };
game.addXp = (n, why) => {
  n = Math.round(n); if (n <= 0) return;
  const was = levelOf(game.xp); game.xp += n; xp.dirty += n;
  // gains in a row from the same thing add up in one note
  if (xp.pop && xp.pop.why === why && xp.pop.t > 0) xp.pop.n += n; else xp.pop = { n, why };
  xp.pop.t = 2.2; $('xpPop').textContent = `+${xp.pop.n} XP · ${why}`; $('xpPop').classList.add('on');
  const L = levelOf(game.xp);
  if (L > was) {
    const fresh = JOBS.map((j, k) => k).filter(k => JOBS[k].lvl > was && JOBS[k].lvl <= L);
    // a cash bonus for every level reached: $5,000 each (two levels at once pays $10,000)
    const cash = LEVEL_CASH * (L - was);
    addMoney(cash);
    big('Level ' + L, `+${G.fmt(cash)} level bonus` + (fresh.length ? ` · New job${fresh.length > 1 ? 's' : ''} unlocked: ${fresh.map(k => JOBS[k].title).join(', ')}` : ''));
    toast(`Level ${L} bonus: +${G.fmt(cash)}`);   // the banner can be covered by a "Job done!" right after
    G.audio.sfx('job'); G.audio.sfx('cash');
    if (fresh.length) { phone.fresh = fresh[0]; phone.wait = Math.min(phone.wait, 6); }
    save(); xp.dirty = 0;
  }
};
const updateXp = (dt) => {
  const p = G.player;
  if (game.over <= 0) {
    // driving: a point for every 50 m behind the wheel; swimming: a point every 2 s in the water
    if (p.car && !p.car.dead) { const sp = V.speed(p.car); if (sp > 3) { xp.drive += sp * dt; if (xp.drive >= 50) { const n = Math.floor(xp.drive / 50); xp.drive -= n * 50; game.addXp(n, 'driving'); } } }
    else if (p.swim) { xp.swim += dt; if (xp.swim >= 2) { xp.swim -= 2; game.addXp(1, 'swimming'); } }
  }
  if (xp.pop && (xp.pop.t -= dt) <= 0) { $('xpPop').classList.remove('on'); xp.pop = null; }
  if (xp.dirty >= 15) { xp.dirty = 0; save(); }
};
// your level lives on the title screen, not the HUD
const showLevel = (x) => {
  const L = levelOf(x), a = xpFor(L), b = xpFor(L + 1);
  $('lvN').textContent = 'Lv ' + L; $('xb').firstChild.style.width = Math.min(100, (x - a) / (b - a) * 100) + '%';
  $('lvX').textContent = `${G.fmt(x).replace('$', '')} XP · ${G.fmt(b - x).replace('$', '')} to level ${L + 1}`;
};

// ---------- street race: Rosa books it for an hour after her text, then her crew races you for real ----------
const RIVALS = [
  { name: 'Rosa', type: 'roadster', color: '#ff5d8f', cap: 33 },
  { name: 'Kai', type: 'sports', color: '#00c2a8', cap: 31.5 },
  { name: 'Tito', type: 'muscle', color: '#1d1d1f', cap: 30 },
];
const RACE_PAY = [550, 200, 100, 0];
const ORD = ['1st', '2nd', '3rd', '4th'];
const gameHour = () => G.tod.day * 24 + G.tod.hour;
const fmtHour = t => { const h = Math.floor(t) % 24, m = Math.floor((t - Math.floor(t)) * 60 / 5) * 5; return `${(h % 12) || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const pathLen = (pts, from = 0) => { let s = 0; for (let k = from + 1; k < pts.length; k++) s += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z); return s; };
const bookRace = (k) => {
  const pl = G.player, px = pl.car ? pl.car.x : pl.x, pz = pl.car ? pl.car.z : pl.z, C = W.CELL;
  // an east-west street, a block or two from where you are, with a full block ahead of the grid
  let best = null;
  for (let t = 0; t < 120; t++) {
    const i = Math.floor(Math.random() * (W.N - 2)), j = 1 + Math.floor(Math.random() * (W.N - 2));
    const x = i * C + 24, z = j * C, d = Math.hypot(x - px, z - pz);
    if (d > 120 && d < 320) { best = { x, z, i, j }; break; }
    if (!best || Math.abs(d - 200) < Math.abs(Math.hypot(best.x - px, best.z - pz) - 200)) best = { x, z, i, j };
  }
  const s = best, at = gameHour() + 1;
  // grid: you up front on the left, the crew beside and behind you, all facing east
  const slots = [[0, -3.3], [0, 3.3], [-10, -3.3], [-10, 3.3]].map(([dx, dz]) => ({ x: s.x + dx, z: s.z + dz }));
  // course: straight down this street first, then checkpoints chained around town
  const cps = [{ x: (s.i + 1) * C + 42, z: s.z }];
  for (let n = 0; n < 5; n++) { const q = cps[cps.length - 1], p = roadPoint(140, 230, q.x, q.z); cps.push(p); }
  const legs = [0]; for (let n = 1; n < cps.length; n++) legs.push(pathLen(G.gps.plan(cps[n - 1].x, cps[n - 1].z, cps[n].x, cps[n].z)));
  const rest = cps.map((_, n) => legs.slice(n + 1).reduce((a, b) => a + b, 0)); // course length left after checkpoint n
  const name = W.zoneName(s.x, s.z + 12) || 'town';
  game.race = { k, at, s, slots, cps, rest, name, rivals: [], phase: 'wait', m: mkMarker(s.x, s.z, 0xff5d8f, 6), out: 0, doneT: 0 };
  big('Race booked', `Rosa: Start line in ${name}, ${fmtHour(at)}. Don't be late.`); G.audio.sfx('job');
};
const spawnRivals = (r) => {
  const C = r.cps;
  RIVALS.forEach((d, n) => {
    const sl = r.slots[n + 1], c = V.spawn(d.type, sl.x, sl.z, Math.PI / 2, { npc: true, color: d.color });
    c.keep = true; c.racer = d.name;
    // each driver follows the streets checkpoint to checkpoint, the same way the GPS would
    let path = [{ x: c.x, z: c.z }, { x: sl.x + 8, z: sl.z }], cpAt = [];
    for (let k = 0; k < C.length; k++) {
      const a = path[path.length - 1], seg = G.gps.plan(a.x, a.z, C[k].x, C[k].z);
      path = path.concat(seg.slice(1)); cpAt.push(path.length - 1);
    }
    // corner speeds: how hard each bend is
    const cv = path.map((p, k) => {
      if (k === 0 || k === path.length - 1) return 99;
      const a = Math.atan2(p.x - path[k - 1].x, p.z - path[k - 1].z), b = Math.atan2(path[k + 1].x - p.x, path[k + 1].z - p.z);
      const ang = Math.abs(G.angDiff(a, b));
      return ang < 0.25 ? 99 : Math.max(7, 31 - ang * 13);
    });
    const suf = path.map((_, k) => pathLen(path, k));
    c.ai = { racer: true, hold: true, path, cv, suf, cpAt, pi: 1, cap: d.cap, stuck: 0, rev: 0, lost: 0, fin: 0 };
    r.rivals.push(c);
  });
};
const rivalIn = c => V.list.includes(c) && !c.dead && c.ai && c.ai.racer && G.player.car !== c;
// distance still to go, along the course
const rivalLeft = c => { const ai = c.ai; if (ai.fin) return -1e6 + ai.fin; const p = ai.path[ai.pi]; return Math.hypot(p.x - c.x, p.z - c.z) + ai.suf[ai.pi]; };
const playerLeft = (j, px, pz) => { const r = game.race, cp = r.cps[j.stage]; return pathLen(G.gps.plan(px, pz, cp.x, cp.z)) + r.rest[j.stage]; };
const driveRacer = (c, dt) => {
  const ai = c.ai, r = game.race;
  if (ai.hold || !r || ai.fin) { V.drive(c, { f: 0, s: 0, hb: true }, dt); return; }
  const P = ai.path;
  // move along the line: close to the next point, or already past it
  while (ai.pi < P.length) {
    const p = P[ai.pi], d = Math.hypot(p.x - c.x, p.z - c.z), q = P[ai.pi + 1];
    const past = q && d < 22 && ((c.x - p.x) * (q.x - p.x) + (c.z - p.z) * (q.z - p.z)) > 0;
    if (d < 7 || past) ai.pi++; else break;
  }
  if (ai.pi >= P.length) { ai.fin = G.time; ai.place = ++r.finished; c.ai.hold = true; return; }
  let tx = P[ai.pi].x, tz = P[ai.pi].z;
  const fx = Math.sin(c.h), fz = Math.cos(c.h), vf = c.vx * fx + c.vz * fz;
  // brake for the bends coming up
  let dist = Math.hypot(tx - c.x, tz - c.z), target = ai.cap * ai.band;
  for (let k = ai.pi; k < Math.min(P.length, ai.pi + 4); k++) {
    if (k > ai.pi) dist += Math.hypot(P[k].x - P[k - 1].x, P[k].z - P[k - 1].z);
    target = Math.min(target, Math.sqrt(ai.cv[k] ** 2 + 2 * 13 * Math.max(0, dist - 6)));
  }
  // go around slow cars instead of through them
  let bl = null, bd = 24;
  for (const o of V.list) {
    if (o === c) continue;
    const rx = o.x - c.x, rz = o.z - c.z, al = rx * fx + rz * fz; if (al <= 0 || al > bd) continue;
    const la = rx * fz - rz * fx; if (Math.abs(la) < 2.6) { bd = al; bl = { la, o }; }
  }
  if (bl) {
    const side = bl.la > 0 ? -1 : 1; // the right-hand vector here is (fz, -fx)
    tx = bl.o.x + fz * side * 4.5 + fx * 4; tz = bl.o.z - fx * side * 4.5 + fz * 4;
    const ov = bl.o.vx * fx + bl.o.vz * fz;
    if (bd < 14) target = Math.min(target, Math.max(ov + 3, 10));
  }
  const want = Math.atan2(tx - c.x, tz - c.z), diff = G.angDiff(c.h, want);
  // stuck on a wall or a car: back out, and after a while just pop back on the course out of sight
  ai.stuck = (Math.abs(vf) < 1.5 && target > 5) ? ai.stuck + dt : 0;
  ai.lost = ai.stuck > 0 || Math.hypot(P[ai.pi].x - c.x, P[ai.pi].z - c.z) > 140 ? ai.lost + dt : 0;
  const pl = G.player, far = G.d2(c.x, c.z, pl.car ? pl.car.x : pl.x, pl.car ? pl.car.z : pl.z) > 55 * 55;
  if (ai.lost > 6 && far) {
    const a = P[ai.pi - 1], b = P[ai.pi];
    c.x = a.x; c.z = a.z; c.h = Math.atan2(b.x - a.x, b.z - a.z); c.vx = c.vz = 0; c.av = 0; ai.lost = 0; ai.stuck = 0;
    return;
  }
  if (ai.stuck > 1.1) ai.rev = 1;
  if (ai.rev > 0) { ai.rev -= dt; V.drive(c, { f: -1, s: -Math.sign(diff), hb: false }, dt); return; }
  if (Math.abs(diff) > 1.3 && vf > 9) target = Math.min(target, 9);
  const f = G.clamp((target - vf) * 0.6, -1, 1);
  V.drive(c, { f, s: G.clamp(diff * 2.6, -1, 1), hb: Math.abs(diff) > 1.1 && vf > 14 }, dt);
};
const endRace = () => {
  const r = game.race; if (!r) return;
  rmMarker(r.m);
  for (const c of r.rivals) if (V.list.includes(c)) { c.keep = false; c.racer = null; if (c.ai && c.ai.racer) c.ai = A.trafficFromCar(c); }
  game.race = null; phone.skip = r.k;
};
// before the start: get there, wait for the clock, then the countdown
const updateRace = (dt) => {
  const r = game.race; if (!r || r.phase !== 'wait') return;
  const pl = G.player, car = pl.car, px = car ? car.x : pl.x, pz = car ? car.z : pl.z, now = gameHour();
  const near = G.d2(px, pz, r.s.x, r.s.z) < 16 * 16, mins = Math.ceil((r.at - now) * 60);
  if (!r.rivals.length && G.d2(px, pz, r.s.x, r.s.z) < 170 * 170) spawnRivals(r);
  if (now >= r.at + 0.75) {
    endRace(); phone.wait = 30;
    big('No show', 'Rosa: We waited and you never came. Maybe next time.'); G.audio.sfx('fail'); return;
  }
  if (now < r.at) objective(near && car ? `Race starts at <b>${fmtHour(r.at)}</b> · hold on the line, ${mins} min to go` : `Rosa's street race at <b>${fmtHour(r.at)}</b> · get to the <b>pink start line</b> in ${r.name}${car ? '' : ' with a car'}`);
  else objective(near ? (car ? '' : 'You need a <b>car</b> to race') : `The race is starting! Get to the <b>pink start line</b> in ${r.name}`);
  if (now >= r.at && near && car && !car.dead) {
    if (!r.rivals.length) spawnRivals(r);
    // line up: snap the player's car into pole position
    const sl = r.slots[0]; car.x = sl.x; car.z = sl.z; car.h = Math.PI / 2; car.vx = car.vz = 0; car.av = 0;
    rmMarker(r.m); r.m = null; r.phase = 'count'; r.count = 5.5; r.finished = 0;
    for (const c of r.rivals) if (rivalIn(c)) { c.ai.hold = true; c.ai.band = 1; }
    const def = Object.assign({}, JOBS[r.k]);
    game.job = { def, k: r.k, stage: 0, t: 0, cps: r.cps, race: true, dest: mkMarker(r.cps[0].x, r.cps[0].z, 0xff5d4a, 4), name: 'Checkpoint' };
    big('Street Race', `${RIVALS.length + 1} cars · ${r.cps.length} checkpoints · first to the finish takes the pot`); G.audio.sfx('job');
  }
};
const updateRaceJob = (j, car, at, dt) => {
  const r = game.race; if (!r) return endJob(false, 'The race was called off.');
  const pl = G.player, px = car ? car.x : pl.x, pz = car ? car.z : pl.z;
  const live = r.rivals.filter(rivalIn);
  if (r.phase === 'count') {
    const n0 = Math.ceil(r.count); r.count -= dt; const n1 = Math.ceil(r.count);
    if (car) { car.vx = car.vz = 0; car.av = 0; }
    if (n1 !== n0 && n1 >= 1 && n1 <= 3) { big(String(n1)); if (G.audio.on) G.audio.tone(660, 0.18, 'square', 0.12); }
    objective('Get ready…'); $('timer').textContent = '';
    if (r.count <= 0) { r.phase = 'go'; big('GO!'); if (G.audio.on) G.audio.tone(1320, 0.35, 'square', 0.14); for (const c of live) c.ai.hold = false; }
    return;
  }
  // rubber band, gently: drivers well ahead ease off a bit, ones far behind push harder
  const me = playerLeft(j, px, pz);
  for (const c of live) if (!c.ai.fin) c.ai.band = G.clamp(1 + (rivalLeft(c) - me) / 700, 0.88, 1.16);
  const ahead = r.rivals.filter(c => c.ai && c.ai.racer && (c.ai.fin || (rivalIn(c) && rivalLeft(c) < me))).length;
  const last = j.stage === j.cps.length - 1;
  objective(`Position <b>${ahead + 1} / ${live.length + 1}</b> · ${last ? '<b>Finish line</b>' : `Checkpoint <b>${j.stage + 1} / ${j.cps.length}</b>`}`);
  $('timer').textContent = '';
  if (at(j.dest)) {
    j.stage++; rmMarker(j.dest); j.dest = null; G.audio.sfx('cash');
    if (j.stage >= j.cps.length) {
      const place = r.finished + 1, pay = RACE_PAY[Math.min(place, 4) - 1];
      if (place === 1) { j.def.pay = pay; return endJob(true, 'You won the street race'); }
      if (pay) addMoney(pay);
      return endJob(false, `${pay ? `+${G.fmt(pay)} · ` : ''}Rosa: Not bad. Rematch soon.`, `Finished ${ORD[Math.min(place, 4) - 1]}`);
    }
    j.dest = mkMarker(j.cps[j.stage].x, j.cps[j.stage].z, j.stage === j.cps.length - 1 ? 0xffffff : 0xff5d4a, 4);
  }
  // out of your car too long, or everyone else went home
  r.out = car && !car.dead ? 0 : r.out + dt;
  if (r.out > 8) return endJob(false, car ? 'Your car is wrecked.' : 'You left the race.', 'Race lost');
  if (r.finished >= RIVALS.length) { r.doneT += dt; if (r.doneT > 45) return endJob(false, 'The crew got bored and went home.', 'Race lost'); }
};

// ---------- HUD helpers ----------
const objective = html => { if (G.padText) html = G.padText(html); $('obj').style.display = 'block'; if ($('objtxt').innerHTML !== html) $('objtxt').innerHTML = html; $('timer').textContent = game.job && game.job.t ? Math.ceil(game.job.t) + 's' : ''; };
const toast = t => { $('toast').textContent = G.padText ? G.padText(t) : t; game.toastT = 2.5; };
const AREA_SUB = { 'Palmera Bay Airport': 'runway, control tower and a parked C-17', 'The Hood': 'brick walk-ups, pawn shops and ball courts', 'Downtown': 'glass towers and big money', 'Midtown': 'offices, traffic and Dex\'s Garage', 'The Docks': 'warehouses on the bay', 'Market District': 'shops, offices and busy sidewalks', 'Ocean Drive': 'condos by the sand', 'Palm Heights': 'quiet streets out of town', 'Palmera Lake': 'docks and still water', 'Sunset Beach': 'sand, surf and tacos', 'Bayside Promenade': 'palms along the bay', 'Harbor Line': 'the edge of the bay' };
const big = (t, sub = '') => { const b = $('big'), pt = G.padText || (x => x); b.textContent = pt(t); if (sub) { const s = document.createElement('small'); s.textContent = pt(sub); b.appendChild(s); } b.style.opacity = 1; game.msgT = 3; };
const addMoney = v => { game.money = Math.max(0, game.money + v); };
const bagGeo = new THREE.BoxGeometry(0.8, 0.8, 0.8), bagMat = new THREE.MeshLambertMaterial({ color: 0xd9b26a, emissive: 0x3a2a08 });
game.dropCash = (x, z, v, loot) => { const m = new THREE.Mesh(bagGeo, bagMat); bagGeo.computeBoundingBox(); m.position.set(x, 0.2 - bagGeo.boundingBox.min.y, z); m.rotation.y = Math.random() * 6.28; m.castShadow = true; scene.add(m); pickups.push({ kind: 'cash', m, x, z, v, temp: true, loot }); };
game.newDay = () => {
  let inc = 0; for (const pl of W.places) if (pl.income && game.owned[pl.name]) inc += pl.income;
  if (inc) { addMoney(inc); toast(`Business income +${G.fmt(inc)}`); G.audio.sfx('cash'); save(); }
};
const badge = '<svg viewBox="0 0 24 26"><path d="M12 1 22 5v7c0 7-5 11-10 13C7 23 2 19 2 12V5z" fill="#2a6bff" stroke="#fff" stroke-width="2"/><path d="m12 7 1.6 3.4 3.7.4-2.8 2.5.8 3.6-3.3-1.9-3.3 1.9.8-3.6-2.8-2.5 3.7-.4z" fill="#fff"/></svg>';
$('heat').innerHTML = badge.repeat(5);
const heatEls = [...$('heat').children];
// Graphics button (title and pause menus): Auto → High → Safe, then reload with the new setting
const gfxLabel = () => 'Graphics: ' + { auto: 'Auto', high: 'High', safe: 'Safe' }[G.gfx.pick] + (G.gfx.pick === 'auto' ? (safe ? ' (Safe)' : ' (High)') : '');
for (const id of ['gfxbtn', 'gfxbtn2']) { const b = $(id); if (!b) continue; b.textContent = gfxLabel(); b.onclick = () => { const nx = GFX[(GFX.indexOf(G.gfx.pick) + 1) % GFX.length]; gfxSet(nx); if (game.started) save(); try { sessionStorage.removeItem('gta-safe-tried'); } catch (e) {} location.replace(location.pathname + location.search); }; }
Object.assign(game, { startJob: k => startJob(k), jobs: JOBS, mkMarker: (x, z, c, r) => mkMarker(x, z, c, r), rmMarker: m => rmMarker(m), objective: h => objective(h), endJob: (a, b, c) => endJob(a, b, c), phoneOn: () => phoneOn(), hidePhone: w => hidePhone(w), crateMesh: () => crateMesh(), exitCar: (c, f) => exitCar(c, f), snapCam: () => { cam.snap = true; }, toast: t => toast(t), big: (a, b) => big(a, b), addMoney: v => addMoney(v), setHeat: h => setHeat(h), save: () => save(), resume: () => { last = performance.now(); } });
const setHeat = h => {
  h = G.clamp(h, 0, 5);
  if (h > game.heat) G.audio.sfx('heat');
  if (h > 0 && game.heat === 0) game.dispatchT = h >= 3 ? 1.5 : 3 + Math.random() * 2; // time for the call to go out before a unit shows up
  if (h === 0 && game.heat > 0) { game.rap = {}; game.copPts = 0; game.cuff = 0; game.pleaded = false; }   // lost them: the slate's clean
  if (h > 0) game.rap.maxHeat = Math.max(game.rap.maxHeat || 0, h);
  if (h === 1 && game.heat === 0 && minorRap() && !G.flight.on) game.stop = { near: 0, hold: 0, warn: false }; else if (h !== 1) game.stop = null;   // small stuff: they pull you over for a word
  game.heat = h; game.unseen = 0;
  heatEls.forEach((e, i) => e.classList.toggle('on', i < h));
};
// your rap sheet for this chase: what the judge reads out if you're busted (wiped when you lose the cops)
// minor misdemeanours only (speeding, a scuffle, a car that might be hot): a patrol pulls you over instead of a chase
const MINOR = { ped: 1, steal: 1, speed: 1, bump: 1, dui: 1, maxHeat: 1 };
const minorRap = () => Object.keys(game.rap).every(k => MINOR[k]);
game.rap = {};
game.charge = (kind) => { if (game.over > 0) return; game.rap[kind] = (game.rap[kind] || 0) + 1; };
// fighting the police: the first hit makes it a real chase (2 stars). After that the stars climb slowly: a few more
// offences for each star (3 for the 3rd, 5 for the 4th, 8 for the 5th) and never more than one star every 25 seconds
const COP_PTS = { 2: 3, 3: 5, 4: 8 };
const climb = (n) => {
  game.copPts = (game.copPts || 0) + n; const need = COP_PTS[game.heat];
  if (need && game.copPts >= need && !(game.upT > G.time)) { game.copPts = 0; game.upT = G.time + 25; setHeat(game.heat + 1); }
};
game.crime = (kind) => {
  game.charge(kind);
  if (kind === 'ped') { game.crimePts = (game.crimePts || 0) + 1; if ((game.heat < 1 && game.crimePts >= 2) || (game.heat >= 1 && game.crimePts % 4 === 0)) setHeat(game.heat + 1); }
  else if (kind === 'cop') { if (game.heat < 2) { setHeat(2); game.copPts = 0; game.upT = G.time + 25; } else climb(1); }
  else if (kind === 'steal') setHeat(Math.max(game.heat, 1));   // reported: a patrol comes to pull you over
  else if (kind === 'armored') { setHeat(Math.max(game.heat, 1)); toast('The guards radioed it in'); }   // ramming or shooting an armored truck (js/crime.js)
  else if (kind === 'copcar') setHeat(Math.max(game.heat, 3));
  else if (kind === 'boom') { if (game.heat < 2) setHeat(game.heat + 1); else climb(2); }
  else if (kind === 'bump') { if (!game.heat) toast('You crashed into a police car!'); setHeat(Math.max(game.heat, 1)); }
  else if (kind === 'speed') { setHeat(Math.max(game.heat, 1)); toast('A patrol car clocked you speeding'); }
  else if (kind === 'dui') { setHeat(Math.max(game.heat, 1)); toast('A patrol car saw you weaving all over the road'); }
  else if (kind === 'shots') { if (game.heat < 1) setHeat(1); }
};
// ---------- witnesses ----------
// while you're not wanted, running someone down, gunfire and explosions only bring the police if somebody sees it.
// A patrol car in sight reports it at once. A passer-by who saw it stops, pulls out a phone and calls it in a few
// seconds later (a red phone over their head); if they're knocked down first the call never goes through.
// Nobody around, nobody calls.
const WITNESSED = { ped: 1, boom: 1, shots: 1 }, CALL_T = 4.5;
const crimeNow = game.crime;
game.reports = [];
const callTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#e63946'; x.beginPath(); x.arc(32, 32, 28, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 4; x.stroke();
  x.fillStyle = '#fff'; x.fillRect(24, 14, 16, 34); x.fillStyle = '#e63946'; x.fillRect(27, 18, 10, 22); x.fillStyle = '#fff'; x.fillRect(30, 43, 4, 3);
  return new THREE.CanvasTexture(c);
})();
const witness = (x, z, victim) => {
  for (const c of V.list) if (isPolice(c) && !c.dead && G.d2(c.x, c.z, x, z) < 85 * 85 && W.clearLine(c.x, c.z, x, z)) return { cop: c };
  let best = null, bd = 48 * 48;
  for (const q of A.peds) {
    if (q.cop || q === victim || q.down > 0 || q.held || q.calling > 0) continue;
    const d = G.d2(q.x, q.z, x, z); if (d < bd && W.clearLine(q.x, q.z, x, z)) { bd = d; best = q; }
  }
  return best ? { ped: best } : null;
};
game.crime = (kind, victim) => {
  if (game.heat > 0 || !WITNESSED[kind] || game.over > 0) return crimeNow(kind, victim);
  const p = G.player, x = p.car ? p.car.x : p.x, z = p.car ? p.car.z : p.z;
  const open = game.reports.find(r => G.d2(r.ped.x, r.ped.z, x, z) < 70 * 70);
  if (open) { open.kinds.push(kind); return; }   // they're already on the phone: it all goes in the same call
  const w = witness(x, z, victim);
  if (!w) { if (!(game.noWitT > G.time)) { game.noWitT = G.time + 20; toast('Nobody saw that'); } return; }
  if (w.cop) return crimeNow(kind, victim);
  const q = w.ped, icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: callTex, depthTest: false })); icon.scale.set(0.8, 0.8, 1); icon.renderOrder = 5; scene.add(icon);
  q.calling = CALL_T; q.flee = 0;
  game.reports.push({ ped: q, t: CALL_T, kinds: [kind], icon });
  toast('A witness is calling the police!'); G.audio.sfx('heat');
};
const dropReport = r => { scene.remove(r.icon); r.icon.material.dispose(); r.ped.calling = 0; game.reports.splice(game.reports.indexOf(r), 1); };
const updateReports = (dt) => {
  for (const r of game.reports.slice()) {
    const q = r.ped;
    if (!A.peds.includes(q) || q.down > 0 || game.over > 0) { dropReport(r); if (game.over <= 0) toast('The call never went through'); continue; }
    r.t -= dt; q.calling = Math.max(0.1, r.t); r.icon.position.set(q.x, 2.45 + Math.sin(G.time * 6) * 0.06, q.z);
    if (r.t <= 0) { dropReport(r); for (const k of r.kinds) crimeNow(k); if (!game.heat) setHeat(1); toast('A witness called the police'); }
  }
};
// cause (and o) say what hurt you, so the body can pick an injury: 'car', 'bail', 'blast', 'bite', 'crash'
game.hurt = (dmg, cause, o) => {
  if (dmg < 999) dmg *= 0.75;   // you're a bit tougher than you used to be
  const p = G.player; p.health = Math.max(0, p.health - dmg);
  if (p.health <= 0 && game.over <= 0) gameOver('Wasted', 'Hospital bill: ' + G.fmt(G.body.hospitalBill()) + (game.money < G.body.hospitalBill() ? ' (the rest on credit, plus 50%)' : ''), 'hospital');
  else if (cause) G.body.hurt(dmg, cause, o || {});
};

// flying bits, sparks and a puff of dust where two things smash together
const crashFx = (x, z, c, imp) => {
  const n = Math.min(12, Math.round((imp - 5) * 0.7));
  if (n > 0) V.fx.debris(x, 0.9, z, c.color || '#888888', n, Math.min(9, imp * 0.35));
  for (let i = 0; i < Math.min(6, n); i++) V.fx.puff(x + (Math.random() - 0.5), 0.6 + Math.random() * 0.6, z + (Math.random() - 0.5), 0xffd27a, 1, 0.35, 2.5);
  V.fx.puff(x, 0.6, z, 0xbdb6aa, 0, 1.6, 1);
};

// ---------- player / cars ----------
const spawnAt = W.specials.garage;
G.player = A.makePlayer(spawnAt.x, spawnAt.z + 8); G.player.h = 0;
// a stolen car's alarm: a few honks
const carAlarm = (c) => { let n = 0; const t = setInterval(() => { if (++n > 6 || c.dead) return clearInterval(t); if (!game.paused) G.audio.sfx('horn'); }, 380); };
const enterCar = () => {
  const p = G.player; let best = null, bd = 30;
  for (const c of V.list) { const d = G.d2(c.x, c.z, p.x, p.z) - (c.d.boat ? 14 : 0); if (d < bd && !c.dead) { bd = d; best = c; } }   // a boat is long: climb in anywhere along it
  if (!best) return;
  const c = best;
  if (c.npc) { // pull the driver out
    const s = A.spawnPed(c.x + Math.cos(c.h) * 2, c.z - Math.sin(c.h) * 2); s.flee = 6; s.fx = p.x; s.fz = p.z;
    if (c.type === 'police') game.crime('copcar'); else game.crime('steal');   // the driver calls it in
    A.scare(c.x, c.z, 20);
  } else if (!c.mine && !c.keep && !c.story && !c.free && !c.stolen) {
    // someone else's parked car: police cars are always missed; others set off their alarm more often than not
    if (c.type === 'police') game.crime('copcar');
    else if (Math.random() < 0.6) { carAlarm(c); toast('Car alarm! Someone\'s calling the cops'); game.crime('steal'); }
  }
  c.stolen = !c.mine;
  c.npc = false; c.ai = null; c.driver = 'player'; c.parked = false; c.siren = false;
  p.car = c; p.jy = 0; p.jv = 0; p.m.root.visible = !!c.d.bike; if (c.d.bike) p.m.root.rotation.x = 0; G.audio.sfx(c.d.bike ? 'thud' : 'door');
  showRadio();
  if (game.job && game.job.def.kind === 'collect' && (game.job.def.want ? c.type === game.job.def.want : !c.mine)) toast(game.job.def.want ? 'That\'s the one. Take it to Dex\'s Garage.' : 'That\'ll do. Take it to Dex\'s Garage.');
};
const exitCar = (c, silent) => {
  const p = G.player;
  p.x = c.x + Math.cos(c.h) * 2.2; p.z = c.z - Math.sin(c.h) * 2.2; p.h = c.h; p.vx = p.vz = 0;
  W.collide(p, 0.4, !!c.d.boat);   // off a boat you step into the water
  p.car = null; c.driver = null; c.parked = true; p.m.root.visible = true; p.m.root.rotation.set(0, p.h, 0);
  if (!silent) G.audio.sfx('door');
};
const showRadio = () => { const st = G.radio.stations[G.radio.idx]; $('radio').textContent = st.off ? 'Radio off' : `${st.name} · ${st.sub}`; $('radio').style.opacity = 1; game.radioT = 3; };

// traffic & parked cars
const parkSpots = [];
for (let k = 0; k < W.N; k++) for (let s = 0; s < W.N - 1; s++) for (const side of [-1, 1]) {
  if (Math.random() < 0.45) continue;
  const t = s * W.CELL + 18 + Math.random() * (W.CELL - 36), c = k * W.CELL + side * W.PARK;
  parkSpots.push({ x: t, z: c, h: side > 0 ? Math.PI / 2 : -Math.PI / 2 }, { x: c, z: t + 3, h: side > 0 ? Math.PI : 0 });
}
for (const p of W.parking) parkSpots.push(p);
parkSpots.forEach(s => { s.car = null; });
const manageCars = () => {
  const p = G.player, px = p.car ? p.car.x : p.x, pz = p.car ? p.car.z : p.z;
  for (const s of parkSpots) {
    const d = G.d2(s.x, s.z, px, pz);
    if (!s.car && d < 110 * 110 && d > 40 * 40 && !s.used) { s.car = V.spawn(G.pick(V.trafficMix), s.x, s.z, s.h); s.car.parked = true; s.car.spot = s; }
    else if (s.car && d > 150 * 150) { if (s.car.driver !== 'player' && V.list.includes(s.car)) V.remove(s.car); s.car = null; }
  }
  for (const c of V.list.slice()) {
    if (c === p.car) continue;
    const d = G.d2(c.x, c.z, px, pz);
    if (c.spot && c.spot.car !== c) c.spot = null;
    if (d > 190 * 190 && !c.spot && !c.mine && !c.keep) V.remove(c);
  }
  let traffic = V.list.filter(c => c.ai && !c.ai.cop).length, tries = 8;
  while (traffic < 24 && tries-- > 0) {
    const i = Math.floor(Math.random() * W.N), j = Math.floor(Math.random() * W.N), dir = G.pick([[1, 0], [0, 1], [-1, 0], [0, -1]]);
    if (i + dir[0] < 0 || j + dir[1] < 0 || i + dir[0] >= W.N || j + dir[1] >= W.N) continue;
    const x = i * W.CELL + dir[0] * 20 - dir[1] * W.LANE, z = j * W.CELL + dir[1] * 20 + dir[0] * W.LANE, d = Math.hypot(x - px, z - pz);
    if (d < 70 || d > 170 || V.list.some(c => G.d2(c.x, c.z, x, z) < 100)) continue;
    const c = V.spawn(G.pick(V.trafficMix), x, z, Math.atan2(dir[0], dir[1]), { npc: true });
    c.ai = A.newTrafficAI(i, j, dir); c.ai.cruise = 10 + Math.random() * 4; c.vx = dir[0] * 8; c.vz = dir[1] * 8; traffic++;
  }
  // two police cruisers always on patrol in traffic, lights off, until you give them a reason
  if (!game.heat && V.list.filter(isPolice).length < 2 && Math.random() < 0.4) {
    const i = 1 + Math.floor(Math.random() * (W.N - 2)), j = 1 + Math.floor(Math.random() * (W.N - 2)), dir = G.pick([[1, 0], [0, 1], [-1, 0], [0, -1]]);
    const x = i * W.CELL + dir[0] * 20 - dir[1] * W.LANE, z = j * W.CELL + dir[1] * 20 + dir[0] * W.LANE, d = Math.hypot(x - px, z - pz);
    if (d > 70 && d < 170 && !V.list.some(c => G.d2(c.x, c.z, x, z) < 100)) {
      const c = V.spawn('police', x, z, Math.atan2(dir[0], dir[1]), { npc: true });
      c.ai = A.newTrafficAI(i, j, dir); c.ai.cruise = 11; c.vx = dir[0] * 8; c.vz = dir[1] * 8;
    }
  }
};
// a police car the AI drives, on patrol in traffic or in a chase
const isPolice = c => c.type === 'police' && !!c.ai && c.driver !== 'player' && !c.story && !c.ai.custom;   // custom: a street-event cruiser (js/life.js)
const managePolice = (dt) => {
  const p = G.player, px = p.car ? p.car.x : p.x, pz = p.car ? p.car.z : p.z;
  // one police car per star (5 stars: five cars and the helicopter). Patrol cars nearby join first, up to that many
  // a hot job on foot: the stars stay, but fewer cars hunt you, they spot you from less far (you can cut through yards and alleys),
  // and they give up sooner (js jobs Hot Bag and The Long Run)
  const footJob = !!(game.job && game.job.def.foot && game.job.def.heat && !p.car);
  const want = footJob ? Math.max(1, (game.heat || 0) - 1) : game.heat || 0;
  let cops = V.list.filter(c => c.ai && c.ai.cop);
  const live = () => cops.filter(c => !c.dead).length;   // a wrecked cruiser gets replaced
  if (game.heat) for (const c of V.list) {
    if (live() >= want) break;
    if (isPolice(c) && !c.ai.cop && !c.dead && G.d2(c.x, c.z, px, pz) < 250 * 250) { c.ai = { cop: true }; c.siren = true; cops.push(c); }
  }
  // lost a star: the furthest unit gives up and goes back on patrol
  if (game.heat && live() > want) {
    const far = cops.filter(c => !c.dead).sort((a, b) => G.d2(b.x, b.z, px, pz) - G.d2(a.x, a.z, px, pz))[0];
    if (far) { far.siren = false; far.ai = A.trafficFromCar(far); cops = cops.filter(c => c !== far); }
  }
  if (game.dispatchT > 0) game.dispatchT -= dt;
  else if (live() < want && Math.random() < dt * (0.9 + game.heat * 0.3)) {
    const s = footJob ? roadPoint(120, 170, px, pz) : roadPoint(75, 125, px, pz);   // close enough to be on you fast, out of sight when they appear
    const c = V.spawn('police', s.x, s.z, Math.atan2(px - s.x, pz - s.z), { npc: true }); c.ai = { cop: true }; c.siren = true;
  }
  // hiding: inside a building they only spot you up close; keeping still out of sight wears them down faster
  const hidden = !p.car && ([G.palace, G.boutique, G.showroom, G.bar, G.bank].some(r => r.inside(px, pz)) || (G.combat && G.combat.ducked()));   // indoors, or ducked in cover
  let seen = false, seenCuff = false, nearest = 1e9;
  for (const c of cops) {
    const d = Math.hypot(c.x - px, c.z - pz); nearest = Math.min(nearest, d);
    if (!game.heat) { c.siren = false; c.ai = A.trafficFromCar(c); continue; }
    if (hidden ? d < 9 : footJob ? (d < 14 || (d < 50 && W.clearLine(c.x, c.z, px, pz))) : (d < 22 || (d < 85 && W.clearLine(c.x, c.z, px, pz)))) seen = true;   // close by they hear you round the corner
    if (!p.car && d < 12 && V.speed(c) < 4 && !c.dropped) { c.dropped = true; const cop = A.spawnPed(c.x + 2, c.z, { cop: true }); cop.car = c; }
    if (d > 200) V.remove(c);   // a fresh unit takes over nearer you
  }
  for (const cp of A.peds.filter(q => q.cop)) {
    if ((!game.heat && !cp.out) || G.d2(cp.x, cp.z, px, pz) > 80 * 80) { A.removePed(cp); continue; }   // a downed cop stays where they fell till you're well away
    if (cp.down <= 0 && !p.car && G.d2(cp.x, cp.z, px, pz) < 1.6) { game.cuff = (game.cuff || 0) + dt; seen = seenCuff = true; }
  }
  if (game.heat) {
    const still = (p.car ? V.speed(p.car) : Math.hypot(p.vx || 0, p.vz || 0)) < 1;
    // out of sight they search a circle round where they last saw you (bigger with more stars): slip out of it and they lose you fast
    game.searchR = 60 + game.heat * 20;
    const ls = game.lastSeen, outside = ls && Math.hypot(px - ls.x, pz - ls.z) > game.searchR;
    if (seen || game.dispatchT > 0) { game.unseen = 0; game.lastSeen = { x: px, z: pz }; } else game.unseen += dt * (hidden ? 2.5 : still ? 1.6 : 1) * (outside ? 1.7 : 0.8) * (footJob ? 1.5 : 1);
    $('heat').classList.toggle('blink', game.unseen > 1);
    const loseAt = footJob ? 6 + game.heat * 2 : 8 + game.heat * 3, lb = $('lose');
    lb.style.display = game.unseen > 1 ? 'block' : 'none';
    if (game.unseen > 1) { lb.firstChild.textContent = outside ? 'Out of the search area · stay hidden' : hidden ? 'Hiding · they can\'t see you' : still ? 'Lying low · out of sight' : 'Out of sight · leave the search area'; lb.lastChild.firstChild.style.width = Math.min(100, game.unseen / loseAt * 100) + '%'; }
    if (game.unseen > loseAt) { setHeat(0); toast('You lost them'); if (G.audio.on) G.audio.tone(660, 0.3, 'triangle', 0.1); }
    // arrest checks (not in a plane)
    const car = p.car;
    if (G.flight.on) game.cuff = 0;
    else if (car && V.speed(car) < 1.5 && cops.some(c => G.d2(c.x, c.z, car.x, car.z) < 36)) game.cuff = (game.cuff || 0) + dt;
    else if (!car && cops.some(c => G.d2(c.x, c.z, px, pz) < 9 && V.speed(c) < 2)) game.cuff = (game.cuff || 0) + dt * 0.6;
    else if (!seenCuff) game.cuff = Math.max(0, (game.cuff || 0) - dt * 1.5);
    if (game.stop && game.over <= 0) {
      // a traffic stop: lights behind you. Stop and talk, or run and make it a chase
      const st = game.stop, sp = car ? V.speed(car) : Math.hypot(p.vx || 0, p.vz || 0);
      const near = cops.some(c => G.d2(c.x, c.z, px, pz) < 50 * 50), close = cops.some(c => G.d2(c.x, c.z, px, pz) < (car ? 13 : 11) ** 2) || A.peds.some(q => q.cop && q.down <= 0 && G.d2(q.x, q.z, px, pz) < 9);
      game.cuff = 0;
      if (near) { st.near += dt; if (!st.warn) { st.warn = true; toast(car ? 'Lights behind you: pull over and stop, or run for it' : 'An officer wants a word: stand still, or run for it'); } }
      st.hold = close && sp < 1.5 ? st.hold + dt : 0;
      if (st.hold > 1) pullOver();
      else if (st.near > 18 && sp > 6) { game.stop = null; game.charge('evade'); setHeat(2); big('Failure to stop', 'Now they\'re serious'); }
      else if (near && game.unseen <= 1) { lb.style.display = 'block'; lb.firstChild.textContent = car ? 'Pull over · stop the car' : 'Police stop · stand still'; lb.lastChild.firstChild.style.width = Math.max(0, 100 - st.near / 18 * 100) + '%'; }
    }
    if (game.cuff > 4 && game.over <= 0 && !game.modal) { if (!game.pleaded) { game.pleaded = true; arrestTalk(); } else gameOver('BUSTED', 'Off to the courthouse to face the judge', 'court'); }
  } else { $('heat').classList.remove('blink'); $('lose').style.display = 'none'; }
  G.audio.siren(game.heat ? G.clamp(1 - nearest / 120, 0, 1) : 0, G.time);
};
const gameOver = (title, sub, where) => {
  game.over = 4; big(title, sub); G.audio.sfx('fail'); G.crime.lose(); G.palace.cancel();
  game.overWhere = where; game.slow = 0.3;
  $('wasted').className = title === 'Wasted' ? 'on' : 'on blue';
  if (where === 'court') { $('big').classList.add('busted'); game.verdict = sentence(); }
};
// ---------- the courthouse: busted, you stand before Judge Harriet Vance, who sentences you on what you did ----------
const CHARGES = {
  ped: ['Assault', 1], cop: ['Assaulting a police officer', 3], steal: ['Grand theft auto', 2], copcar: ['Theft of a police vehicle', 4],
  boom: ['Arson and criminal damage', 3], store: ['Armed robbery of a store', 3], bank: ['Bank robbery', 8], truck: ['Robbing an armored truck', 6], armored: ['Attacking an armored truck', 2],
  plane: ['Theft of a military aircraft', 10], heli: ['Destroying a police helicopter', 8],
  shots: ['Discharging a firearm in public', 1], speed: ['Reckless driving', 1], dui: ['Driving under the influence', 2], bump: ['Careless driving: hitting a police vehicle', 1], evade: ['Failure to stop for police', 2], bribe: ['Attempted bribery of a police officer', 2], threat: ['Threatening a police officer', 3], abuse: ['Verbal abuse of a police officer', 1],
};
const sentence = () => {
  const r = game.rap || {}, lines = [];
  let pts = 0;
  for (const [k, [name, w]] of Object.entries(CHARGES)) if (r[k]) { lines.push(name + (r[k] > 1 ? ' (' + r[k] + ' counts)' : '')); pts += w * Math.min(r[k], 5); }
  const stars = r.maxHeat || game.heat || 1;
  lines.push(stars >= 3 ? 'Evading arrest in a high-speed chase' : 'Resisting arrest'); pts += stars * 2;
  const priors = game.priors || 0; pts = Math.round(pts * (1 + Math.min(priors, 6) * 0.15));
  // what it costs: a fine, and hours or days inside
  const fine = Math.min(50000, 300 + pts * 220), hours = Math.min(24 * 7, Math.max(6, pts * 3));
  const say = pts < 8 ? 'A minor matter, but this court does not take kindly to running from the police.' : pts < 20 ? 'These are serious offences. You will learn that crime does not pay in Palmera Bay.' : pts < 40 ? 'You have shown a reckless disregard for the lives and property of this city.' : 'In thirty years on the bench I have rarely seen such a trail of destruction.';
  return { lines, pts, fine, hours, say, priors };
};
const fmtStay = h => h >= 48 ? Math.round(h / 24) + ' days' : h >= 24 ? '1 day' + (h % 24 ? ' and ' + (h % 24) + ' hours' : '') : h + ' hours';
const courtroom = (v) => {
  if (!v) return;
  game.paused = true; game.modal = true; try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {}
  // short of cash? You pay what you have and owe the court the rest plus 50%, due the end of the day after you're released
  const paid = Math.min(Math.max(0, game.money), v.fine), owe = Math.round((v.fine - paid) * G.body.RATE);
  const out = G.tod.day + Math.floor(v.hours / 24) + (G.tod.hour + v.hours % 24 >= 24 ? 1 : 0);
  $('courtCharges').innerHTML = ''; for (const l of v.lines) { const li = document.createElement('li'); li.textContent = l; $('courtCharges').appendChild(li); }
  $('courtSay').textContent = '“' + v.say + (v.priors ? ` And this is not your first time before me: ${v.priors} prior conviction${v.priors > 1 ? 's' : ''}.` : '') + '”';
  $('courtFine').textContent = G.fmt(v.fine) + (owe ? ` · you had ${G.fmt(paid)}: owe ${G.fmt(owe)} (the rest plus 50%) by the end of Day ${out + 1}` : '');
  $('courtTime').textContent = fmtStay(v.hours) + ' in Palmera County Jail';
  $('court').classList.add('on'); G.audio.sfx('thud'); setTimeout(() => G.audio.sfx('thud'), 260);
  const done = () => {
    if (!$('court').classList.contains('on')) return;
    $('court').classList.remove('on'); removeEventListener('keydown', key);
    game.priors = (game.priors || 0) + 1; G.body.fine(v.fine, out + 1);   // pay what you have; the rest plus 50% is due the day after you walk out
    // time served: the days go by (and with them, your businesses pay out); the jail feeds you
    let h = v.hours; while (h >= 24) { G.tod.day++; game.newDay(); h -= 24; } if (G.tod.hour + h >= 24) { G.tod.day++; game.newDay(); } G.tod.hour = (G.tod.hour + h) % 24; G.tod.apply(true);
    if (G.body.feed) G.body.feed({ hunger: 70, thirst: 70 });
    game.paused = false; game.modal = false; game.resume && game.resume(); cam.snap = true;
    big('Released', 'Time served: ' + fmtStay(v.hours) + (owe ? ` · owe the court ${G.fmt(G.body.court.debt)}, pay at the Courthouse` : '')); save();
  };
  const key = e => { if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); done(); } };
  addEventListener('keydown', key); $('courtGo').onclick = done;
};
// ---------- the traffic stop: an officer walks up for a word. Be polite, talk your way out, slip them cash or run ----------
const OFFICERS = ['Ruiz', 'Daniels', 'Okafor', 'Brennan', 'Castillo', 'Park', 'Whitaker'];
const pullOver = () => {
  const p = G.player, car = p.car, r = game.rap, why = r.dui && car ? 'dui' : r.steal && car ? 'steal' : r.bump ? 'bump' : r.ped ? 'ped' : r.speed ? 'speed' : 'ped';
  game.stop = null; game.cuff = 0; game.paused = true; game.modal = true;
  try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {}
  if (car) { car.vx = car.vz = 0; car.vf = 0; }
  const el = $('stop'), who = 'Officer ' + G.pick(OFFICERS), priors = Math.min(game.priors || 0, 5);
  // some officers are just plain furious (more of them if you've got a record, or you just rammed their car):
  // they shout, they're harder to talk round, and they're less likely to take a bribe
  const mad = Math.random() < 0.3 + priors * 0.06 + (why === 'bump' ? 0.25 : 0);
  const ask = mad ? {
    speed: G.pick(['WHY THE HELL WERE YOU GOING THAT FAST?! You almost took out a whole crosswalk!', 'Are you out of your mind?! I clocked you at double the limit! License. NOW.', 'You think this is a racetrack?! Hands on the wheel where I can see them!']),
    ped: G.pick(['You think you can just shove people around in MY city?! Hands where I can see them!', 'I just watched you knock somebody flat! What the hell is wrong with you?!']),
    steal: G.pick(['Don\'t even THINK about lying to me. This car is stolen and we both know it!', 'Stolen plates?! In broad daylight?! You\'ve got some nerve!']),
    bump: G.pick(['You SMASHED my cruiser! Do you have any idea what you just did?!', 'Are you BLIND?! You just rammed a police car! Hands on the wheel, now!']),
    dui: G.pick(['I can SMELL it from here! You were all over the road! You could have killed somebody!', 'Are you DRUNK?! You nearly put that car through a storefront! Out. Of. The. Car.']),
  }[why] : {
    speed: G.pick(['License and registration. Know how fast you were going back there?', 'You were flying through my street. Where\'s the fire?']),
    ped: car ? 'Somebody matching your description got rough with a pedestrian a few blocks back. That you?' : G.pick(['Hold it. Got a call about someone shoving people around. You fit the description.', 'Hands where I can see them. Witnesses say you started a fight back there.']),
    steal: 'Plates on this car came back flagged. Want to tell me how you came by it?',
    bump: G.pick(['You just put a dent in a police cruiser. License and registration.', 'You hit my car. Were you even looking at the road?']),
    dui: G.pick(['You were weaving across two lanes back there. Have you been drinking tonight?', 'I can smell it on your breath. How many have you had?']),
  }[why];
  const excuse = { speed: G.pick(['My wife\'s having a baby!', 'I\'m late for my shift at the hospital.']), ped: 'He swung first, I swear.', steal: 'It\'s my cousin\'s. He lent it to me.', bump: 'The brakes gave out, I swear!', dui: G.pick(['I only had one, officer!', 'It\'s just mouthwash, I swear!']) }[why];
  const fine = { speed: 150, ped: 300, steal: 400, bump: 250, dui: 500 }[why], bribe = 250;
  const letP = { speed: 0.5, ped: 0.4, steal: 0.25, bump: 0.35, dui: 0.15 }[why] - priors * 0.05 - (mad ? 0.2 : 0);   // a record (or a temper) makes them less forgiving
  // outcomes: 'go' let off with a warning, 'ticket' a fine, 'tow' car impounded plus a fine, 'cuff' arrested (BUSTED)
  const ticket = why === 'steal' || why === 'dui' ? 'tow' : 'ticket';   // a stolen car or a drunk driver: the car gets towed
  const choose = (k, forced, pre) => {
    G.talk.hide(el);
    const x = Math.random(); let out, line;
    if (forced) { out = forced; if (k === 'bribe' && out === 'cuff') game.charge('bribe'); if (k === 'threat') game.charge('threat'); }
    else if (k === 'sorry') { out = x < letP + 0.1 ? 'go' : ticket; }
    else if (k === 'excuse') { out = x < letP + 0.15 ? 'go' : x < 0.8 ? ticket : why === 'steal' || why === 'dui' ? 'cuff' : 'ticket2'; }
    else if (k === 'bribe') { out = x < (mad ? 0.3 : 0.55) ? 'paid' : 'cuff'; if (out === 'cuff') game.charge('bribe'); }
    else { close(); game.charge('evade'); setHeat(2); big('Failure to stop', car ? 'Floor it!' : 'Run!'); return; }
    line = k === 'threat' ? 'That\'s a threat to an officer. Hands behind your back. You\'re under arrest!' : mad ? {
      go: G.pick(['...Fine. Get out of my sight before I change my mind.', 'Ugh. GO. And if I see you again today, you\'re done.']),
      ticket: why === 'speed' ? 'You\'re getting a ticket, and you\'re LUCKY that\'s all you\'re getting! Slow. Down.' : why === 'bump' ? 'You\'re paying for that dent, pal! Here\'s your ticket. Now get that piece of junk off my road!' : 'Here\'s your fine. Now get out of here before I find a reason to haul you in!',
      ticket2: 'Do I LOOK stupid to you?! Maximum fine. Keep talking and I\'ll double it again!',
      tow: why === 'dui' ? 'You\'re not driving ANYWHERE tonight! This car\'s getting towed. Walk it off!' : 'Stolen car, stolen time! This thing\'s getting towed and YOU\'RE walking. Out!',
      paid: '...Hmph. I didn\'t see anything. Now get lost before I change my mind.',
      cuff: k === 'bribe' ? 'You\'re trying to BRIBE me?! That\'s it, hands behind your back! You\'re under arrest!' : 'That\'s IT! Out of the vehicle, NOW! You\'re under arrest!',
    }[out] : {
      go: G.pick(car ? ['Alright. I\'ll let you off with a warning this time. Drive safe.', 'Today\'s your lucky day. Go on, get out of here.'] : ['Fine. Keep your hands to yourself and we won\'t have a problem.', 'Go on. I don\'t want to see you again today.']),
      ticket: why === 'speed' ? 'Uh-huh. I\'m writing you a ticket. Slow it down.' : why === 'bump' ? 'You\'re getting a ticket for careless driving. And watch where you\'re going.' : 'I\'m writing you up for disorderly conduct. Pay the fine and stay out of trouble.',
      ticket2: 'You think I was born yesterday? That\'s the maximum fine.',
      tow: why === 'dui' ? 'You\'re over the limit. I\'m taking the keys and the car gets towed. You can walk home.' : 'This car is going to the impound lot, and you\'re paying the fine. Out you get.',
      paid: 'I didn\'t see anything. Neither did you. Move along.',
      cuff: k === 'bribe' ? 'Bribing an officer? Hands behind your back. You\'re under arrest.' : 'Nice try. Step out of the vehicle. You\'re under arrest.',
    }[out];
    const res = { go: ['Let off with a warning', '#7ee08f'], ticket: ['Ticket · ' + G.fmt(fine), '#ffd166'], ticket2: ['Ticket · ' + G.fmt(fine * 2), '#ffb347'], tow: ['Car impounded · ' + G.fmt(fine) + ' fine', '#ffb347'], paid: ['Bribe taken · ' + G.fmt(bribe), '#7ee08f'], cuff: ['Under arrest', '#ff6b6b'] }[out];
    el.querySelector('.say').textContent = '“' + (pre ? pre + ' ' : '') + line + '”';
    const rs = el.querySelector('.res'); rs.textContent = res[0]; rs.style.color = res[1]; rs.style.display = 'block';
    opts([['Continue', () => { close(); settle(out); }]], ['Space']);
  };
  const settle = (out) => {
    if (out === 'cuff') { setHeat(Math.max(game.heat, 1)); gameOver('BUSTED', 'Off to the courthouse to face the judge', 'court'); return; }
    const pay = { ticket: fine, ticket2: fine * 2, tow: fine, paid: bribe }[out] || 0;
    if (pay) addMoney(-Math.min(game.money, pay));
    if (out === 'tow' && car && (!car.mine || why === 'dui')) { exitCar(car, true); if (!car.mine) V.remove(car); }   // your own car stays parked where they stopped you
    setHeat(0); game.crimePts = 0; toast(out === 'go' ? 'Let off with a warning' : out === 'tow' ? (car && car.mine ? 'Your car stays parked here. Walk it off' : 'Your ride is on its way to the impound lot') : out === 'paid' ? 'The officer pockets the cash' : 'Ticket paid'); save();
  };
  const keys = ['Digit1', 'Digit2', 'Digit3', 'Digit4'];
  let bind = [];
  const opts = (list, ks) => {
    const box = el.querySelector('.opts'); box.innerHTML = ''; bind = [];
    list.forEach(([label, fn, off], i) => {
      const b = document.createElement('button'), kb = document.createElement('kbd'), t = document.createElement('span');
      kb.textContent = ks ? 'Space' : i + 1; t.textContent = label; b.append(kb, t); b.disabled = !!off;
      b.onclick = () => { if (!off) fn(); }; box.appendChild(b); bind.push(off ? null : fn);
    });
  };
  const key = (e) => {
    if (e.target && e.target.tagName === 'INPUT') return;   // typing an answer
    const i = keys.indexOf(e.code);
    if (i >= 0 && bind.length > 1 && bind[i]) { e.preventDefault(); bind[i](); }
    else if (bind.length === 1 && (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE')) { e.preventDefault(); bind[0](); }
  };
  const close = () => { el.classList.remove('on'); removeEventListener('keydown', key); game.paused = false; game.modal = false; game.resume(); cam.snap = true; };
  el.querySelector('.who span').textContent = who + (mad ? ' · furious' : ''); el.classList.toggle('mad', mad);
  el.querySelector('.say').textContent = '“' + ask + '”';
  el.querySelector('.res').style.display = 'none';
  opts([
    ['“Sorry, officer. It won\'t happen again.”', () => choose('sorry')],
    ['“' + excuse + '”', () => choose('excuse')],
    ['Slip them ' + G.fmt(bribe) + ': “Maybe we can forget this?”', () => choose('bribe'), game.money < bribe],
    [car ? 'Floor it' : 'Make a run for it', () => choose('run')],
  ]);
  G.talk.said(el, '');
  G.talk.box(el, (text) => {
    G.talk.said(el, text);
    const r = G.talk.hear(text, { kinds: Object.keys(game.rap), heat: 1, mine: !!(car && car.mine), mad }), x = Math.random(), pre = r.says.join(' ');
    if (r.tag === 'threat') return choose('threat', 'cuff', r.says[0]);
    if (r.tag === 'bribe') return game.money < bribe ? choose('bribe', 'cuff', 'With what money?') : choose('bribe');
    const d = r.d - (mad ? 0.5 : 0);
    const out = r.tag === 'mine' ? 'go' : d >= 2.5 ? (x < letP + 0.4 ? 'go' : ticket) : d >= 1 ? (x < letP + 0.15 ? 'go' : ticket) : d > -1 ? ticket : mad || why === 'steal' || why === 'dui' ? 'cuff' : 'ticket2';
    if (out === 'cuff' && r.rude) game.charge('abuse');
    choose('typed', out, pre);
  });
  el.classList.add('on'); addEventListener('keydown', key);
  G.audio.sfx('door'); if (G.audio.on) G.audio.tone(520, 0.12, 'square', 0.05);
};
game.pullOver = pullOver;
// ---------- caught at the end of a chase: one chance to talk the arresting officer out of it (type it, come quietly, or run) ----------
const SERIOUS = ['bank', 'truck', 'plane', 'heli', 'copcar', 'store'];
const arrestTalk = () => {
  const p = G.player, car = p.car, el = $('stop'), kinds = Object.keys(game.rap).filter(k => CHARGES[k]);
  const serious = kinds.some(k => SERIOUS.includes(k)), heat = Math.max(1, game.heat), mad = heat >= 3 || kinds.includes('cop');
  game.paused = true; game.modal = true; game.cuff = 0;
  try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {}
  if (car) { car.vx = car.vz = 0; car.vf = 0; }
  const names = kinds.map(k => CHARGES[k][0]); if (!names.length) names.push('Resisting arrest');
  const busted = () => gameOver('BUSTED', 'Off to the courthouse to face the judge', 'court');
  const close = () => { el.classList.remove('on'); removeEventListener('keydown', key); G.talk.hide(el); game.paused = false; game.modal = false; game.resume(); cam.snap = true; };
  let bind = [];
  const opts = (list) => {
    const box = el.querySelector('.opts'); box.innerHTML = ''; bind = [];
    list.forEach(([label, fn], i) => { const b = document.createElement('button'), kb = document.createElement('kbd'), t = document.createElement('span'); kb.textContent = list.length > 1 ? i + 1 : 'Space'; t.textContent = label; b.append(kb, t); b.onclick = fn; box.appendChild(b); bind.push(fn); });
  };
  const key = (e) => {
    if (e.target && e.target.tagName === 'INPUT') return;
    const i = ['Digit1', 'Digit2'].indexOf(e.code);
    if (i >= 0 && bind.length > 1 && bind[i]) { e.preventDefault(); bind[i](); }
    else if (bind.length === 1 && (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE')) { e.preventDefault(); bind[0](); }
  };
  const result = (line, res, col, then) => {
    G.talk.hide(el); el.querySelector('.say').textContent = '“' + line + '”';
    const rs = el.querySelector('.res'); rs.textContent = res; rs.style.color = col; rs.style.display = 'block';
    opts([['Continue', () => { close(); then(); }]]);
  };
  const free = (fine, msg) => {
    if (fine) addMoney(-Math.min(game.money, fine));
    if (fine && G.crime.loot > 0) G.crime.lose();   // they keep the stolen cash
    setHeat(0); game.crimePts = 0; toast(msg); save();
  };
  el.querySelector('.who span').textContent = 'Officer ' + G.pick(OFFICERS) + (mad ? ' · furious' : ''); el.classList.toggle('mad', mad);
  el.querySelector('.say').textContent = '“' + (mad ? 'DON\'T MOVE! ' : 'Freeze! ') + 'You\'re under arrest for ' + names.join(', ').toLowerCase() + '. Anything to say before I cuff you?”';
  el.querySelector('.res').style.display = 'none';
  opts([['Come quietly', () => { close(); busted(); }], [car ? 'Floor it' : 'Make a run for it', () => { close(); game.charge('evade'); game.cuff = 0; setHeat(Math.max(game.heat, 2)); big('Resisting arrest', car ? 'Floor it!' : 'Run!'); }]]);
  G.talk.said(el, '');
  G.talk.box(el, (text) => {
    G.talk.said(el, text);
    const r = G.talk.hear(text, { kinds, heat, serious, mad }), pre = r.says.join(' ');
    if (r.tag === 'threat') { game.charge('threat'); return result(pre + ' That\'s it. You\'re going in.', 'Under arrest · threatening an officer', '#ff6b6b', busted); }
    if (r.tag === 'bribe') {
      const cost = 500 + heat * 300;
      if (game.money >= cost && !serious && Math.random() < (mad ? 0.2 : 0.4)) return result('...I didn\'t see anything. Get out of here.', 'Bribe taken · ' + G.fmt(cost), '#7ee08f', () => { addMoney(-cost); free(0, 'The officer pockets the cash'); });
      game.charge('bribe'); return result(game.money < cost ? 'With what money? Bribing an officer is another charge.' : 'You\'re trying to bribe me? That\'s another charge.', 'Under arrest · attempted bribery', '#ff6b6b', busted);
    }
    const need = 1 + heat * 1.1 + (serious ? 3 : 0) + (mad ? 0.5 : 0), d = r.d + (Math.random() - 0.5);
    if (d >= need && heat <= 2 && !serious) return result(pre + ' Okay. I\'m letting you go with a warning. Don\'t make me regret it.', 'Let off with a warning', '#7ee08f', () => free(0, 'Talked your way out of it'));
    if (d >= need * 0.6 && !serious) { const fine = 250 * heat; return result(pre + ' I\'ll let you walk, but you\'re paying a fine.' + (G.crime.loot > 0 ? ' And the stolen cash stays with me.' : ''), 'Fined · ' + G.fmt(fine), '#ffd166', () => free(fine, 'Fine paid · you\'re free to go')); }
    if (r.rude) game.charge('abuse');
    result(pre + ' ' + (r.rude ? 'And that mouth just earned you another charge. Hands behind your back.' : serious ? 'Not after what you pulled. Hands behind your back.' : 'Nice try. Tell it to the judge.'), 'Under arrest', '#ff6b6b', busted);
  });
  el.classList.add('on'); addEventListener('keydown', key);
  G.audio.sfx('door'); if (G.audio.on) G.audio.tone(520, 0.12, 'square', 0.05);
};
const respawn = () => {
  cam.snap = true; game.slow = 1; game.over = 0; $('wasted').className = ''; $('big').classList.remove('busted');
  const p = G.player, s = W.specials[game.overWhere];
  if (p.car) exitCar(p.car, true);
  G.flight.reset();
  // hospital: the stay plus treating every injury, up to everything you carry; they patch you up, feed you and let you rest
  if (game.overWhere === 'hospital' && !G.body.charge(G.body.hospitalBill())) addMoney(-Math.min(game.money, G.body.hospitalBill()));   // short? the rest is owed back plus 50% (overdue: collectors take half your income)
  if (game.overWhere === 'hospital') G.body.discharge();
  p.x = s.x; p.z = s.z + 3; p.h = 0; p.health = 100; p.down = 0;
  setHeat(0); if (game.job) endJob(false, 'The job fell through.');
  for (const c of V.list.filter(c => c.ai && c.ai.cop)) V.remove(c);
  game.cuff = 0; G.shops.spawnPersonal();
  if (game.overWhere === 'court') { p.h = Math.PI; courtroom(game.verdict); }
  game.rap = {}; save();
};

// ---------- save ----------
G.saveHooks = [];   // other modules' save data: [{ save: () => ({...}), load: d => {} }]
const saveData = () => ({ ...G.saveHooks.reduce((o, h) => Object.assign(o, h.save()), {}), ...G.body.save(), priors: game.priors || 0, story: game.story || 0, secret: game.secret || 0, money: game.money, jobsDone: game.jobsDone, xp: game.xp, up: game.up, owned: game.owned, outfits: game.outfits, outfit: game.outfit, personal: game.personal, done: game.done, arcade: game.arcade, ...G.weapon.save(), hour: G.tod.hour, day: G.tod.day });
const save = () => { try { localStorage.setItem('sunset-hustle', JSON.stringify(saveData())); } catch (e) {} };
const load = (data) => {
  let d = data && data.money != null ? data : null;
  if (!d) try { d = JSON.parse(localStorage.getItem('sunset-hustle') || 'null'); } catch (e) {}
  if (d) {
    game.money = d.money || 0; game.jobsDone = d.jobsDone || 0; game.xp = d.xp || 0;
    for (const k of ['up', 'owned', 'outfits', 'personal', 'done', 'arcade']) if (d[k]) game[k] = d[k];
    G.weapon.load(d); G.body.load(d); for (const h of G.saveHooks) h.load(d);
    game.outfit = d.outfit || 0; game.story = d.story || 0; game.secret = d.secret || 0; game.priors = d.priors || 0; if (d.hour != null) { G.tod.hour = d.hour; G.tod.day = d.day || 1; G.tod.apply(true); }
  }
  A.dress(G.player.m, G.shops.OUTFITS[game.outfit] || G.shops.OUTFITS[0]);
  showJobs();
};
window.claude?.hot?.snapshot?.(() => saveData());

// ---------- camera ----------
const cam = { yaw: 0, dist: 6.5, y: 3.4, drag: 0, snap: true, pitch: 0.3, lookT: 0, free: false };
// distance along a ray from the player until it would enter a building (exact box test)
const rayBox = (ox, oz, dx, dz, b, m) => {
  let t0 = -Infinity, t1 = Infinity;
  for (const [o, d, lo, hi] of [[ox, dx, b.x0 - m, b.x1 + m], [oz, dz, b.z0 - m, b.z1 + m]]) {
    if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) return Infinity; continue; }
    let a = (lo - o) / d, c = (hi - o) / d; if (a > c) [a, c] = [c, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, c);
  }
  return t1 >= t0 && t1 > 0 ? Math.max(0, t0) : Infinity;
};
const camRay = (ox, oz, dx, dz, max, overH = 0) => {   // overH: the camera rides above anything lower than this (furniture indoors)
  const seen = new Set(); let hit = max;
  for (let s = 0; s <= max + 6; s += 4) for (const b of W.near(ox + dx * s, oz + dz * s)) {
    if (b.circle || seen.has(b) || (overH && b.h != null && b.h < overH)) continue; seen.add(b);
    hit = Math.min(hit, rayBox(ox, oz, dx, dz, b, 0.35) - 0.25);
  }
  return Math.max(0.3, hit);
};
let dragging = false, lastX = 0, lastY = 0;
const cv = renderer.domElement, locked = () => document.pointerLockElement === cv;
const look = (dx, dy) => { cam.drag -= dx * 0.0042; cam.pitch = G.clamp(cam.pitch + dy * 0.003, 0.02, 1.15); cam.lookT = 2; cam.free = true; };
cv.addEventListener('pointerdown', e => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
// click the game to steer the camera with the mouse (Esc gives the pointer back)
cv.addEventListener('click', () => { if (!game.started || game.paused || locked()) return; try { const r = cv.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {} });
addEventListener('pointerup', () => { dragging = false; });
addEventListener('pointermove', e => {
  if (locked()) look(e.movementX, e.movementY);
  else if (dragging && e.pointerType !== 'touch') { look((e.clientX - lastX) * 1.6, (e.clientY - lastY) * 1.6); lastX = e.clientX; lastY = e.clientY; }
});
// two-finger swipe on a trackpad turns the camera too
cv.addEventListener('wheel', e => { e.preventDefault(); if (game.started) look(e.deltaX * 0.9, e.deltaY * 0.6); }, { passive: false });
document.addEventListener('pointerlockchange', () => { $('lookhint').style.display = locked() || !game.started ? 'none' : ''; });
const updateCamera = (dt) => {
  if (G.story && G.story.cineCam) { G.story.cineCam(camera); const sd = G.tod.sunDir || [0.5, 1, 0.35], p = G.player; sun.position.set(p.x + sd[0] * 120, sd[1] * 120, p.z + sd[2] * 120); sun.target.position.set(p.x, 0, p.z); G.tod.follow(camera); return; }
  if (G.flight && G.flight.on) { G.flight.camera(camera, dt, cam); const sd = G.tod.sunDir || [0.5, 1, 0.35], p = G.player; sun.position.set(p.x + sd[0] * 120, sd[1] * 120, p.z + sd[2] * 120); sun.target.position.set(p.x, 0, p.z); G.tod.follow(camera); return; }
  // the controller's right stick turns the camera, faster the further you push it
  if (G.pad && (G.pad.rx || G.pad.ry) && !game.paused) look(Math.sign(G.pad.rx) * G.pad.rx * G.pad.rx * 820 * dt, Math.sign(G.pad.ry) * G.pad.ry * G.pad.ry * 420 * dt);
  const p = G.player, car = p.car;
  const tx = car ? car.x : p.x, tz = car ? car.z : p.z, sp = car ? V.speed(car) : 0;
  const wantYaw = car ? car.h : p.h, k = Math.min(1, dt * 6);
  cam.lookT = Math.max(0, cam.lookT - dt);
  if (cam.snap) { cam.yaw = wantYaw; cam.drag = 0; }
  else if (!car && cam.free) { cam.yaw += cam.drag; cam.drag = 0; } // on foot with a mouse: the camera stays where you aim it
  else cam.yaw += G.angDiff(cam.yaw, wantYaw) * Math.min(1, dt * (car ? 3.2 : 2.2));
  if (car && !dragging && cam.lookT <= 0) { cam.drag *= Math.pow(0.25, dt); cam.pitch = G.lerp(cam.pitch, 0.3, Math.min(1, dt)); }
  const yaw = cam.yaw + cam.drag, dx = -Math.sin(yaw), dz = -Math.cos(yaw);
  G.mouseLook = !car && cam.free; G.camYaw = yaw;
  // the camera always stays on the player's side of any wall: pull in at once when blocked, ease back out when clear
  const bk = car && car.d.bike, want = car ? (bk ? 6 : 9.5) + sp * (bk ? 0.08 : 0.12) : 6.5, inRoom = car ? null : [G.palace, G.boutique, G.showroom, G.bar, G.bank].find(r => r.inside(tx, tz)) || null, free = inRoom ? Math.min(camRay(tx, tz, dx, dz, want, 2.8), inRoom.camLimit(tx, tz, dx, dz)) : camRay(tx, tz, dx, dz, want);
  cam.dist = cam.snap || free < cam.dist ? free : G.lerp(cam.dist, free, Math.min(1, dt * 3));
  // outdoors a camera pushed in by a wall rises up and looks down over you; indoors it stays at shoulder height under the ceiling
  const close = G.clamp(1 - cam.dist / want, 0, 1), hy = inRoom ? G.clamp(G.lerp(2.8, 3.5, close) + (cam.pitch - 0.3) * 3, 1.9, inRoom.R.H - 0.6)
    : Math.max(0.8, (car ? (bk ? 2.9 : 4.2) + sp * 0.03 : 3.4) + (cam.pitch - 0.3) * want * 0.9) + close * 4;
  cam.y = cam.snap ? hy : G.lerp(cam.y, hy, k);
  const by = car ? 0 : p.baseY || 0; // follow the player down into the water
  if (inRoom) cam.y = Math.min(cam.y, inRoom.R.H - 0.6); // under the arcade's or the shop's ceiling
  cam.snap = false;
  const sh = G.shake * 0.5; G.shake = Math.max(0, G.shake - dt * 2);
  camera.position.set(tx + dx * cam.dist + (Math.random() - 0.5) * sh, cam.y + by + (Math.random() - 0.5) * sh, tz + dz * cam.dist + (Math.random() - 0.5) * sh);
  const ahead = 3 + close * (inRoom ? 3 : 7); camera.lookAt(tx - dx * ahead, (car ? 1.2 : 1.4) + by, tz - dz * ahead);
  if (G.bar.seated) G.bar.camera(camera, dt);   // on a stool: a side view of you and the bartender
  const fov = 62 + Math.min(14, sp * 0.3); if (Math.abs(fov - camera.fov) > 0.1) { camera.fov = G.lerp(camera.fov, fov, k); camera.updateProjectionMatrix(); }
  const sd = G.tod.sunDir || [0.5, 1, 0.35]; sun.position.set(tx + sd[0] * 120, sd[1] * 120, tz + sd[2] * 120); sun.target.position.set(tx, 0, tz);
  G.tod.follow(camera);
};

// ---------- minimap ----------
const mini = $('mini').getContext('2d'), bigc = $('bigc').getContext('2d');
const drawMap = (g, S, scale, rotate) => {
  const T = W.mapT, p = G.player, px = p.car ? p.car.x : p.x, pz = p.car ? p.car.z : p.z;
  const mx = (px - T.ox) * T.sc, mz = (pz - T.oz) * T.sc;
  g.save(); g.clearRect(0, 0, S, S);
  g.fillStyle = '#1f8fa3'; g.fillRect(0, 0, S, S);
  g.translate(S / 2, S / 2);
  if (rotate) g.rotate((p.car ? p.car.h : p.h) - Math.PI);
  g.scale(scale, scale);
  if (rotate) { g.translate(-mx, -mz); g.drawImage(W.mapCanvas, 0, 0); }
  else { g.translate(-T.S / 2, -T.S / 2); g.drawImage(W.mapCanvas, 0, 0); }
  const R = G.gps.route;
  if (R && R.length > 1) {
    g.lineJoin = g.lineCap = 'round'; g.beginPath();
    R.forEach((q, k) => { const x = (q.x - T.ox) * T.sc, y = (q.z - T.oz) * T.sc; k ? g.lineTo(x, y) : g.moveTo(x, y); });
    const lw = rotate ? 2 : 1; g.strokeStyle = '#1a0b2acc'; g.lineWidth = 9 * lw / scale; g.stroke(); g.strokeStyle = '#b46bff'; g.lineWidth = 5 * lw / scale; g.stroke();
  }
  if (G.gps.way) { const w = G.gps.way, x = (w.x - T.ox) * T.sc, y = (w.z - T.oz) * T.sc; g.fillStyle = '#b46bff'; g.strokeStyle = '#fff'; g.lineWidth = 2.5 / scale; g.beginPath(); g.arc(x, y, 9 / scale, 0, 7); g.fill(); g.stroke(); }
  const dot = (x, z, col, r) => { g.fillStyle = col; g.beginPath(); g.arc((x - T.ox) * T.sc, (z - T.oz) * T.sc, r / scale, 0, 7); g.fill(); g.strokeStyle = '#000a'; g.lineWidth = 1.5 / scale; g.stroke(); };
  for (const pk of pickups) if (pk.kind === 'cash' && pk.m.visible) dot(pk.x, pk.z, '#3ccf6e', 3);
  for (const m of markers) if (m.g.visible) dot(m.x, m.z, '#' + m.color.toString(16).padStart(6, '0'), 7);
  for (const k of ['police', 'hospital', 'paint', 'garage', 'court']) { const s = W.specials[k]; if (s) dot(s.x, s.z, { police: '#2a6bff', hospital: '#ff4d6d', paint: '#ffcf6e', garage: '#9fd4c6', court: '#c9a227' }[k], 5); }
  const ICON = { vendor: ['#ff9f1c', '🌭'], partner: ['#c77dff', '⇄'], heist: ['#ffb000', '$'], gas: ['#f4a261', 'F'], bank: ['#e9c46a', 'B'], store: ['#e63946', 'S'], clothes: ['#ff5d8f', 'C'], cars: ['#ff7a00', 'V'], mods: ['#1d7a6b', 'D'], food: ['#2a9d8f', 'T'], home: ['#118ab2', 'H'], biz: ['#4cc9f0', 'W'], guns: ['#55606b', 'G'], arcade: ['#7b2ff7', 'A'], bar: ['#a01848', 'L'] };
  g.font = `bold ${10 / scale}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const pl of W.places) { if (pl.noMap) continue; const [c, l] = ICON[pl.type], x = (pl.x - T.ox) * T.sc, y = (pl.z - T.oz) * T.sc; dot(pl.x, pl.z, c, 7);
    g.save(); g.translate(x, y); if (rotate) g.rotate(-((p.car ? p.car.h : p.h) - Math.PI)); g.fillStyle = '#fff'; g.fillText(l, 0, 0.5 / scale);
    if (!rotate) { g.font = `bold ${13 / scale}px sans-serif`; g.textAlign = 'left'; g.lineWidth = 3 / scale; g.strokeStyle = '#000c'; g.strokeText(pl.name, 10 / scale, 0); g.fillText(pl.name, 10 / scale, 0); g.font = `bold ${10 / scale}px sans-serif`; g.textAlign = 'center'; }
    g.restore(); }
  if (G.crime.truck) { const c = G.crime.truck; dot(c.x, c.z, '#ffd23f', 6); }
  if (G.shops.mine && V.list.includes(G.shops.mine)) dot(G.shops.mine.x, G.shops.mine.z, '#7fd1ff', 4.5);
  if (game.heat && game.unseen > 1 && game.lastSeen) { const ls = game.lastSeen; g.fillStyle = '#ff2a2a2e'; g.strokeStyle = Math.sin(G.time * 6) > 0 ? '#ff4a4acc' : '#4a7affcc'; g.lineWidth = 2.5 / scale; g.beginPath(); g.arc((ls.x - T.ox) * T.sc, (ls.z - T.oz) * T.sc, game.searchR * T.sc, 0, 7); g.fill(); g.stroke(); }   // the search area
  for (const c of V.list) if (c.ai && c.ai.cop) dot(c.x, c.z, Math.sin(G.time * 10) > 0 ? '#ff2a2a' : '#2a6bff', 4.5);
  for (const c of V.list) if (c.ai && c.ai.racer) dot(c.x, c.z, '#ff5d8f', 4.5);
  if (G.flight && G.flight.heli) dot(G.flight.heli.x, G.flight.heli.z, Math.sin(G.time * 10) > 0 ? '#2a6bff' : '#ff2a2a', 6);
  // player arrow
  g.translate((px - T.ox) * T.sc, (pz - T.oz) * T.sc); g.rotate(-(p.car ? p.car.h : p.h));
  g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2 / scale;
  g.beginPath(); g.moveTo(0, 9 / scale); g.lineTo(6 / scale, -6 / scale); g.lineTo(0, -2 / scale); g.lineTo(-6 / scale, -6 / scale); g.closePath(); g.fill(); g.stroke();
  g.restore();
};

// ---------- the big map (M) ----------
// W.bigMap paints the land once; on top go the GPS route, places with labels that don't overlap, cops and you
const BIG_W = 1600;
const bigK = () => BIG_W / W.bigT.w * W.bigT.sc;   // canvas pixels per metre
const drawBig = () => {
  if (!W.bigMapCanvas) { W.bigMap(); bigc.canvas.width = BIG_W; bigc.canvas.height = Math.round(BIG_W * W.bigT.h / W.bigT.w); }
  const T = W.bigT, g = bigc, cw = g.canvas.width, ch = g.canvas.height, k = bigK(), p = G.player;
  const P = (x, z) => [(x - T.ox) * k, (z - T.oz) * k];
  g.clearRect(0, 0, cw, ch); g.drawImage(W.bigMapCanvas, 0, 0, cw, ch);
  const R = G.gps.route;
  if (R && R.length > 1) {
    g.lineJoin = g.lineCap = 'round'; g.beginPath(); R.forEach((q, i) => { const [x, y] = P(q.x, q.z); i ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.strokeStyle = '#1a0b2acc'; g.lineWidth = 10; g.stroke(); g.strokeStyle = '#b46bff'; g.lineWidth = 6; g.stroke();
  }
  const dot = (x, z, col, r) => { const [px, py] = P(x, z); g.fillStyle = col; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); g.strokeStyle = '#000b'; g.lineWidth = 2; g.stroke(); };
  for (const pk of pickups) if (pk.kind === 'cash' && pk.m.visible) dot(pk.x, pk.z, '#3ccf6e', 4);
  for (const m of markers) if (m.g.visible) dot(m.x, m.z, '#' + m.color.toString(16).padStart(6, '0'), 8);
  const SPEC = { police: ['#2a6bff', 'Police station'], hospital: ['#ff4d6d', 'Hospital'], paint: ['#ffcf6e', 'Quick Coat Paint'], garage: ['#9fd4c6', ''], court: ['#c9a227', 'Courthouse'] };
  const ICON = { vendor: ['#ff9f1c', '🌭'], partner: ['#c77dff', '⇄'], heist: ['#ffb000', '$'], gas: ['#f4a261', 'F'], bank: ['#e9c46a', 'B'], store: ['#e63946', 'S'], clothes: ['#ff5d8f', 'C'], cars: ['#ff7a00', 'V'], mods: ['#1d7a6b', 'D'], food: ['#2a9d8f', 'T'], home: ['#118ab2', 'H'], biz: ['#4cc9f0', 'W'], guns: ['#55606b', 'G'], arcade: ['#7b2ff7', 'A'], bar: ['#a01848', 'L'] };
  const pins = [];
  for (const [kk, [c, name]] of Object.entries(SPEC)) { const sp = W.specials[kk]; if (sp) pins.push({ x: sp.x, z: sp.z, c, l: '+', name }); }
  for (const pl of W.places) if (!pl.noMap) { const [c, l] = ICON[pl.type]; pins.push({ x: pl.x, z: pl.z, c, l, name: pl.name }); }
  // pins first, then each label in the first free spot around its pin (right, left, below, above), else left out
  const taken = [];
  for (const q of pins) { const [px, py] = P(q.x, q.z); q.px = px; q.py = py; taken.push([px - 12, py - 12, px + 12, py + 12]); }
  for (const q of pins) { g.fillStyle = q.c; g.beginPath(); g.arc(q.px, q.py, 11, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.stroke(); g.fillStyle = '#fff'; g.font = 'bold 13px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(q.l, q.px, q.py + 0.5); }
  g.font = '700 17px Barlow, sans-serif'; g.textBaseline = 'middle';
  const hit = (a) => taken.some(b => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]);
  for (const q of pins) {
    if (!q.name) continue;
    const tw = g.measureText(q.name).width, th = 20;
    const spots = [[q.px + 16, q.py - th / 2, 'left'], [q.px - 16 - tw, q.py - th / 2, 'left'], [q.px - tw / 2, q.py + 14, 'left'], [q.px - tw / 2, q.py - 14 - th, 'left']];
    for (const [lx, ly] of spots) {
      const box = [lx - 3, ly, lx + tw + 3, ly + th];
      if (box[0] < 2 || box[2] > cw - 2 || box[1] < 2 || box[3] > ch - 2 || hit(box)) continue;
      taken.push(box); g.textAlign = 'left'; g.lineWidth = 4; g.strokeStyle = '#000c'; g.strokeText(q.name, lx, ly + th / 2); g.fillStyle = '#fff'; g.fillText(q.name, lx, ly + th / 2); break;
    }
  }
  if (G.gps.way) { const [x, y] = P(G.gps.way.x, G.gps.way.z); g.fillStyle = '#b46bff'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 10, 0, 7); g.fill(); g.stroke(); }
  if (G.crime.truck) { const c = G.crime.truck; dot(c.x, c.z, '#ffd23f', 7); }
  if (G.shops.mine && V.list.includes(G.shops.mine)) dot(G.shops.mine.x, G.shops.mine.z, '#7fd1ff', 6);
  if (game.heat && game.unseen > 1 && game.lastSeen) { const [sx, sy] = P(game.lastSeen.x, game.lastSeen.z); g.fillStyle = '#ff2a2a2e'; g.strokeStyle = '#ff4a4acc'; g.lineWidth = 3; g.beginPath(); g.arc(sx, sy, game.searchR * k, 0, 7); g.fill(); g.stroke(); }
  for (const c of V.list) if (c.ai && c.ai.cop) dot(c.x, c.z, Math.sin(G.time * 10) > 0 ? '#ff2a2a' : '#2a6bff', 6);
  if (G.flight && G.flight.heli) dot(G.flight.heli.x, G.flight.heli.z, Math.sin(G.time * 10) > 0 ? '#2a6bff' : '#ff2a2a', 8);
  // you: a white arrow in a soft halo
  const [ax, ay] = P(p.car ? p.car.x : p.x, p.car ? p.car.z : p.z);
  g.save(); g.translate(ax, ay); g.fillStyle = '#ffffff40'; g.beginPath(); g.arc(0, 0, 22, 0, 7); g.fill(); g.rotate(-(p.car ? p.car.h : p.h));
  g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, 14); g.lineTo(10, -10); g.lineTo(0, -3); g.lineTo(-10, -10); g.closePath(); g.fill(); g.stroke(); g.restore();
  // a compass in the corner
  g.save(); g.translate(cw - 44, 44); g.fillStyle = '#000a'; g.beginPath(); g.arc(0, 0, 26, 0, 7); g.fill(); g.fillStyle = '#ff5d4a'; g.beginPath(); g.moveTo(0, -20); g.lineTo(7, 2); g.lineTo(-7, 2); g.closePath(); g.fill();
  g.fillStyle = '#fff'; g.font = 'bold 15px sans-serif'; g.textAlign = 'center'; g.fillText('N', 0, 13); g.restore();
};

// ---------- GPS waypoint: click the big map ----------
let gpsT = 0, wayMarker = null;
const clearWay = () => { G.gps.way = null; rmMarker(wayMarker); wayMarker = null; gpsT = 0; };
bigc.canvas.addEventListener('click', e => {
  if (!W.bigT) return;
  const r = bigc.canvas.getBoundingClientRect(), T = W.bigT, k = bigK();
  const cx = (e.clientX - r.left) / r.width * bigc.canvas.width, cy = (e.clientY - r.top) / r.height * bigc.canvas.height;
  let x = cx / k + T.ox, z = cy / k + T.oz, name = 'Waypoint';
  const near = (ax, az) => Math.hypot(ax - x, az - z) * k < 26; // within ~26 map pixels
  if (G.gps.way && near(G.gps.way.x, G.gps.way.z)) { clearWay(); toast('Waypoint cleared'); return; }
  for (const pl of W.places) if (!pl.noMap && near(pl.x, pl.z)) { x = pl.x; z = pl.z; name = pl.name; break; }
  for (const k of ['garage', 'hospital', 'police', 'paint', 'court']) { const s = W.specials[k]; if (s && near(s.x, s.z)) { x = s.x; z = s.z; name = { garage: "Dex's Garage", hospital: 'Hospital', police: 'Police station', paint: 'Quick Coat Paint', court: 'Courthouse' }[k]; } }
  x = G.clamp(x, W.bounds.x0 + 10, W.bounds.x1 - 10); z = G.clamp(z, W.bounds.z0 + 10, W.bounds.z1 - 10); // anywhere on the island, the airport too
  clearWay(); G.gps.way = { x, z, name }; wayMarker = mkMarker(x, z, 0xb46bff, 3);
  toast('GPS set: ' + name); G.audio.sfx('door');
});

// ---------- main loop ----------
let gfxFrames = 0, last = performance.now(), fpsAcc = 0, fpsN = 0, lowCheck = 0, hintT = 0, holdT = 0, holdLock = false, tapT = 0;
const HOLD = 0.6, HOLDK = '<span class="hold"><svg viewBox="0 0 34 34"><circle class="bg" cx="17" cy="17" r="14"/><circle class="fg" cx="17" cy="17" r="14"/></svg><b>E</b></span>';
const step = (dt) => {
  G.time += dt;
  const p = G.player;
  G.tod.update(dt); if ((fpsN & 3) === 0) G.tod.apply();
  // input actions
  if (G.hit('KeyM')) { const on = $('bigmap').style.display !== 'grid'; $('bigmap').style.display = on ? 'grid' : 'none'; if (on && document.pointerLockElement) document.exitPointerLock(); }
  if (G.hit('KeyT') && G.partner) G.partner.swap();   // switch character (js/partner.js)
  if (G.hit('KeyR')) { G.radio.set((G.radio.idx + 1) % G.radio.stations.length); showRadio(); }
  if (G.hit('KeyH') && p.car) { G.audio.sfx('horn'); A.scare(p.car.x, p.car.z, 14); for (const c of V.list) if (c.ai && !c.ai.cop && G.d2(c.x, c.z, p.car.x, p.car.z) < 400) c.ai.panic = 1.5; }
  if (game.over > 0) { game.over -= dt; if (game.over <= 0) respawn(); }
  else if (p.health <= 0) game.hurt(0);   // at 0 health you're wasted, whatever got you there
  else if (!G.palace.busy && !G.bar.seated) {
    // jobs, shops and robberies: hold E while the ring fills. Cars: a quick tap
    const mc = G.palace.near() || G.bar.near(), pl = mc ? null : G.shops.near(), eDown = G.down('KeyE', 'KeyF');
    const act = mc ? () => (mc.k === 'pool' ? G.bar.use() : G.palace.use(mc)) : (pl && !G.crime.job) ? () => (G.bar.canSit(pl) ? G.bar.sit(pl) : G.shops.openPlace(pl)) : null;   // at the Velvet Lounge's counter: take a stool (js/bar.js)
    const carTap = () => {
      if (G.flight.on) { G.flight.tapE(); return; }
      if (!p.car) { if (G.cab && G.cab.board()) return; if (p.down <= 0 && !G.flight.board()) enterCar(); return; }   // a waiting Sunny Cab (js/cab.js) before anything else
      if (p.car.cab && G.cab.stop()) return;   // in a cab: ask the driver to pull over
      const c = p.car, sp = V.speed(c);
      if (sp < 5) exitCar(c);
      else if (c.burn) {   // on fire: dive out at any speed, and tumble along the road
        const vx = c.vx, vz = c.vz; exitCar(c);
        p.vx = vx * 0.5; p.vz = vz * 0.5; p.down = 1.2; game.hurt(Math.min(25, sp), 'bail', { sp }); G.audio.sfx('thud');
      }
    };
    if (act) {
      // by a shop a hold opens it, and a quick tap still gets you in or out of a car
      G.hit('KeyE', 'KeyF');
      if (eDown && !holdLock) { holdT += dt; tapT += dt; if (holdT >= HOLD) { holdT = 0; tapT = 0; holdLock = true; act(); } }
      else if (!eDown) { if (tapT > 0 && tapT < 0.25) carTap(); tapT = 0; holdT = Math.max(0, holdT - dt * 3); holdLock = false; }
    } else {
      holdT = 0; tapT = 0;
      if (G.hit('KeyE', 'KeyF') && !holdLock) carTap();
      if (!eDown) holdLock = false;
    }
  }
  // player
  if (G.flight.on) G.flight.drive(dt);
  else if (p.car) {
    const c = p.car, inp = game.over > 0 ? { f: 0, s: 0, hb: true } : c.cab && G.cab.riding() ? G.cab.input(c, dt) : G.ctrl();   // in a cab the driver drives
    inp.nitro = inp.sprint && game.nitro > 0.02;
    V.drive(c, inp, dt);
    game.nitro = G.clamp(game.nitro + (c.boost ? -dt / 3 : dt / 9), 0, 1);
    if (c.boost && Math.random() < dt * 30) V.fx.puff(c.x - Math.sin(c.h) * c.d.len * 0.55, 0.5, c.z - Math.cos(c.h) * c.d.len * 0.55, 0x3aa0ff, 1, 0.9, 0.5);
    p.x = c.x; p.z = c.z;
    if (c.d.bike) A.ride(p, c, dt);
    if (!game.heat && game.over <= 0 && V.speed(c) > 27 && !(game.speedT > G.time)) {   // ~60 mph past a patrol car that can see you
      const pc = V.list.find(q => isPolice(q) && !q.ai.cop && !q.dead && G.d2(q.x, q.z, c.x, c.z) < 45 * 45 && W.clearLine(q.x, q.z, c.x, c.z));
      if (pc) { game.speedT = G.time + 25; game.crime('speed'); }
    }
    if (!game.heat && game.over <= 0 && !c.cab && G.body.booze >= G.body.TIPSY && V.speed(c) > 5 && !c.d.boat && !(game.duiT > G.time)) {   // driving after a few drinks, in sight of a patrol
      const pc = V.list.find(q => isPolice(q) && !q.ai.cop && !q.dead && G.d2(q.x, q.z, c.x, c.z) < 40 * 40 && W.clearLine(q.x, q.z, c.x, c.z));
      if (pc) { game.duiT = G.time + 30; game.crime('dui'); }
    }
    if (c.slip > 5 && V.speed(c) > 8 && !c.d.boat && Math.random() < dt * 8) { G.audio.sfx('skid', Math.min(1, c.slip / 10)); V.fx.puff(c.x, 0.3, c.z, 0xdddddd, 0, 1, 0.6); }
    G.audio.engine(G.clamp(Math.abs(c.vf) / c.d.top, 0, 1) * 1.1 + (inp.f ? 0.1 : 0), Math.abs(inp.f), true);
    if (G.combat) G.combat.step(dt); G.weapon.update(dt);
  } else {
    G.audio.engine(0, 0, false);
    if (G.palace.busy) { if (p.m.anim) A.heroAnim(p, 0, dt); /* at the punch machine: Power Punch moves the player */ }
    else if (G.bar.seated) G.bar.pose(p, dt);   // on a bar stool, talking to Sal
    else { if (game.over <= 0) A.updatePlayerFoot(p, dt); if (G.combat) G.combat.step(dt); G.weapon.update(dt); }
    const ctl = G.ctrl(), running = ctl.sprint && (ctl.f || ctl.s) && !game.tired;
    game.stamina = G.clamp(game.stamina + (running ? (p.swim ? -10 : -22) : 15 * G.body.staminaMul()) * dt, 0, 100);   // a fast crawl lasts longer than a sprint
    if (game.stamina <= 0) game.tired = true; if (game.tired && game.stamina > 35) game.tired = false;
  }
  G.palace.update(dt); G.boutique.update(dt); G.bar.update(dt); G.showroom.update(dt); G.bank.update(dt); if (G.cab) G.cab.step(dt);
  // inside a shop or bank: warm, even indoor light at any hour (the rooms have no lamps of their own: lights are costly)
  if (!p.car && [G.palace, G.boutique, G.showroom, G.bar, G.bank].some(r => r.inside(p.x, p.z))) { hemi.color.setHex(0xe6dccd); hemi.groundColor.setHex(0x8f8370); hemi.intensity = 0.8; game.roomLit = true; if (G.bar.inside(p.x, p.z)) { hemi.color.setHex(0xffcf9a); hemi.groundColor.setHex(0x5a3a22); hemi.intensity = 0.62; } }
  else if (game.roomLit) { game.roomLit = false; G.tod.apply(true); }
  // the walk-in rooms are only drawn when you're close enough to see into them
  if ((fpsN & 7) === 0) { const cx = camera.position.x, cz = camera.position.z;
    for (const [g, R] of [[G.palace.group, G.palace.R], [G.boutique.group, G.boutique.R], [G.bar.group, G.bar.R], [G.showroom.group, G.showroom.R], ...G.bank.rooms.map(r => [r.g, r.R])]) if (g && R) g.visible = G.d2(cx, cz, (R.x0 + R.x1) / 2, (R.z0 + R.front) / 2) < 85 * 85; }
  G.radio.volume(p.car && !G.radio.stations[G.radio.idx].off ? 0.5 : 0);
  // AI
  for (const c of V.list) {
    if (c === p.car) continue;
    if (c.dead || !c.ai) { V.drive(c, { f: 0, s: 0, hb: true }, dt); continue; }
    const ca = G.story && G.story.cineAt; if (ca && !c.ai.cop && G.d2(c.x, c.z, ca.x, ca.z) < 55 * 55) { V.drive(c, { f: 0, s: 0, hb: true }, dt); continue; }   // traffic waits while the finale plays
    if (c.ai.custom) c.ai.custom(c, dt); else if (c.ai.cop) A.drivePolice(c, dt); else if (c.ai.racer) driveRacer(c, dt); else A.driveTraffic(c, dt);
  }
  // collisions
  // off the bike: a hard enough knock sends you flying over the bars
  const throwOff = (c, imp) => { if (p.car !== c || !c.d.bike || imp < 11 || game.over > 0) return; const vx = c.vx, vz = c.vz; exitCar(c, true); p.vx = vx * 0.7; p.vz = vz * 0.7; p.down = 1.8; c.vx *= 0.3; c.vz *= 0.3; game.hurt(Math.min(45, imp * 1.4), 'bail', { sp: imp * 1.3 }); G.audio.sfx('thud'); toast('Thrown off the bike!'); };
  const onWall = (c, imp, hit) => {
    throwOff(c, imp);
    V.damage(c, (imp - 3) * (c.driver === 'player' ? 1.5 : c.racer ? 0.6 : 2)); // street racers know how to take a hit
    if (hit) { V.crumple(c, -hit.nx, -hit.nz, imp); if (imp > 7) crashFx(c.x - hit.nx * c.d.wid * 0.5, c.z - hit.nz * c.d.wid * 0.5, c, imp); }
    if (c.driver === 'player') { G.audio.sfx('crash', imp / 4); G.shake = Math.min(1, imp / 25); }
  };
  for (const c of V.list) V.collideStatic(c, onWall);
  const pairHit = (a, b, imp, nx, nz, hx, hz) => {
    // the player's car is tougher than the cars it hits; a big enough hit sets a car on fire
    const mine0 = a.driver === 'player' || b.driver === 'player', rammed = isPolice(a) || isPolice(b);   // a cruiser ramming you hurts your car a bit less
    for (const c of [a, b]) {
      V.damage(c, (imp - 2.5) * (c.driver === 'player' ? (rammed ? 1.0 : 1.25) : c.racer ? 1 : c.story ? 1.6 : 3.2));
      if (c.driver !== 'player' && imp > 26 && !(c.racer && !mine0) && !c.story && c.type !== 'armored' && !c.dead) { c.health = 0; if (!c.burn) c.burn = 0.001; }
    }
    if (nx != null) { V.crumple(a, nx, nz, imp); V.crumple(b, -nx, -nz, imp); if (imp > 6) crashFx(hx, hz, a.driver === 'player' ? b : a, imp); }
    const mine = a.driver === 'player' ? b : b.driver === 'player' ? a : null;
    if (mine && imp > (rammed ? 27 : 24)) G.body.hurt(0, 'crash', { imp });
    const myBike = a.driver === 'player' ? a : b.driver === 'player' ? b : null; if (myBike) throwOff(myBike, imp);   // a big smash can leave you concussed
    if (mine) { G.audio.sfx('crash', imp / 4); G.shake = Math.min(1, imp / 25); if (mine.type === 'armored') G.crime.hitTruck(mine); if (isPolice(mine)) { if (!(mine.hitT > G.time)) game.crime(!game.heat || (game.stop && imp < 12) ? 'bump' : 'cop'); mine.hitT = G.time + 2; } else if (mine.ai) mine.ai.panic = 2; }
  };
  for (let i = 0; i < V.list.length; i++) for (let j = i + 1; j < V.list.length; j++) V.collidePair(V.list[i], V.list[j], pairHit);
  // wrecked-out cars: the driver gives up and runs for it
  for (const c of V.list) if (c.ai && !c.dead && c.health < 25 && c !== p.car && c.type !== 'armored' && !c.story) {
    const cop = c.ai.cop; c.ai = null; c.siren = false; c.npc = false; c.parked = true;
    const s = A.spawnPed(c.x + Math.cos(c.h) * 2.2, c.z - Math.sin(c.h) * 2.2, { cop: false }); s.flee = 8; s.fx = c.x; s.fz = c.z;
    if (cop) toast('Cruiser disabled');
  }
  // burning / explosions
  for (const c of V.list.slice()) {
    if (c.burn && !c.dead) { if (c === p.car && !c.warned) { c.warned = true; toast('Your car is on fire! Tap E to bail out'); } c.burn += dt; if (Math.random() < dt * 20) V.fx.puff(c.x, 1.3, c.z, 0xff6a00, 1, 1.6, 3); if (c.burn > 4) {
      V.wreck(c); if (c.driver === 'player') { game.crime('boom'); gameOver('Wasted', 'Hospital bill: ' + G.fmt(G.body.hospitalBill()) + (game.money < G.body.hospitalBill() ? ' (the rest on credit, plus 50%)' : ''), 'hospital'); }
      for (const o of V.list) if (o !== c && G.d2(o.x, o.z, c.x, c.z) < 64) { V.damage(o, 40); const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz) || 1; o.vx += dx / d * 10; o.vz += dz / d * 10; }
      if (!p.car && G.d2(p.x, p.z, c.x, c.z) < 49) { game.hurt(50, 'blast'); p.down = 2; }
      A.scare(c.x, c.z, 35); c.npc = false; c.ai = null; c.wreckT = 25;
    } }
    if (c.dead) { c.wreckT -= dt; if (c.wreckT < 0 && c !== p.car && G.d2(c.x, c.z, p.x, p.z) > 3600) V.remove(c); }
    V.sync(c, dt);
  }
  if (W.beachTick) W.beachTick(dt);
  A.updatePeds(dt);
  G.sea.update(dt);
  G.isle.tick(dt);
  if (W.airportTick) W.airportTick(dt);
  V.fx.update(dt);
  // pickups
  for (const pk of pickups) {
    if (!pk.m.visible) { pk.t -= dt; if (pk.t <= 0) { const s = W.sidewalkPoint(); pk.x = s.x; pk.z = s.z; pk.m.position.set(s.x, 1, s.z); pk.m.visible = true; } continue; }
    if (!pk.temp) { pk.m.rotation.y += dt * 2; pk.m.position.y = 1 + Math.sin(G.time * 3 + pk.x) * 0.2; } // money bags just sit on the ground
    if (!G.flight.on && G.d2(pk.x, pk.z, p.x, p.z) < (p.car ? 9 : 2.6)) {
      pk.m.visible = false; pk.t = 40;
      if (pk.temp) { scene.remove(pk.m); pk.gone = true; }
      if (pk.loot) { G.crime.loot += pk.v; toast('Loot +' + G.fmt(pk.v)); G.audio.sfx('cash'); }
      else if (pk.kind === 'cash') { addMoney(pk.v); toast('+' + G.fmt(pk.v)); G.audio.sfx('cash'); }
      else { p.health = Math.min(100, p.health + pk.v); if (p.car) p.car.health = Math.min(100, p.car.health + 25); toast('Patched up'); G.audio.sfx('cash'); }
    }
  }
  for (let i = pickups.length - 1; i >= 0; i--) if (pickups[i].gone) pickups.splice(i, 1);
  // GPS
  gpsT -= dt;
  if (gpsT <= 0) {
    gpsT = 0.3;
    const px = p.car ? p.car.x : p.x, pz = p.car ? p.car.z : p.z, way = G.gps.way;
    if (way && G.d2(px, pz, way.x, way.z) < 144) { clearWay(); toast('You have arrived'); G.audio.sfx('cash'); }
    const tg = G.gps.pick(game.job || (game.race && game.race.m && { dest: game.race.m, name: 'Street race start' }) || (starter.m && { dest: starter.m, name: STARTERS[starter.i].title }) || (G.story && G.story.contact()), G.crime.loot, G.crime.stashes(), px, pz);
    G.gps.route = tg ? G.gps.plan(px, pz, tg.x, tg.z) : null;
    const el = $('gps');
    if (tg) { el.style.display = 'flex'; el.innerHTML = ''; const b = document.createElement('b'), s = document.createElement('span'); b.textContent = 'GPS'; b.style.width = 'auto'; b.style.padding = '0 6px'; b.style.borderRadius = '999px'; s.textContent = tg.name; el.append(b, G.gps.fmt(G.gps.length(G.gps.route)) + ' · ', s); }
    else el.style.display = 'none';
  }
  // job markers & specials
  for (const m of markers) { m.arrow.position.y = 5 + Math.sin(G.time * 3) * 0.4; m.arrow.rotation.y += dt * 2; }
  let hint = '';
  updatePhone(dt);
  updateXp(dt);
  G.body.update(dt);
  const sh = updateStarter(); if (sh) hint = sh;
  const ps = W.specials.paint;
  if (p.car && G.d2(p.car.x, p.car.z, ps.x, ps.z) < 30) {
    if (game.heat > 0) {
      if (game.money >= 100) { addMoney(-100); setHeat(0); for (const c of V.list.filter(c => c.ai && c.ai.cop)) { c.siren = false; c.ai = A.trafficFromCar(c); } const col = G.pick(['#ff3b30', '#00b3a4', '#ffcc00', '#2a5db0', '#f2f2f2', '#8338ec']); if (G.custom) { G.custom.apply(p.car, { paint: Math.floor(Math.random() * G.custom.PAINT.length) }); V.fix(p.car); } else p.car.m.bodyM.color.set(col); p.car.health = 100; big('Fresh coat', 'Heat cleared · -$100'); G.audio.sfx('job'); }
      else hint = 'Paint job costs $100';
    } else hint = 'Quick Coat Paint: come back when the cops are on you';
  }
  const ch = G.crime.update(dt); if (ch) hint = ch;
  const mc = G.palace.near() || G.bar.near(); if (!hint && mc && game.over <= 0) hint = `${HOLDK} Hold to play ${mc.name} · $5${game.arcade && game.arcade[mc.k] ? ' · Best ' + game.arcade[mc.k].toLocaleString() : ''}`;
  const np = mc ? null : G.shops.near(); if (!hint && np && game.over <= 0 && !G.crime.job) hint = np.only ? `${np.name} · top speed ${Math.round(V.TYPES[np.only].top * 2.237)} mph · ${HOLDK} Hold to buy` : `${HOLDK} Hold to ${G.bar.canSit(np) ? 'take a seat at the bar' : G.shops.label(np)}: ${np.name}`;
  if (!hint) hint = G.flight.hint();
  if (!hint && !p.car && !game.job && !G.flight.on) { let near = false; for (const c of V.list) if (!c.dead && G.d2(c.x, c.z, p.x, p.z) < 30) near = true; if (near) hint = '<kbd>E</kbd> get in'; }
  if (G.padText) hint = G.padText(hint);
  if (G.bar.seated) hint = '';   // talking to Sal: the chat box says it all
  if (hint !== $('hint').innerHTML) $('hint').innerHTML = hint;
  $('hint').style.display = hint ? 'block' : 'none';
  $('hint').style.setProperty('--p', Math.min(1, holdT / HOLD).toFixed(3));
  updateRace(dt);
  updateJob(dt);
  { const sh = G.story ? G.story.tick() : ''; if (sh && !hint) { $('hint').innerHTML = sh; $('hint').style.display = 'block'; } }
  if (!game.job && !game.race) $('obj').style.display = 'none';
  managePolice(dt); updateReports(dt);
  G.flight.update(dt);
  if ((fpsN & 15) === 0) manageCars();
  updateCamera(dt);
  // HUD
  $('money').textContent = G.fmt(game.money);
  $('hp').firstChild.style.width = p.health + '%';
  // low health: the screen's edges pulse red, faster and stronger the closer you are to going down
  { const low = game.over > 0 ? 0 : G.clamp((35 - p.health) / 35, 0, 1), el = $('lowhp');
    const o = low > 0 ? (0.25 + 0.75 * low) * (0.55 + 0.45 * Math.sin(G.time * (4 + low * 5))) : 0;
    if (Math.abs(o - (el._o || 0)) > 0.01) { el.style.opacity = o.toFixed(2); el._o = o; } }
  $('st').firstChild.style.width = game.stamina + '%'; $('st').classList.toggle('tired', !!game.tired);
  $('carl').style.display = p.car ? '' : 'none'; if (p.car) $('cb').firstChild.style.width = p.car.health + '%';
  $('nol').style.display = p.car && game.up.nitro ? '' : 'none'; $('nb').firstChild.style.width = game.nitro * 100 + '%';
  if ((fpsN & 7) === 0) { $('clock').textContent = `${G.weather ? G.weather.icon() + ' ' : ''}${G.tod.clock()} · Day ${G.tod.day}`; $('loot').style.display = G.crime.loot ? '' : 'none'; $('loot').textContent = `Loot ${G.fmt(G.crime.loot)}: stash it at Dex's Garage`; }
  $('spd').firstChild.nodeValue = p.car ? Math.round(Math.abs(p.car.vf) * 2.237) : '';
  $('spd').lastChild.style.display = p.car ? '' : 'none';
  if (game.toastT > 0) { game.toastT -= dt; $('toast').style.opacity = Math.min(1, game.toastT * 2); }
  if (game.msgT > 0) { game.msgT -= dt; if (game.msgT <= 0) $('big').style.opacity = 0; }
  if (game.radioT > 0) { game.radioT -= dt; if (game.radioT <= 0) $('radio').style.opacity = 0; }
  if ((fpsN & 7) === 0) {
    // announce an area when you have been in it for a moment (no flicker when skimming a border)
    const zn = W.zoneName(p.car ? p.car.x : p.x, p.car ? p.car.z : p.z);
    $('zone').textContent = zn;
    if (zn !== game.zoneCand) { game.zoneCand = zn; game.zoneHold = 0; }
  }
  game.zoneHold = (game.zoneHold || 0) + dt;
  if (game.zoneCand && game.zoneCand !== game.zoneShown && game.zoneHold > 0.7) {
    game.zoneShown = game.zoneCand; const a = $('area'); a.textContent = game.zoneShown;
    const s = document.createElement('small'); s.textContent = AREA_SUB[game.zoneShown] || 'Palmera Bay'; a.appendChild(s);
    a.style.opacity = 1; game.areaT = 3.5;
  }
  if (game.areaT > 0) { game.areaT -= dt; if (game.areaT <= 0) $('area').style.opacity = 0; }
  drawMap(mini, 380, 1.6, true);
  if ($('bigmap').style.display === 'grid') drawBig();
};
const frame = (now) => {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (G.arcade.open) G.pressed = {};
  else if (G.shops.open) { if (G.hit('Escape', 'KeyE', 'KeyP')) G.shops.back(); for (const k in G.pressed) if (G.pressed[k]) G.shops.key(k); }
  else if (G.story && G.story.cine && !game.paused) { if (G.hit('Space', 'Enter', 'Escape')) G.story.skip(); else if (G.hit('KeyP')) togglePause(); G.keys = {}; G.pressed = {}; }
  else if (G.story && G.story.talking && !game.paused) { if (G.hit('Space', 'Enter', 'KeyE', 'KeyF')) G.story.next(); else if (G.hit('KeyP', 'Escape')) togglePause(); G.keys = {}; G.pressed = {}; }
  else if (G.feed && G.feed.isOpen()) { if (G.hit('Escape', 'KeyB', 'KeyP')) G.feed.close(); G.keys = {}; }
  else if (G.bar.seated && game.started && !game.paused && !game.modal) { if (G.hit('KeyP')) togglePause(); else G.bar.keys(); G.keys = {}; }
  else if (game.modal) { G.keys = {}; }
  else if (G.hit('KeyP', 'Escape') && game.started) togglePause();
  else if (G.hit('KeyB') && game.started && !game.paused && game.over <= 0 && G.feed) G.feed.open(true);   // BayBuzz (js/feed.js)
  if (!game.paused) {
    // fixed sub-steps for stable physics
    const n = dt > 0.025 ? 2 : 1; for (let i = 0; i < n; i++) step(dt / n * game.slow);
    fpsN++; fpsAcc += dt;
    // every 3 seconds or so: if it runs under ~40 fps, step the drawing down (first a sharper-than-needed screen, then shadows)
    if (fpsN % 150 === 0) {
      const avg = fpsAcc / 150; fpsAcc = 0;
      if (avg > 1 / 40 && lowCheck < 3) {
        if (!lowCheck && renderer.getPixelRatio() > 1) { lowCheck = 1; renderer.setPixelRatio(1); viewW = 0; resize(); }
        else if (lowCheck < 2 && sun.castShadow) {   // cheaper shadows first: a smaller shadow map over a smaller area
          lowCheck = 2; if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
          sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55 }); sun.shadow.camera.updateProjectionMatrix();
        }
        else { lowCheck = 3; renderer.shadowMap.enabled = false; sun.castShadow = false; if (G.contactShadows) G.contactShadows(true); }
      }
    }
  } else if (!game.started) { // the city keeps living behind the title: no input, clock held at sunset
    G.keys = {}; G.pressed = {}; G.tod.hour = 18.55; step(dt); fpsN++; titleCam(now / 1000);
  } else if (G.boutique.fit.on) G.boutique.fitCam(camera, dt); // the fitting room mirror: the camera faces you
  else updateCamera(dt * 0.3);
  resize();
  if (envCap) envCap();
  try { renderer.render(scene, camera); } catch (e) { showErr('Drawing failed: ' + (e && e.message || e)); throw e; }
  gfxFrames++; if (gfxFrames === 40 || gfxFrames === 70 || gfxFrames % 600 === 0) gfxCheck();
  G.pressed = {};
};
// title screen: a slow helicopter orbit over the city at golden hour
const titleCam = (t) => {
  const c = spawnAt, a = t * 0.035 + 0.6, r = 78 + Math.sin(t * 0.07) * 10;
  camera.position.set(c.x + Math.sin(a) * r, 38 + Math.sin(t * 0.05) * 6, c.z + Math.cos(a) * r);
  camera.lookAt(c.x + Math.sin(a + 1.9) * 18, 6, c.z + Math.cos(a + 1.9) * 18);
  if (Math.abs(camera.fov - 50) > 0.1) { camera.fov = 50; camera.updateProjectionMatrix(); }
  const sd = G.tod.sunDir || [0.5, 1, 0.35]; sun.position.set(c.x + sd[0] * 120, sd[1] * 120, c.z + sd[2] * 120); sun.target.position.set(c.x, 0, c.z);
  G.tod.follow(camera);
};
const TIPS = ['Stash loot at Dex\'s Garage or a home you own to keep it', 'Banks pay more at night, but the vault takes longer to crack', 'Armored trucks roam by day. Ram them until they burst', 'Lose the cops by staying out of sight until the stars fade', 'Businesses you own pay out every midnight', 'Bay Arms in The Hood sells ten guns, from a pistol to a rocket launcher', 'Sleep at a home you own to heal and skip time'];
const titleMenu = () => {
  const menu = $('menu'), btns = () => [...menu.querySelectorAll('button:not([hidden])')];
  let saved = null; try { saved = JSON.parse(localStorage.getItem('sunset-hustle') || 'null'); } catch (e) {}
  if (saved && (saved.money || saved.jobsDone || saved.bren || saved.arms || (saved.day || 1) > 1)) {
    $('play').firstChild.nodeValue = 'Continue'; $('saveinfo').textContent = `${G.fmt(saved.money || 0)} · Day ${saved.day || 1} · ${saved.jobsDone || 0} jobs done`;
    $('newgame').hidden = false;
  }
  showLevel(saved && saved.xp || 0);
  const select = (b) => { btns().forEach(x => x.classList.toggle('sel', x === b)); document.querySelectorAll('#title .panel').forEach(p => p.classList.toggle('on', !!b && p.id === b.dataset.panel)); };
  menu.addEventListener('pointerover', e => { const b = e.target.closest('button'); if (b) select(b); });
  menu.addEventListener('focusin', e => { const b = e.target.closest('button'); if (b) select(b); });
  menu.querySelectorAll('[data-panel]').forEach(b => b.onclick = () => select(b));
  let sure = false;
  $('newgame').onclick = () => {
    if (!sure) { sure = true; $('newgame').textContent = 'Erase save? Click again'; return; }
    try { localStorage.removeItem('sunset-hustle'); } catch (e) {} location.reload();
  };
  addEventListener('keydown', e => {
    if (game.started || (e.code !== 'ArrowDown' && e.code !== 'ArrowUp')) return;
    const bs = btns(), i = bs.findIndex(b => b.classList.contains('sel')), nx = bs[(i + (e.code === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length];
    nx.focus(); select(nx);
  });
  let k = Math.floor(Math.random() * TIPS.length);
  const tip = () => { const el = $('tip'); el.style.opacity = 0; setTimeout(() => { el.innerHTML = ''; const b = document.createElement('b'); b.textContent = 'Tip'; el.append(b, TIPS[k++ % TIPS.length]); el.style.opacity = 1; }, 500); };
  tip(); const tipT = setInterval(() => { if (game.started) clearInterval(tipT); else tip(); }, 6000);
  $('play').focus();
};
const togglePause = () => { game.paused = !game.paused; if (game.paused && locked()) document.exitPointerLock(); $('pause').style.display = game.paused ? 'grid' : 'none'; if (!game.paused) last = performance.now(); };
$('resume').onclick = () => togglePause();

// a daily thank-you: the first time you hit Play on each real-world day, $100 on the house
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
G.saveHooks.push({ save: () => ({ daily: game.daily || '' }), load: d => { game.daily = d.daily || ''; } });
const dailyBonus = () => {
  if (game.daily === today()) return;
  game.daily = today(); addMoney(100); save();
  setTimeout(() => { if (game.over > 0) return; big('Thanks for playin\'!', '+$100 daily bonus · come back tomorrow for more'); G.audio.sfx('cash'); toast('Daily bonus: +$100'); }, 3500);
};
game.dailyBonus = dailyBonus;

const start = (data) => {
  load(data);
  manageCars();
  // a starter car right by the garage
  const sc = V.spawn('muscle', spawnAt.x + 6, spawnAt.z + 14.5, Math.PI / 2, { color: '#ff5d4a' }); sc.parked = true; sc.free = true;   // yours to take: no alarm
  // the old rust buckets out in Palm Heights stay put until someone takes them
  for (const r of W.rustySpots) { const c = V.spawn('rusty', r.x, r.z, r.h); c.parked = true; c.keep = true; c.health = 70; }
  G.shops.spawnPersonal();
  for (let i = 0; i < 3; i++) step(0.016);
  // golden hour behind the title, then back to the saved time of day
  const realHour = G.tod.hour; G.tod.hour = 18.55; G.tod.apply(true);
  titleMenu();
  const go = () => {
    if (game.started) return;
    G.tod.hour = realHour; G.tod.apply(true); camera.fov = 62; camera.updateProjectionMatrix();
    G.audio.init(); G.radio.start(); game.started = true; game.paused = false; last = performance.now(); cam.snap = true;
    $('title').style.display = 'none'; document.body.classList.remove('intitle'); $('lookhint').style.display = '';
    big('Palmera Bay', phoneOn() ? 'Grab the red car. Your phone will buzz when there\'s work' : 'Grab the red car, then drive to the yellow marker');
    dailyBonus();
  };
  $('play').onclick = go;
  addEventListener('keydown', e => {
    if (game.started || (e.code !== 'Enter' && e.code !== 'Space')) return;
    const f = document.activeElement; if (f && f.closest && f.closest('#menu') && f.id !== 'play') return; // Enter on a menu item clicks that item
    e.preventDefault(); go();
  });
  requestAnimationFrame(frame);
};
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
})();
