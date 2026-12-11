import * as THREE from 'three';
import { makeCanvas, canvasTex, FONT, roundRect } from './util.js';
import { B } from './config.js';
import { S } from './state.js';
import { drawRansom } from './screens.js';

// Red del hospital por niveles (modelo Purdue adaptado a salud, IEC 62443 / IEC 80001-1).
// Los paquetes viajan por charolas bajo el plafón (2.95 m) siguiendo el pasillo principal.
const H = 2.95;
export const NODE_INFO = {
  inet: ['Internet / atacante', 'Externo', '#ff6b6b'],
  vendor: ['Proveedor remoto', 'Externo', '#ff9f43'],
  adm: ['PC de Admisión', 'N4 · IT', '#4cc9f0'],
  kiosk: ['Kiosco asistente IA', 'N4 · IT', '#4cc9f0'],
  mail: ['Correo / AD', 'N4-5 · IT', '#4cc9f0'],
  ia: ['Núcleo de IA local', 'N4 · IT', '#4cc9f0'],
  guest: ['Wi-Fi de invitados', 'N4 · IT', '#b388ff'],
  fw: ['Firewall / DMZ', 'N3.5 · DMZ', '#ffd166'],
  ehr: ['EHR · PACS · LIS', 'N3 · Clínico', '#52b788'],
  dev: ['Servidor de dispositivos', 'N3 · Clínico', '#52b788'],
  farmsrv: ['Farmacia y flota AGV', 'N3 · Operación', '#52b788'],
  bms: ['SCADA BMS', 'N3 · Operación', '#52b788'],
  lis: ['Estación LIS', 'N2 · Clínico', '#52b788'],
  central: ['Central de monitoreo', 'N2 · Supervisión', '#52b788'],
  biomed: ['Estación biomédica', 'N2 · Ingeniería', '#52b788'],
  tel: ['AP de telemetría', 'N2 · Dispositivos', '#b388ff'],
  plc_bio: ['PLC HVAC / autoclave', 'N1 · Control', '#ff9f1c'],
  disp: ['Robot dispensador', 'N1 · Control', '#ff9f1c'],
  bomba: ['Bomba de infusión', 'N1 · Dispositivo', '#ff9f1c'],
  frio: ['Sensores cámara fría', 'N0 · Campo', '#ff9f1c'],
  monitors: ['Monitores de cama', 'N0 · Dispositivos', '#ff9f1c'],
};
export const LEVELS = [
  ['Externo', ['inet', 'vendor']],
  ['N4-5 IT', ['adm', 'kiosk', 'mail', 'ia', 'guest']],
  ['N3.5 DMZ', ['fw']],
  ['N3 Operación', ['ehr', 'dev', 'farmsrv', 'bms']],
  ['N2 Supervisión', ['lis', 'central', 'biomed', 'tel']],
  ['N1/N0 Campo', ['plc_bio', 'disp', 'bomba', 'frio', 'monitors']],
];
export const LINKS = [['inet', 'fw'], ['vendor', 'fw'], ['adm', 'mail'], ['mail', 'fw'], ['kiosk', 'ia'], ['ia', 'ehr'], ['guest', 'fw'], ['guest', 'tel'],
  ['fw', 'ehr'], ['fw', 'dev'], ['fw', 'farmsrv'], ['fw', 'bms'], ['ehr', 'lis'], ['ehr', 'central'], ['dev', 'biomed'], ['central', 'tel'], ['tel', 'monitors'],
  ['bms', 'plc_bio'], ['bms', 'frio'], ['farmsrv', 'disp'], ['dev', 'bomba']];
const OUTSIDE = new Set(['inet', 'vendor']);
const WIRELESS = new Set(['guest>tel', 'tel>guest', 'tel>monitors', 'monitors>tel']);
const inside = (p) => p.x > B.x0 && p.x < B.x1 && p.z > B.z0 && p.z < B.z1;

