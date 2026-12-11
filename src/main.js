import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { LOCATIONS, ZONES } from './config.js';
import { initMaterials, M, makeSign, G, Batcher } from './util.js';
import { S, setZone, svcDown } from './state.js';
import { buildWorld, drawZoneSign } from './world.js';
import { Particles, Smoke, Markers, Beacons, Shields, Flashes } from './fx.js';
import { Network } from './network.js';
import { Audio } from './audio.js';
import { Narrator } from './narrator.js';
import { Incidents } from './incidents.js';
import { ScenarioEngine, DEFS } from './scenarios.js';
import { HUD } from './hud.js';
import { Player } from './xr.js';
import { loadAssets, A } from './assets.js';
import { makePerson } from './people.js';
import { Ambulance, Tube, MedAGV, LabTrack, PharmaRobot, BioLab, AICore, Walkers } from './hospital.js';
import { Vitals } from './screens.js';
import { emats } from './equipment.js';

initMaterials();
(async () => {
// ---------- Renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.xr.setFoveation(1);
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xb9d3e6);
scene.fog = new THREE.Fog(0xb9d3e6, 90, 260);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 400);
const loadingEl = document.getElementById('loading');
try { await loadAssets(renderer, (p) => { if (loadingEl) loadingEl.textContent = 'Cargando modelos 3D… ' + Math.round(p * 100) + '%'; }); } catch (e) { console.warn(e); }
if (loadingEl) loadingEl.textContent = 'Construyendo el hospital…';
await new Promise((r) => setTimeout(r, 30));
if (A.env) { scene.environment = A.env; scene.environmentIntensity = 0.8; }
else { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.55; }
const hemi = new THREE.HemisphereLight(0xf2f7ff, 0x9a968e, 1.45); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff6ea, 0.7); sun.position.set(30, 60, 25); scene.add(sun);
const fill = new THREE.DirectionalLight(0xe6efff, 0.5); fill.position.set(-40, 30, -30); scene.add(fill);

// ---------- Mundo ----------
const W = buildWorld(scene);
// detalle por distancia: letreros y pantallas lejanas no se dibujan (ahorra llamadas de dibujo en el visor)
const detail = [];
scene.getObjectByName('static').children.forEach((o) => {
  const m = o.isMesh ? o.material : o.children && o.children[0] && o.children[0].material;
  if (m && m.isMeshBasicMaterial && m.map && m.name !== 'plafon') { o.updateMatrixWorld(); detail.push({ o, p: o.getWorldPosition(new THREE.Vector3()) }); }
});
let detailT = 0;
const lastCull = new THREE.Vector3(1e9, 0, 0);
const propMeshes = []; scene.traverse((m) => { if (m.isInstancedMesh && m.name.startsWith('prop:')) propMeshes.push(m); });
// utilería: solo se dibujan las copias cercanas (cada 0.3 s se reordena la lista de instancias)
for (const m of propMeshes) {
  const n = m.count, all = [], pos = [];
  for (let i = 0; i < n; i++) { const mt = new THREE.Matrix4(); m.getMatrixAt(i, mt); all.push(mt); pos.push(new THREE.Vector3().setFromMatrixPosition(mt)); }
  m.userData.inst = { all, pos };
}
const PROP_FAR = 30;
function cullProps(P) {
  for (const m of propMeshes) {
    const { all, pos } = m.userData.inst; let k = 0;
    if (P.y < 8) for (let i = 0; i < all.length; i++) if (Math.hypot(P.x - pos[i].x, P.z - pos[i].z) < PROP_FAR) m.setMatrixAt(k++, all[i]);
    m.count = k; m.visible = k > 0; m.instanceMatrix.needsUpdate = true;
  }
}
// personal fijo por zona
const staff = [];
for (const p of W.people) {
  const role = p.role || (p.outfit === 'nurse' ? 'enfermeria' : p.outfit === 'doctor' ? 'medico' : p.outfit);
  const w = makePerson(scene, role, p.x, p.z, p.yaw, { outfit: p.outfit, seated: p.seated, headset: p.headset, cap: p.cap, helmet: p.helmet, hood: p.hood, variant: p.variant });
  w._mode = p.mode || (p.seated ? 'work' : 'idle');
  staff.push(w);
}
// pacientes acostados (cama, mesa quirúrgica)
const patients = W.patients.map((p) => ({ ...p, w: makePerson(scene, 'paciente', p.x, p.z, p.yaw, { outfit: 'patient', lying: p.y }) }));
const orPatient = makePerson(scene, 'paciente', W.orPatient.x, W.orPatient.z, W.orPatient.yaw, { outfit: 'patient', lying: W.orPatient.y });
{ // sábana quirúrgica y cobijas sobre los pacientes (una sola malla)
  const bb = new Batcher();
  bb.box(0.78, 0.2, 1.35, new THREE.MeshLambertMaterial({ color: 0x3f8fb0 }), W.orPatient.x, 1.08, W.orPatient.z - 0.65);
  for (const p of patients) bb.box(0.95, 0.2, 1.25, emats().blanket, p.x - Math.sin(p.yaw) * 0.55, 0.7, p.z - Math.cos(p.yaw) * 0.55, p.yaw);
  bb.build(scene);
}
// ?propsdbg: fila de utilería al sur del edificio para revisar escala y orientación (frente hacia +z)
if (location.search.includes('propsdbg')) { const { PROPS, propInstances } = await import('./assets.js'); PROPS.forEach((n, i) => propInstances(scene, n, [[-40 + (i % 15) * 5.5, 0, i < 15 ? 31 : 26, 0, 1]])); ['enfermeria', 'medico', 'medico'].forEach((r, i) => makePerson(scene, r, 44 + i * 2, 31, 0, { variant: i - 1 })); }
// equipo intruso del escenario 3 (oculto)
W.rogue = (() => {
  const g = new THREE.Group(); g.position.set(40.6, 0, -8.1);
  const cart = new THREE.Mesh(G.box, M.darkSteel); cart.scale.set(0.6, 0.7, 0.45); cart.position.y = 0.35; g.add(cart);
  const lap = new THREE.Mesh(G.box, new THREE.MeshBasicMaterial({ color: 0xff2030 })); lap.scale.set(0.36, 0.24, 0.02); lap.position.set(0, 0.85, -0.1); lap.rotation.x = -0.25; g.add(lap);
  const s = makeSign(['EQUIPO INFECTADO · Wi-Fi invitados'], 1.5, { w: 1024, h: 128, bg: '#b00020', sizes: [56], double: true }); s.position.set(0, 1.4, 0); g.add(s);
  g.visible = false; scene.add(g); return g;
})();
W.nodes.rogue = new THREE.Vector3(40.6, 1.0, -8.1);

