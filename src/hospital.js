import * as THREE from 'three';
import { AGV_PATH, TUBE_Y } from './config.js';
import { G, M, P, mergeColored, rand, clamp, smooth, makeSign, emissiveMat, FONT } from './util.js';
import { S } from './state.js';
import { makePerson } from './people.js';
import * as E from './equipment.js';
import { propGroup, hasProp } from './assets.js';

// Procesos hospitalarios animados y encadenados: ambulancia → urgencias, tubo neumático → laboratorio,
// farmacia (robot dispensador) → AGV → central de enfermería, banda de muestras del laboratorio,
// esclusa y autoclave del biolaboratorio, núcleo de IA local y personas caminando.
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
const yawOf = (dx, dz) => Math.atan2(dx, dz); // frente +z local

function polyLen(pts) { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; }
function polyAt(pts, d) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= L || i === pts.length - 1) { const k = clamp(d / Math.max(L, 1e-6), 0, 1); return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, yaw: yawOf(b[0] - a[0], b[1] - a[1]) }; }
    d -= L;
  }
  const a = pts[pts.length - 1]; return { x: a[0], z: a[1], yaw: 0 };
}
export const AMB_RY = -Math.PI / 2; // orientación del modelo de ambulancia (frente hacia +z local)
const angLerp = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * k; };

// ================= Ambulancia y camilla =================
export class Ambulance {
  constructor(scene, W) {
    this.scene = scene; this.W = W;
    this.g = E.ambulanceMesh(); scene.add(this.g);
    const am = propGroup('ambulancia_sk');
    if (am) { // modelo de Sketchfab: se queda la barra de luces procedural y se oculta la carrocería simple
      this.g.children.forEach((c) => { if (!this.g.userData.lights.includes(c)) c.visible = false; });
      am.rotation.y = AMB_RY; this.g.add(am);
      this.g.userData.lights.forEach((l) => (l.position.y = 2.62));
    }
    this.str = E.stretcherMesh(); // la camilla procedural (colchón y cobija) se ve mejor con el paciente que el modelo de carro
    scene.add(this.str);
    this.patient = makePerson(scene, 'paciente', 0, 0, 0, { outfit: 'patient', lying: 0.84 });
    this.medics = [makePerson(scene, 'paramedico', 0, 0, 0, { outfit: 'paramedic' }), makePerson(scene, 'paramedico', 0, 0, 0, { outfit: 'paramedic' })];
    this.P = W.dyn.stretcherPath; this.PL = polyLen(this.P);
    this.t = 18; // arranca con la camilla entrando (se ve el flujo desde el inicio)
    this.period = 96;
  }
  pose(x, z, yaw) { this.g.position.set(x, 0, z); this.g.rotation.y = yaw; }
  update(dt, t) {
    const A = this.W.dyn.ambulance;
    this.t = (this.t + dt) % this.period;
    const T = this.t;
    const lights = this.g.userData.lightMats, blink = Math.sin(t * 12) > 0;
    lights[0].color.setHex(blink ? 0xff2020 : 0x400000); lights[1].color.setHex(blink ? 0x102040 : 0x2060ff);
    this.W.dyn.divertSign.visible = !!S.divert;
    let sVis = false, sx = 0, sz = 0, syaw = 0, medicMode = 'idle';
    if (S.divert) {
      // urgencias en desvío: la ambulancia pasa de largo hacia otro hospital
      const k = (T / 30) % 1;
      this.pose(85 - 170 * k, A.road + 1.8, -Math.PI / 2);
    } else if (T < 10) { const k = smooth(T / 10); this.pose(84 - (84 - A.x) * k, A.road + 1.8, -Math.PI / 2); }
    else if (T < 17) {
      const k = smooth((T - 10) / 7);
      this.pose(A.x, A.road + 1.8 + (A.bayZ - A.road - 1.8) * k, angLerp(-Math.PI / 2, Math.PI, Math.min(1, k * 1.6)));
    } else if (T < 70) {
      this.pose(A.x, A.bayZ, Math.PI);
      sVis = true;
      if (T < 20) { const r = this.P[0]; sx = r[0]; sz = r[1] - 1.0 * (1 - (T - 17) / 3); syaw = 0; medicMode = 'walk'; }
      else if (T < 35) { const p = polyAt(this.P, this.PL * smooth((T - 20) / 15)); sx = p.x; sz = p.z; syaw = p.yaw; medicMode = 'walk'; }
      else if (T < 58) { const p = polyAt(this.P, this.PL); sx = p.x; sz = p.z; syaw = Math.PI / 2; medicMode = 'work'; }
      else { const p = polyAt(this.P, this.PL * (1 - smooth((T - 58) / 12))); sx = p.x; sz = p.z; syaw = p.yaw + Math.PI; medicMode = 'walk'; }
    } else if (T < 78) {
      const k = smooth((T - 70) / 8);
      this.pose(A.x, A.bayZ + (A.road + 1.8 - A.bayZ) * k, angLerp(Math.PI, Math.PI / 2 + 0.0, k));
    } else { const k = smooth((T - 78) / 18); this.pose(A.x - (A.x + 85) * k, A.road + 1.8, -Math.PI / 2); }
    this.str.visible = sVis; this.patient.root.visible = sVis && T < 58;
    this.medics.forEach((m) => (m.root.visible = sVis));
    if (sVis) {
      this.str.position.set(sx, 0, sz); this.str.rotation.y = syaw;
      if (this.patient.root.visible) { this.patient.root.position.set(sx + Math.sin(syaw) * 0.85, 0.84, sz + Math.cos(syaw) * 0.85); this.patient.root.rotation.y = syaw; }
      const fx = Math.sin(syaw), fz = Math.cos(syaw), rx = Math.cos(syaw), rz = -Math.sin(syaw);
      const off = medicMode === 'work' ? [[-0.9, 0.2, Math.PI / 2], [0.9, -0.3, -Math.PI / 2]] : [[0, -1.45, 0], [0.75, 0.6, 0]];
      this.medics.forEach((m, i) => {
        const o = off[i];
        m.root.position.set(sx + rx * o[0] + fx * o[1], 0, sz + rz * o[0] + fz * o[1]);
        m.root.rotation.y = medicMode === 'work' ? syaw + o[2] : syaw;
        m.yaw = m.root.rotation.y;
        m.update(dt, t, medicMode);
      });
      this.patient.update(dt, t, 'idle');
    }
  }
}