function nodeLabel(id) {
  const [name, lvl, col] = NODE_INFO[id];
  const c = makeCanvas(512, 150), ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(8,18,28,0.88)'; roundRect(ctx, 4, 4, 504, 142, 18); ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = 6; roundRect(ctx, 4, 4, 504, 142, 18); ctx.stroke();
  ctx.fillStyle = col; ctx.font = `800 36px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(lvl, 256, 48);
  ctx.fillStyle = '#fff'; let fs = 36; ctx.font = `600 ${fs}px ${FONT}`;
  while (fs > 20 && ctx.measureText(name).width > 480) { fs -= 2; ctx.font = `600 ${fs}px ${FONT}`; }
  ctx.fillText(name, 256, 104);
  return canvasTex(c);
}

export class Network {
  constructor(scene, nodes, fx) {
    this.scene = scene; this.nodes = nodes; this.fx = fx;
    this.max = 400;
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 10, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), this.max);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < this.max; i++) this.mesh.setColorAt(i, new THREE.Color(0xffffff));
    this.mesh.count = 0;
    scene.add(this.mesh);
    this.packets = []; this.streams = [];
    this.overlay = new THREE.Group(); this.overlay.visible = false;
    const lineMat = new THREE.LineBasicMaterial({ color: 0x38e1ff, transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false });
    for (const [a, b] of LINKS) this.overlay.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(this.path([a, b])), lineMat));
    for (const id in NODE_INFO) {
      const p = nodes[id]; if (!p) continue;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: nodeLabel(id), transparent: true, depthTest: false, toneMapped: false }));
      sp.scale.set(OUTSIDE.has(id) ? 6 : 1.9, OUTSIDE.has(id) ? 1.75 : 0.56, 1);
      sp.position.set(p.x, p.y + (OUTSIDE.has(id) ? 2.2 : 0.75), p.z); sp.renderOrder = 9;
      this.overlay.add(sp);
      const dot = new THREE.Mesh(new THREE.SphereGeometry(OUTSIDE.has(id) ? 0.8 : 0.16, 12, 8), new THREE.MeshBasicMaterial({ color: NODE_INFO[id][2], toneMapped: false }));
      dot.position.copy(p); this.overlay.add(dot);
    }
    scene.add(this.overlay);
    // nube "Internet" y "proveedor" siempre visibles (fuera del edificio)
    for (const id of OUTSIDE) {
      const p = nodes[id]; if (!p) continue;
      const g = new THREE.Mesh(new THREE.IcosahedronGeometry(1.2, 1), new THREE.MeshBasicMaterial({ color: id === 'inet' ? 0xff4d4d : 0xff9f43, wireframe: true, toneMapped: false }));
      g.position.copy(p); scene.add(g); (this.clouds = this.clouds || []).push(g);
    }
    this.bgT = 0;
  }
  riser(P) { return inside(P) ? [P.clone(), new THREE.Vector3(P.x, H, P.z), new THREE.Vector3(P.x, H, 0)] : [P.clone()]; }
  seg(a, b) {
    const A = this.nodes[a], Bn = this.nodes[b];
    if (WIRELESS.has(a + '>' + b)) return [A.clone(), Bn.clone()];
    if (!inside(A) || !inside(Bn)) {
      // enlace al exterior: entra por el muro oeste a la altura de charola
      const inn = inside(A) ? A : Bn, out = inside(A) ? Bn : A;
      const r = [out.clone(), new THREE.Vector3(B.x0 - 0.5, H, out.z < 0 ? -20 : 10), new THREE.Vector3(B.x0 + 0.5, H, out.z < 0 ? -20 : 10), new THREE.Vector3(inn.x, H, out.z < 0 ? -20 : 10), new THREE.Vector3(inn.x, H, inn.z), inn.clone()];
      return inside(A) ? r.reverse() : r;
    }
    const ra = this.riser(A), rb = this.riser(Bn).reverse();
    // mismo cuarto: directo bajo el plafón
    if (Math.abs(A.z - Bn.z) < 8 && Math.sign(A.z) === Math.sign(Bn.z) && Math.abs(A.x - Bn.x) < 6) return [A.clone(), new THREE.Vector3(A.x, H, A.z), new THREE.Vector3(Bn.x, H, Bn.z), Bn.clone()];
    return [...ra, ...rb];
  }
  path(route) {
    const pts = [];
    for (let i = 0; i < route.length - 1; i++) { const s = this.seg(route[i], route[i + 1]); if (pts.length) s.shift(); pts.push(...s); }
    return pts;
  }
  stream(route, color, opts = {}) {
    let r = route;
    const blockIdx = opts.blockAt ? route.indexOf(opts.blockAt) : -1;
    if (blockIdx >= 0) r = route.slice(0, blockIdx + 1);
    const pts = this.path(r), cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
    const st = { pts, cum, len: cum[cum.length - 1], color: new THREE.Color(color), rate: opts.rate ?? 6, speed: opts.speed ?? 16, timer: 0, active: true, blocked: blockIdx >= 0, onArrive: opts.onArrive, arrivedOnce: false, bg: !!opts.bg, life: opts.life ?? Infinity };
    if (opts.line !== false && !opts.bg) {
      st.line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: st.blocked ? 0x33ff88 : color, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }));
      this.scene.add(st.line);
    }
    this.streams.push(st);
    return st;
  }
  stop(st) { st.active = false; if (st.line) { this.scene.remove(st.line); st.line.geometry.dispose(); st.line = null; } }
  clear() { this.streams.forEach((s) => this.stop(s)); this.streams = []; this.packets = []; this.mesh.count = 0; S.compromised.clear(); }
  update(dt, t) {
    this.overlay.visible = S.showNetwork;
    if (this.clouds) this.clouds.forEach((c, i) => { c.rotation.y += dt * 0.4; c.rotation.x += dt * 0.2; c.visible = S.showNetwork || S.compromised.has(i ? 'vendor' : 'inet') || !!S.scenario; });
    if (S.showNetwork) {
      this.bgT -= dt;
      if (this.bgT <= 0) {
        this.bgT = 0.4;
        const pairs = [['ehr', 'central'], ['central', 'tel'], ['tel', 'monitors'], ['bms', 'plc_bio'], ['bms', 'frio'], ['farmsrv', 'disp'], ['ehr', 'lis'], ['dev', 'bomba'], ['adm', 'mail']];
        const r = pairs[(Math.random() * pairs.length) | 0];
        this.spawn(this.makeTmp(Math.random() < 0.5 ? r : [r[1], r[0]], 0x38e1ff));
      }
    }
    for (const st of this.streams) {
      if (!st.active) continue;
      st.life -= dt;
      if (st.life <= 0) { this.stop(st); continue; }
      st.timer -= dt;
      if (st.timer <= 0) { st.timer = 1 / st.rate; this.spawn(st); }
    }
    this.streams = this.streams.filter((s) => s.active || this.packets.some((p) => p.st === s));
    const dummy = this._d || (this._d = new THREE.Object3D());
    this.packets = this.packets.filter((p) => {
      p.d += p.st.speed * dt;
      if (p.d >= p.st.len) {
        if (!p.st.bg) {
          const end = p.st.pts[p.st.pts.length - 1];
          if (p.st.blocked) { if (Math.random() < 0.5) this.fx.shields.flash(end); }
          else if (!p.st.arrivedOnce) { p.st.arrivedOnce = true; p.st.onArrive?.(); }
        }
        return false;
      }
      return true;
    });
    let n = 0;
    for (const p of this.packets) {
      if (n >= this.max) break;
      const st = p.st;
      let i = 1; while (i < st.cum.length - 1 && st.cum[i] < p.d) i++;
      const k = (p.d - st.cum[i - 1]) / Math.max(1e-6, st.cum[i] - st.cum[i - 1]);
      dummy.position.lerpVectors(st.pts[i - 1], st.pts[i], k);
      dummy.scale.setScalar(st.bg ? 0.6 : 1.0); dummy.updateMatrix();
      this.mesh.setMatrixAt(n, dummy.matrix); this.mesh.setColorAt(n, st.color); n++;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  makeTmp(route, color) {
    const pts = this.path(route), cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
    return { pts, cum, len: cum[cum.length - 1], color: new THREE.Color(color), speed: 14, bg: true, active: false };
  }
  spawn(st) { if (this.packets.length < this.max) this.packets.push({ st, d: 0 }); }
}

// Diagrama de red por niveles para el muro del SOC
export function drawNet(panel) {
  if (S.screens.ransom) return drawRansom(panel, true);
  const ctx = panel.ctx, W = panel.w, Hh = panel.h;
  ctx.fillStyle = '#0b141c'; ctx.fillRect(0, 0, W, Hh);
  ctx.fillStyle = '#16232f'; ctx.fillRect(0, 0, W, 56);
  ctx.fillStyle = '#e6eef5'; ctx.font = `700 28px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('Red NovaGen por niveles (Purdue · IEC 62443)', 20, 29);
  const pos = {}, lh = (Hh - 110) / LEVELS.length;
  LEVELS.forEach(([name, ids], li) => {
    const y = 84 + li * lh + lh / 2 - 10;
    ctx.fillStyle = li % 2 ? '#0f1b25' : '#122230'; ctx.fillRect(0, y - lh / 2, W, lh);
    ctx.fillStyle = '#6f8ba0'; ctx.font = `700 19px ${FONT}`; ctx.textAlign = 'left'; ctx.fillText(name, 12, y);
    ids.forEach((id, i) => { pos[id] = [200 + (i + 0.5) * ((W - 220) / ids.length), y]; });
  });
  LINKS.forEach(([a, b]) => {
    const bad = S.compromised.has(a) && S.compromised.has(b);
    ctx.strokeStyle = bad ? '#ff3b3b' : '#2f6f8f'; ctx.lineWidth = bad ? 5 : 2.5;
    ctx.beginPath(); ctx.moveTo(...pos[a]); ctx.lineTo(...pos[b]); ctx.stroke();
  });
  for (const id in pos) {
    const [x, y] = pos[id], bad = S.compromised.has(id);
    ctx.fillStyle = bad ? '#ff3b3b' : NODE_INFO[id][2]; ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = bad ? '#ffb3b3' : '#c9d8e3'; ctx.font = `600 15px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(NODE_INFO[id][0], x, y + 26, (W - 220) / 5 - 8);
  }
  ctx.fillStyle = S.defenses ? '#2ecc71' : '#ff9f43'; ctx.font = `700 20px ${FONT}`; ctx.textAlign = 'left';
  ctx.fillText(S.defenses ? 'Segmentación · MFA · EDR · DLP · NAC · guardrails IA · SIS: ACTIVOS' : 'Controles avanzados: NO configurados (red plana)', 20, Hh - 18, W - 40);
  panel.update();
}