const audio = new Audio();
const narr = new Narrator(audio);
const fx = {
  sparks: new Particles(scene, 1200, { size: 0.05, gravity: -9.8, drag: 0.6 }),
  mist: new Particles(scene, 1400, { size: 0.12, gravity: 0, drag: 0.4 }),
  smoke: new Smoke(scene, 90), markers: new Markers(scene), shields: new Shields(scene), flashes: new Flashes(scene), audio,
};
const net = new Network(scene, W.nodes, fx);
const beacons = new Beacons(scene, W.beaconPos);
const amb = new Ambulance(scene, W), tube = new Tube(scene, W), agv = new MedAGV(scene, W), labT = new LabTrack(scene, W);
const robot = new PharmaRobot(scene, W), bio = new BioLab(scene, W, fx), ai = new AICore(scene, W, fx), walkers = new Walkers(scene);
const vitals = new Vitals(W);

S.listeners.push((type, id) => { if (type === 'zone') drawZoneSign(W, id); });
Object.keys(ZONES).forEach((id) => { setZone(id, 'ok'); drawZoneSign(W, id); });

// ---------- Contexto de escenarios ----------
const SPECIAL = { airlock: new THREE.Vector3(-48, 0, 10), autoclave: new THREE.Vector3(-48.2, 0, 25.4) };
const ROUND_TO_102 = Object.assign([[16, 13], [29.7, 13], [29.7, 9.5], [31.5, 5.4]], { delay: 3 });
const ctx = {
  W, net, fx, audio, narr, vitals, agv,
  mark(key, text, color) {
    const p = SPECIAL[key] || W.nodes[key];
    if (!p) return;
    fx.markers.add(new THREE.Vector3(p.x, 0, p.z), text, color, { scale: 0.7, short: true, labelY: 2.75 });
  },
  compromise(id) { S.compromised.add(id); S.ui.dirty = true; },
  zone: setZone,
  svcDown,
  alarm(on) { S.alarm = on; beacons.set(on); },
  screen(id, mode) { hud.screen(id, mode); },
  toast(def, entry) { hud.showToast(def, entry); },
  goto(id) { const l = typeof id === 'object' ? id : LOCATIONS.find((x) => x.id === id); if (l) player.teleportTo(l.x, l.y || 0, l.z, l.yaw, l.pitch || 0); },
  records(target, rate) { S.recTarget = target; S.recRate = rate; },
  delayed() { const p = patients.find((q) => q.zone === 'urg' && q.bay === 4) || patients.find((q) => q.zone === 'urg'); incidents.mark(p.w, 'Atención retrasada · paciente agravado'); S.kpi.safety++; },
  arrest() { const p = patients.find((q) => q.room === 102); if (p) incidents.codeBlue(p.w, 'Paciente en paro · alarma no llegó', ROUND_TO_102); },
  orCritical() { incidents.mark(orPatient, 'Paciente: alarma crítica de dosis'); S.kpi.safety++; },
  bioPressure(v) { S.bio.target = v; },
  bioTech() { incidents.bioTech(W.dyn.bioTech); },
  steam() { bio.acDoor.visible = true; bio.acDoor.rotation.y = -1.2; bio.acDoor.position.x += 0.45; incidents.steamBurst(new THREE.Vector3(W.dyn.autoclave.x, 1.1, W.dyn.autoclave.z - 0.3)); },
  agvStrike() { incidents.agvStrike(agv, [3.6, 0.35], [[-14, 0], [1.2, 0.35]]); },
  fwFlash() { W.fwLed.emissive.setHex(0x33ff66); },
  resetAll,
};
const engine = new ScenarioEngine(ctx);
const incidents = new Incidents(scene, ctx);
ctx.incidents = incidents;