// ================= Tubo neumático =================
export class Tube {
  constructor(scene, W) {
    this.routes = W.dyn.tubeRoutes.map((pts) => { const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1])); return { pts, cum, len: cum[cum.length - 1] }; });
    const geo = new THREE.CylinderGeometry(0.05, 0.05, 0.32, 10);
    this.caps = [0, 1, 2, 3].map((i) => {
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: [0xe53935, 0x1e88e5, 0xfdd835, 0x43a047][i], roughness: 0.4 }));
      scene.add(m);
      return { m, r: this.routes[i % 2], d: -i * 9, speed: 5.5 };
    });
  }
  update(dt) {
    for (const c of this.caps) {
      c.d += c.speed * dt;
      if (c.d > c.r.len + 6) c.d = -rand(4, 14);
      const d = clamp(c.d, 0, c.r.len);
      c.m.visible = c.d > 0 && c.d < c.r.len;
      const { pts, cum } = c.r;
      let i = 1; while (i < cum.length - 1 && cum[i] < d) i++;
      const k = (d - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]);
      c.m.position.lerpVectors(pts[i - 1], pts[i], k);
      _v.subVectors(pts[i], pts[i - 1]).normalize();
      c.m.quaternion.setFromUnitVectors(_v2.set(0, 1, 0), _v);
    }
  }
}

