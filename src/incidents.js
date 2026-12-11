import * as THREE from 'three';
import { makePerson } from './people.js';
import { S } from './state.js';

// Incidentes de seguridad física (sin gore) causados por ciberataques:
//  - fuga de vapor/aerosol en el autoclave del biolab que derriba a un técnico (escenario 4)
//  - AGV secuestrado que golpea a un camillero en el pasillo (escenario 5)
//  - paciente en paro sin que la central lo vea, y alarma crítica en quirófano (escenarios 3 y 6)
const smooth = (k) => k * k * (3 - 2 * k);
const _v = new THREE.Vector3();

export class Incidents {
  constructor(scene, ctx) {
    this.scene = scene; this.ctx = ctx;
    this.people = []; this.fxObjs = []; this.runs = [];
    this.ballGeo = new THREE.SphereGeometry(1, 20, 14);
    this.ringGeo = new THREE.RingGeometry(0.8, 1, 48);
  }
  spawn(role, x, z, yaw, opts) { const w = makePerson(this.scene, role, x, z, yaw, opts); w._mode = 'idle'; this.people.push(w); return w; }

  injured(w, text, stopSvc) {
    const c = this.ctx;
    c.alarm(true);
    c.fx.markers.add(w.root.position, text, '#ff3030', { follow: w.root, scale: 0.9, labelY: 2.6 });
    S.kpi.safety++;
    if (stopSvc) c.svcDown(stopSvc, 'Lesionado');
  }
  // ---------- biolab: técnico junto al autoclave ----------
  bioTech(p) { if (!this.tech) this.tech = this.spawn('biolab', p.x, p.z, p.yaw, { outfit: 'biosuit', hood: true }); this.tech._mode = 'work'; return this.tech; }
  steamBurst(at) {
    this.explode(at, [[0xffffff, 0.9, 1.4], [0xe8eef0, 0.75, 2.4], [0xc9d3d6, 0.5, 3.2]], 0xe8f4ff);
    this.ctx.narr?.sfx('vapor');
    this.ctx.audio.crash(at);
    for (let i = 0; i < 14; i++) this.ctx.fx.smoke.emit(_v.set(at.x + (Math.random() - 0.5) * 3, at.y + Math.random() * 1.5, at.z - Math.random() * 2), 0xdfe6ea, 2.6, 8, 0.7);
    this.steaming = at.clone();
    if (this.tech) { const w = this.tech; setTimeout(() => { if (this.tech !== w) return; w.knockdown(at.x, at.z, 1.4, 0.6, 0.25); this.injured(w, 'Técnico de biolab lesionado', 'bio'); }, 150); }
  }
  // ---------- AGV contra camillero ----------
  agvStrike(agv, porterAt, route) {
    const w = this.spawn('camillero', porterAt[0], porterAt[1], -Math.PI / 2, { outfit: 'porter' });
    w._mode = 'walk'; w._walk = { from: porterAt, dx: -0.35 };
    agv.hijackTo(route, 3.2, () => {
      this.ctx.narr?.sfx('golpe'); this.ctx.audio.thump(agv.g.position);
      this.ctx.fx.sparks.emit(_v.set(agv.g.position.x, 0.8, agv.g.position.z), 30, new THREE.Color(1, 0.8, 0.4), 3, 1.2, null, 0.5);
      w._walk = null; w.knockdown(agv.g.position.x, agv.g.position.z, 1.6, 0.55, 0.2);
      this.injured(w, 'Camillero golpeado por AGV', 'farm');
    });
    return w;
  }
  // ---------- paciente en paro (la central no lo ve) y respuesta tardía ----------
  codeBlue(patient, text, runFrom) {
    this.ctx.fx.markers.add(patient.root.position, text, '#ff3030', { scale: 0.8, labelY: 2.5 });
    S.kpi.safety++;
    if (runFrom) {
      const n = this.spawn('enfermeria', runFrom[0][0], runFrom[0][1], 0, { outfit: 'nurse' });
      this.runs.push({ w: n, pts: runFrom, d: 0, delay: runFrom.delay || 0 });
    }
  }
  mark(person, text) { this.ctx.fx.markers.add(person.root.position, text, '#ff3030', { scale: 0.8, labelY: 2.5 }); }