function resetAll() {
  engine.stop(); incidents.reset();
  S.down.clear(); S.alarm = false; beacons.set(false);
  net.clear(); fx.markers.clear(); fx.smoke.clear(); fx.sparks.clear(); fx.mist.clear();
  S.screens = { ransom: false, nosignal: false, spoofFrio: false, aiLeak: false, aiInject: false, pumpHack: false, bioSpoof: false };
  S.divert = false; S.recTarget = 0; S.recRate = 0;
  S.bio = { pressure: -45, target: -45, door: false, leak: false, autoclave: null };
  S.frio = { temp: 4.2, shown: 4.2, target: 4.2 };
  S.pump = { rate: 12 };
  S.kpi = { downtime: 0, safety: 0, records: 0, wasteUSD: 0, urgDown: 0, farmDown: 0 };
  S.compromised.clear();
  Object.keys(ZONES).forEach((id) => setZone(id, 'ok'));
  vitals.reset(); agv.reset(); bio.reset();
  bio.acDoor.rotation.y = 0; bio.acDoor.position.x = W.dyn.autoclave.x;
  W.rogue.visible = false;
  hud.mode = { adm: 'normal', kiosk: 'normal', biomed: 'normal' }; hud.drawScreens(true); hud.hideToast();
  S.ui.dirty = true;
}

// ---------- HUD y jugador ----------
let locIdx = 0;
const actions = {
  engine,
  start: (id) => {
    audio.init(); engine.start(id);
    const v = DEFS.find((d) => d.id === id)?.view;
    const l = v && (v.loc ? LOCATIONS.find((x) => x.id === v.loc) : v);
    if (l) player.teleportTo(l.x, l.y || 0, l.z, l.yaw, l.pitch || 0);
  },
  startN: (n) => { const d = DEFS.find((x) => x.n === n); if (d) actions.start(d.id); },
  reset: () => { resetAll(); S.ui.tab = 'riesgos'; },
  go: (l) => { player.teleportTo(l.x, l.y, l.z, l.yaw, l.pitch || 0); },
  nextLocation: () => { locIdx = (locIdx + 1) % LOCATIONS.length; actions.go(LOCATIONS[locIdx]); },
  sound: () => { S.sound = !S.sound; audio.init(); audio.setEnabled(S.sound); },
  narration: () => { S.narration = !S.narration; audio.init(); if (!S.narration) narr.stop(); },
  click: () => audio.click(),
  audioInit: () => audio.init(),
  toggleDom: () => { const d = document.getElementById('panel'); d.style.display = d.style.display === 'none' ? '' : 'none'; },
};
const hud = new HUD(scene, W, actions);
const player = new Player(renderer, scene, camera, hud, actions);
resetAll();
player.teleportTo(LOCATIONS[0].x, LOCATIONS[0].y, LOCATIONS[0].z, LOCATIONS[0].yaw, LOCATIONS[0].pitch);