// ================= AGV de medicamentos =================
export class MedAGV {
  constructor(scene, W) {
    const g = new THREE.Group();
    const parts = [[P.box(0.62, 0.3, 0.55, 0, 0.22, 0.45), 0xf1f3f4], [P.box(0.64, 0.06, 0.57, 0, 0.4, 0.45), 0xef7d22], [P.cyl(0.06, 0.08, 0, 0.47, 0.6), 0x2b3035],
      [P.box(0.6, 1.0, 0.75, 0, 0.62, -0.25), 0x2563a8], [P.box(0.62, 0.04, 0.77, 0, 1.14, -0.25), 0xf1f3f4]];
    for (let l = 0; l < 3; l++) parts.push([P.box(0.5, 0.12, 0.02, 0, 0.32 + l * 0.3, 0.13), 0xf6e6c8]);
    g.add(new THREE.Mesh(mergeColored(parts), M.vc));
    this.light = new THREE.Mesh(G.box, new THREE.MeshBasicMaterial({ color: 0x33ff66 })); this.light.position.set(0, 0.5, 0.74); this.light.scale.set(0.3, 0.05, 0.02); g.add(this.light);
    const s = makeSign(['AGV · Medicamentos'], 0.6, { w: 512, h: 96, bg: '#2e9d6a', sizes: [44], double: true }); s.position.set(0.32, 0.62, -0.25); s.rotation.y = Math.PI / 2; g.add(s);
    scene.add(g); this.g = g;
    this.path = AGV_PATH; this.L = polyLen(this.path);
    this.d = 0; this.dir = 1; this.wait = 4; this.yaw = 0; this.speed = 1.1;
    this.hijack = null; this.crashed = false;
  }
  reset() { this.d = 0; this.dir = 1; this.wait = 4; this.hijack = null; this.crashed = false; this.light.material.color.setHex(0x33ff66); }
  // ataque: ruta maliciosa a velocidad alta hacia un punto (lo usa incidents.js)
  hijackTo(pts, speed, onEnd) { const p = this.g.position; this.hijack = { pts: [[p.x, p.z], ...pts], d: 0, L: 0, speed, onEnd }; this.hijack.L = polyLen(this.hijack.pts); this.light.material.color.setHex(0xff2020); }
  update(dt, t) {
    const g = this.g;
    if (this.hijack) {
      const h = this.hijack;
      if (!this.crashed) {
        h.d += h.speed * dt;
        const p = polyAt(h.pts, Math.min(h.d, h.L));
        g.position.set(p.x, 0, p.z); this.yaw = angLerp(this.yaw, p.yaw, 1 - Math.exp(-10 * dt)); g.rotation.y = this.yaw;
        if (h.d >= h.L) { this.crashed = true; h.onEnd?.(); }
      }
      this.light.visible = Math.sin(t * 14) > 0;
      return;
    }
    if (S.down.has('farm')) { this.light.material.color.setHex(0xffb020); return; }
    this.light.material.color.setHex(0x33ff66);
    if (this.wait > 0) { this.wait -= dt; return; }
    this.d += this.dir * this.speed * dt;
    if (this.d >= this.L) { this.d = this.L; this.dir = -1; this.wait = 7; }
    if (this.d <= 0) { this.d = 0; this.dir = 1; this.wait = 7; }
    const p = polyAt(this.path, this.d);
    g.position.set(p.x, 0, p.z);
    const target = this.dir > 0 ? p.yaw : p.yaw + Math.PI;
    this.yaw = angLerp(this.yaw, target, 1 - Math.exp(-6 * dt));
    g.rotation.y = this.yaw;
  }
}

// ================= Laboratorio: banda de muestras =================
export class LabTrack {
  constructor(scene, W) {
    const T = W.dyn.labTrack; this.T = T;
    const e = E.emats();
    // pista (estadio) como cinta
    const pts = []; const N = 120;
    for (let i = 0; i < N; i++) pts.push(this.at(i / N));
    const pos = [], idx = [];
    pts.forEach((p, i) => { const q = pts[(i + 1) % N]; const dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz); const nx = -dz / l * 0.07, nz = dx / l * 0.07; pos.push(p.x + nx, 0.95, p.z + nz, p.x - nx, 0.95, p.z - nz); });
    for (let i = 0; i < N; i++) { const a = i * 2, b = ((i + 1) % N) * 2; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x3a3f44, roughness: 0.6, side: THREE.DoubleSide })));
    this.n = 34;
    this.puck = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 10), new THREE.MeshStandardMaterial({ color: 0x2a2d31 }), this.n);
    this.tube = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.008, 0.008, 0.1, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }), this.n);
    this.cap = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.01, 0.01, 0.02, 6), new THREE.MeshStandardMaterial({ color: 0xffffff }), this.n);
    const c = new THREE.Color(), caps = [0xd32f2f, 0x7b1fa2, 0x1976d2, 0xfbc02d, 0x388e3c];
    for (let i = 0; i < this.n; i++) this.cap.setColorAt(i, c.setHex(caps[i % caps.length]));
    scene.add(this.puck, this.tube, this.cap);
    this.u = 0; this.dummy = new THREE.Object3D();
  }
  at(u) {
    const T = this.T, L1 = 2 * (T.rx - T.rz), arc = Math.PI * T.rz, P = 2 * L1 + 2 * arc; let s = ((u % 1) + 1) % 1 * P;
    const xs = T.rx - T.rz;
    if (s < L1) return { x: T.cx - xs + s, z: T.cz + T.rz };
    s -= L1; if (s < arc) { const a = s / T.rz; return { x: T.cx + xs + Math.sin(a) * T.rz, z: T.cz + Math.cos(a) * T.rz }; }
    s -= arc; if (s < L1) return { x: T.cx + xs - s, z: T.cz - T.rz };
    s -= L1; const a = s / T.rz; return { x: T.cx - xs - Math.sin(a) * T.rz, z: T.cz - Math.cos(a) * T.rz };
  }
  update(dt) {
    if (!S.down.has('lab')) this.u += dt * 0.018;
    const d = this.dummy;
    for (let i = 0; i < this.n; i++) {
      const p = this.at(this.u + i / this.n);
      d.position.set(p.x, 0.975, p.z); d.updateMatrix(); this.puck.setMatrixAt(i, d.matrix);
      d.position.y = 1.04; d.updateMatrix(); this.tube.setMatrixAt(i, d.matrix);
      d.position.y = 1.1; d.updateMatrix(); this.cap.setMatrixAt(i, d.matrix);
    }
    this.puck.instanceMatrix.needsUpdate = this.tube.instanceMatrix.needsUpdate = this.cap.instanceMatrix.needsUpdate = true;
  }
}