  explode(at, layers = [[0xfff2a0, 1.0, 1.6], [0xff9a1a, 0.9, 2.6], [0xff3a0a, 0.6, 3.6]], flash = 0xfff6d0) {
    const mk = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const parts = [];
    layers.forEach(([col, op, r], i) => {
      const m = new THREE.Mesh(this.ballGeo, mk(col, op)); m.position.copy(at); m.position.y += 0.3 * i; m.scale.setScalar(0.2);
      this.scene.add(m); parts.push({ m, kind: 'ball', r, op, d: 0.35 + i * 0.12 });
    });
    const ring = new THREE.Mesh(this.ringGeo, mk(0xffffff, 0.6)); ring.rotation.x = -Math.PI / 2; ring.position.set(at.x, 0.05, at.z); ring.scale.setScalar(0.5);
    this.scene.add(ring); parts.push({ m: ring, kind: 'ring', r: 6, op: 0.6, d: 0.7 });
    const fl = new THREE.Sprite(new THREE.SpriteMaterial({ color: flash, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    fl.position.copy(at); fl.scale.setScalar(6); this.scene.add(fl); parts.push({ m: fl, kind: 'flash', op: 1, d: 0.3 });
    this.fxObjs.push({ t: 0, parts });
  }

  update(dt, t) {
    for (const w of this.people) {
      if (w._walk && !w.down) { w.root.position.x += w._walk.dx * dt; w.update(dt, t, 'walk'); }
      else w.update(dt, t, w._mode || 'idle');
    }
    for (const r of this.runs) {
      if (r.done) continue;
      if (r.delay > 0) { r.delay -= dt; r.w.update(dt, t, 'idle'); continue; }
      r.d += 3.0 * dt;
      let d = r.d, i = 1;
      for (; i < r.pts.length; i++) { const L = Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]); if (d <= L) break; d -= L; }
      if (i >= r.pts.length) { r.done = true; r.w.update(dt, t, 'work'); continue; }
      const a = r.pts[i - 1], b = r.pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = d / L;
      r.w.root.position.set(a[0] + (b[0] - a[0]) * k, 0, a[1] + (b[1] - a[1]) * k);
      r.w.yaw = r.w.root.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]);
      r.w.update(dt, t, 'run');
    }
    for (const r of this.runs) if (r.done) r.w.update(dt, t, 'work');
    for (const e of this.fxObjs) {
      e.t += dt;
      for (const p of e.parts) {
        const k = Math.min(1, e.t / p.d);
        if (p.kind === 'ball') { p.m.scale.setScalar(0.2 + p.r * (1 - (1 - k) * (1 - k))); p.m.position.y += dt * 0.8; p.m.material.opacity = p.op * Math.max(0, 1 - e.t / (p.d * 3.2)); }
        else if (p.kind === 'ring') { p.m.scale.setScalar(0.5 + p.r * k); p.m.material.opacity = p.op * (1 - k); }
        else if (p.kind === 'flash') p.m.material.opacity = p.op * (1 - k);
      }
      if (e.t > 3) { e.parts.forEach((p) => { this.scene.remove(p.m); p.m.material.dispose(); }); e.done = true; }
    }
    this.fxObjs = this.fxObjs.filter((e) => !e.done);
    if (this.steaming) {
      this.steamT = (this.steamT || 0) - dt;
      if (this.steamT <= 0) { this.steamT = 0.25; const b = this.steaming; this.ctx.fx.smoke.emit(_v.set(b.x + (Math.random() - 0.5) * 1.5, b.y + 0.3, b.z - 0.3), 0xe8eef0, 1.8, 6, 0.9); }
    }
  }
  reset() {
    for (const w of this.people) this.scene.remove(w.root);
    this.people = []; this.runs = []; this.tech = null; this.steaming = null;
    for (const e of this.fxObjs) e.parts.forEach((p) => this.scene.remove(p.m));
    this.fxObjs = [];
  }
}