// ---------- DOM (modo escritorio) ----------
const dom = document.getElementById('tablet');
hud.dom = dom;
const domPointer = (e, click) => { const r = dom.getBoundingClientRect(); hud.pointer((e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height, click); };
dom.addEventListener('pointermove', (e) => domPointer(e, false));
dom.addEventListener('pointerleave', () => { hud.hover = null; S.ui.dirty = true; });
dom.addEventListener('click', (e) => { audio.init(); domPointer(e, true); });
hud.drawTablet();

const vrBtn = document.getElementById('vr'), note = document.getElementById('note');
async function setupVR() {
  let ok = false;
  try { ok = !!navigator.xr && (await navigator.xr.isSessionSupported('immersive-vr')); } catch (e) { ok = false; }
  if (!ok) { vrBtn.textContent = 'VR no disponible aquí'; vrBtn.disabled = true; note.textContent = 'Para VR abre esta página (HTTPS) en el navegador del Meta Quest 3. Aquí puedes recorrerla en modo escritorio.'; return; }
  vrBtn.textContent = 'Entrar a VR'; vrBtn.disabled = false;
  vrBtn.onclick = async () => {
    audio.init();
    const cur = renderer.xr.getSession();
    if (cur) { cur.end(); return; }
    try {
      const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'] });
      const head = camera.getWorldPosition(new THREE.Vector3());
      await renderer.xr.setSession(session);
      vrBtn.textContent = 'Salir de VR';
      player.dolly.position.set(head.x, player.dolly.position.y, head.z);
      session.addEventListener('end', () => { vrBtn.textContent = 'Entrar a VR'; });
      try { session.updateTargetFrameRate?.(72); } catch (e) { /* opcional */ }
    } catch (e) { note.textContent = 'No se pudo iniciar la sesión VR: ' + e.message; }
  };
}
setupVR();
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// ---------- Bucle principal ----------
const clock = new THREE.Clock();
const hemiBase = new THREE.Color(0xf2f7ff), hemiAlarm = new THREE.Color(0xffb0a8);
const near = (o, d) => Math.hypot(S.player.x - o.position.x, S.player.z - o.position.z) < d;
function tick(dt) {
  const sdt = dt * S.simSpeed;
  S.t += sdt;
  player.update(dt);
  engine.update(sdt);
  // indicadores
  if (S.down.size) S.kpi.downtime += sdt;
  if (S.down.has('urg') || S.down.has('ehr')) S.kpi.urgDown += sdt;
  if (S.down.has('farm')) S.kpi.farmDown += sdt;
  if (S.recTarget && S.kpi.records < S.recTarget) S.kpi.records = Math.min(S.recTarget, S.kpi.records + S.recRate * sdt);
  S.bio.pressure += (S.bio.target - S.bio.pressure) * (1 - Math.exp(-0.5 * sdt));
  S.frio.temp += (S.frio.target - S.frio.temp) * (1 - Math.exp(-0.25 * sdt));
  S.frio.shown = S.screens.spoofFrio ? 4.5 + 0.1 * Math.sin(S.t) : S.frio.temp;
  amb.update(sdt, S.t); tube.update(sdt); agv.update(sdt, S.t); labT.update(sdt); robot.update(sdt); bio.update(sdt); ai.update(sdt);
  walkers.update(sdt, S.t);
  incidents.update(sdt, S.t);
  net.update(sdt, S.t);
  vitals.update(sdt, S.player);
  fx.sparks.update(dt); fx.mist.update(dt); fx.smoke.update(dt); fx.markers.update(dt); fx.shields.update(dt); fx.flashes.update(dt);
  beacons.update(dt);
  detailT -= dt;
  if (Math.abs(S.player.x - lastCull.x) + Math.abs(S.player.z - lastCull.z) + Math.abs(S.player.y - lastCull.y) > 3) detailT = 0; // tras un teletransporte
  if (detailT <= 0) { detailT = 0.3; lastCull.copy(S.player); const P = S.player, far = P.y > 8 ? 0 : 28; for (const d of detail) d.o.visible = Math.hypot(P.x - d.p.x, P.z - d.p.z) < far; cullProps(P); }
  // personas: animación solo cerca; muy lejos (> 62 m desde el mirador, > 45 m en piso) no se dibujan
  const farP = S.player.y > 8 ? 48 : 34;
  for (const w of staff) { const dd = Math.hypot(S.player.x - w.root.position.x, S.player.z - w.root.position.z); w.root.visible = dd < farP; if (dd < 40) w.update(dt, S.t, S.alarm && !w.seated ? 'alarm' : w._mode); }
  for (const p of patients) { const dd = Math.hypot(S.player.x - p.w.root.position.x, S.player.z - p.w.root.position.z); p.w.root.visible = dd < farP; if (dd < 25) p.w.update(dt, S.t, 'idle'); }
  orPatient.update(dt, S.t, 'idle');
  if (W.rackLeds) W.rackLeds.forEach((m, i) => (m.emissiveIntensity = 1.2 + 0.6 * Math.sin(S.t * (4 + i * 1.7) + i)));
  hud.update(dt);
  hud.updateToast(dt, camera);
  audio.update(S.t);
  const a = S.alarm ? 0.35 + 0.25 * Math.sin(S.t * 6) : 0;
  hemi.color.copy(hemiBase).lerp(hemiAlarm, a);
}
renderer.setAnimationLoop(() => { tick(Math.min(clock.getDelta(), 0.05)); renderer.render(scene, camera); });
const advance = (sec) => { for (let t = 0; t < sec; t += 0.05) tick(0.05); return S.t; };
window.__sim = { A, advance, S, engine, actions, player, renderer, scene, camera, hud, LOCATIONS, W, vitals, agv };
document.getElementById('loading')?.remove();
})();