// ================= Farmacia: robot dispensador (pórtico) =================
export class PharmaRobot {
  constructor(scene, W) {
    const RB = W.dyn.robot, e = E.emats(); this.RB = RB;
    const zc = (RB.z0 + RB.z1) / 2, H = 2.45;
    const g = new THREE.Group(); scene.add(g);
    const add = (geo, mat, x, y, z, sx, sy, sz, parent = g) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.scale.set(sx, sy, sz); parent.add(o); return o; };
    for (const z of [RB.z0 + 0.05, RB.z1 - 0.05]) add(G.box, e.steelBlue, (RB.x0 + RB.x1) / 2, H, z, RB.x1 - RB.x0, 0.1, 0.1);
    this.bridge = new THREE.Group(); g.add(this.bridge); this.bridge.position.set(RB.x0 + 1, 0, 0);
    add(G.box, e.orange, 0, H - 0.06, zc, 0.16, 0.14, RB.z1 - RB.z0 - 0.1, this.bridge);
    add(G.box, e.steelBlue, 0, H / 2, zc, 0.08, H, 0.08, this.bridge);
    this.car = new THREE.Group(); this.bridge.add(this.car);
    add(G.box, e.dark, 0, 0, 0, 0.3, 0.22, 0.4, this.car);
    this.grip = add(G.box, e.orange, 0, 0, 0, 0.22, 0.05, 0.3, this.car);
    this.item = add(G.box, e.box3, 0, 0.09, 0, 0.18, 0.12, 0.3, this.car);
    this.car.position.set(0, 1.2, zc); this.zc = zc;
    this.t = 0; this.seq = null;
  }
  update(dt) {
    if (S.down.has('farm')) return;
    this.t += dt;
    const RB = this.RB, cyc = 5.0, k = (this.t % cyc) / cyc;
    if (!this.seq || k < this.lastK) this.seq = { x: rand(RB.x0 + 0.8, RB.x1 - 1.5), y: 0.4 + ((Math.random() * 7) | 0) * 0.32, side: Math.random() < 0.5 ? -1 : 1 };
    this.lastK = k;
    const q = this.seq, outX = RB.x1 - 0.5;
    let x, y, z, has;
    if (k < 0.3) { const a = smooth(k / 0.3); x = outX + (q.x - outX) * a; y = 1.2 + (q.y - 1.2) * a; z = this.zc; has = false; }
    else if (k < 0.45) { const a = Math.sin(((k - 0.3) / 0.15) * Math.PI); x = q.x; y = q.y; z = this.zc + q.side * 2.0 * a; has = k > 0.375; }
    else { const a = smooth((k - 0.45) / 0.45); x = q.x + (outX - q.x) * a; y = q.y + (1.2 - q.y) * a; z = this.zc; has = k < 0.92; }
    this.bridge.position.x = x; this.car.position.set(0, y, z); this.item.visible = has;
  }
}

// ================= Biolaboratorio: esclusa, autoclave y flujo de aire =================
export class BioLab {
  constructor(scene, W, fx) {
    this.fx = fx; this.W = W;
    const e = E.emats();
    this.doors = W.dyn.airlock.map((a) => {
      const g = new THREE.Group(); g.position.set(a.x, 0, a.z); scene.add(g);
      const leaf = new THREE.Mesh(G.box, e.white); leaf.scale.set(1.3, 2.15, 0.06); leaf.position.y = 1.08; g.add(leaf);
      const win = new THREE.Mesh(G.box, e.glass); win.scale.set(0.5, 0.5, 0.07); win.position.set(0, 1.45, 0); g.add(win);
      return { g, x: a.x, open: 0 };
    });
    const ac = W.dyn.autoclave;
    this.acDoor = new THREE.Mesh(G.box, e.steel); this.acDoor.scale.set(1.0, 1.4, 0.08); this.acDoor.position.set(ac.x, 1.0, ac.z - 0.04); scene.add(this.acDoor);
    this.acDoorIdle = !hasProp('autoclave_puerta_m'); this.acDoor.visible = this.acDoorIdle; // el modelo de Meshy ya trae su puerta
    this.acPos = new THREE.Vector3(ac.x, 1.0, ac.z - 0.3);
    this.t = 0;
  }
  update(dt) {
    this.t += dt;
    const want = S.bio.door ? 1 : 0;
    for (const d of this.doors) { d.open += (want - d.open) * (1 - Math.exp(-3 * dt)); d.g.position.x = d.x + d.open * 1.25; }
    // flujo de aire en la esclusa: hacia adentro (normal) o hacia afuera (presión invertida)
    if (Math.random() < dt * 8) {
      const out = S.bio.pressure > 0;
      const p = _v.set(-48 + rand(-0.5, 0.5), rand(0.4, 2), out ? 11.6 : 7.4);
      this.fx.mist.emit(p, 1, out ? new THREE.Color(0.9, 0.35, 0.25) : new THREE.Color(0.25, 0.55, 0.9), 1.0, 0.15, new THREE.Vector3(0, 0, out ? -1.3 : 1.3), 2.2);
    }
    if (S.bio.leak && Math.random() < dt * 30) {
      this.fx.mist.emit(_v.set(-48 + rand(-0.6, 0.6), rand(0.3, 2.2), 9 + rand(-1, 1)), 2, new THREE.Color(0.85, 0.85, 0.55), 1.4, 0.5, new THREE.Vector3(0, 0.1, -1.2), 3);
    }
  }
  reset() { for (const d of this.doors) { d.open = 0; d.g.position.x = d.x; } this.acDoor.visible = this.acDoorIdle; }
}

// ================= IA local: núcleo holográfico y agentes =================
export class AICore {
  constructor(scene, W, fx) {
    const a = W.dyn.ai; this.W = W; this.fx = fx;
    this.g = new THREE.Group(); this.g.position.set(a.x, 1.7, a.z); scene.add(this.g);
    const holo = (c, o = 0.5) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    this.mats = [holo(0x38e1ff, 0.55), holo(0x38e1ff, 0.25), holo(0x7cf3ff, 0.8)];
    this.shell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 1), this.mats[0]); this.shell.material.wireframe = true; this.g.add(this.shell);
    this.inner = new THREE.Mesh(new THREE.SphereGeometry(0.38, 20, 14), this.mats[1]); this.g.add(this.inner);
    this.rings = [0, 1].map((i) => { const r = new THREE.Mesh(new THREE.TorusGeometry(1.0 + i * 0.25, 0.012, 6, 64), this.mats[2]); r.rotation.x = Math.PI / 2 + i * 0.5; this.g.add(r); return r; });
    // agentes (externo: pacientes / interno: personal) y herramientas conectadas
    this.agents = [[-43, -8, 'Agente externo', 'Pacientes'], [-35, -8, 'Agente interno', 'Personal']].map(([x, z, t1, t2]) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
      const m = holo(0x7cf3ff, 0.55);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 10), m); head.position.y = 1.65; g.add(head);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 0.6, 14, 1, true), m); body.position.y = 1.25; g.add(body);
      const base = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.02, 6, 32), m); base.rotation.x = Math.PI / 2; base.position.y = 0.95; g.add(base);
      sbStand(g);
      const s = makeSign([t1, t2], 1.1, { w: 768, h: 220, bg: '#0f3b5f', sizes: [74, 52], double: true }); s.position.y = 2.15; g.add(s);
      return { g, m };
    });
    this.tools = [[-44, -12.6, 'EHR'], [-39, -12.9, 'Citas'], [-34, -12.6, 'Farmacia']].map(([x, z, t]) => {
      const m = holo(0x52b788, 0.4);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.05), m); b.position.set(x, 1.9, z); scene.add(b);
      const s = makeSign(['Herramienta: ' + t], 1.0, { w: 768, h: 120, bg: '#14532d', sizes: [56], double: true }); s.position.set(x, 2.35, z); scene.add(s);
      return { b, m, p: new THREE.Vector3(x, 1.9, z) };
    });
    this.t = 0;
  }
  update(dt) {
    this.t += dt;
    const bad = !!S.screens.aiLeak;
    const col = bad ? 0xff3b3b : 0x38e1ff;
    this.mats[0].color.setHex(col); this.mats[1].color.setHex(col); this.mats[2].color.setHex(bad ? 0xff8080 : 0x7cf3ff);
    this.shell.rotation.y += dt * (bad ? 1.8 : 0.5); this.shell.rotation.x += dt * 0.2;
    this.rings[0].rotation.z += dt * 0.8; this.rings[1].rotation.z -= dt * 0.6;
    this.inner.scale.setScalar(1 + 0.12 * Math.sin(this.t * (bad ? 9 : 3)));
    this.agents[0].m.color.setHex(S.screens.aiInject ? 0xff3b3b : 0x7cf3ff);
    this.tools[0].m.color.setHex(bad ? 0xff3b3b : 0x52b788);
    // flujo de datos núcleo ↔ herramientas
    if (Math.random() < dt * 6) {
      const tl = this.tools[(Math.random() * 3) | 0];
      _v.copy(this.g.position); _v2.subVectors(tl.p, _v).multiplyScalar(0.9);
      this.fx.mist.emit(_v, 1, bad ? new THREE.Color(1, 0.3, 0.3) : new THREE.Color(0.3, 0.9, 1), 1, 0.02, _v2, 1.0);
    }
    if (bad && Math.random() < dt * 40) {
      // exfiltración: expedientes saliendo hacia el muro oeste (rumbo a Internet)
      _v.set(-44 + rand(-0.3, 0.3), 1.9 + rand(-0.2, 0.2), -12.4);
      this.fx.mist.emit(_v, 1, new THREE.Color(1, 0.25, 0.25), 1, 0.05, _v2.set(-6, 0.4, 2.2), 1.2);
    }
    this.W.dyn.gpuMat.emissive.setHex(bad ? 0xff3b3b : 0x38e1ff);
    this.W.dyn.gpuMat.emissiveIntensity = 0.5 + 0.3 * Math.sin(this.t * 7);
  }
}
function sbStand(g) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.45, 0.9, 20), E.emats().dark); m.position.y = 0.45; g.add(m); }

// ================= Personas que caminan por los pasillos =================
export class Walkers {
  constructor(scene) {
    const list = [
      { outfit: 'doctor', a: [-50, -1.3], b: [44, -1.3], sp: 1.25 },
      { outfit: 'nurse', a: [40, 1.3], b: [-34, 1.3], sp: 1.1 },
      { outfit: 'visitor', a: [60, -0.9], b: [22, -0.9], sp: 0.95 },
      { outfit: 'porter', a: [-6, 13], b: [-6, 4], sp: 1.0 },
      { outfit: 'nurse', a: [22, 13], b: [60, 13], sp: 1.05 },
    ];
    this.w = list.map((o, i) => ({ ...o, k: i * 0.31, dir: 1, p: makePerson(scene, o.outfit === 'nurse' ? 'enfermeria' : o.outfit === 'doctor' ? 'medico' : 'caminante', o.a[0], o.a[1], 0, { outfit: o.outfit, variant: i }) }));
  }
  update(dt, t) {
    for (const w of this.w) {
      const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
      w.k += (w.dir * w.sp * dt * S.simSpeed) / L;
      if (w.k > 1) { w.k = 1; w.dir = -1; } if (w.k < 0) { w.k = 0; w.dir = 1; }
      const x = w.a[0] + (w.b[0] - w.a[0]) * w.k, z = w.a[1] + (w.b[1] - w.a[1]) * w.k;
      w.p.root.position.set(x, 0, z);
      const yaw = yawOf((w.b[0] - w.a[0]) * w.dir, (w.b[1] - w.a[1]) * w.dir);
      w.p.yaw = w.p.root.rotation.y = angLerp(w.p.root.rotation.y, yaw, 1 - Math.exp(-8 * dt));
      w.p.update(dt, t, 'walk');
    }
  }
}
