import * as THREE from 'three';
import { Batcher, G, M, CanvasPanel, makeCanvas, canvasTex, FONT, rand } from './util.js';
import { machine } from './assets.js';

// Interiores realistas: consolas de sala de control, escritorios de oficina, sillas ergonómicas,
// monitores con bisel y racks de servidores con frente detallado y LEDs.
let MAT;
export function mats() {
  if (MAT) return MAT;
  const std = (c, m = 0.1, r = 0.6, e = {}) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r, ...e });
  MAT = {
    consoleTop: std(0x30353c, 0.1, 0.45), consoleEdge: std(0x8a939c, 0.6, 0.35), consoleBody: std(0x22262b, 0.2, 0.6),
    deskTop: std(0xe9e6df, 0.0, 0.5), deskLeg: std(0x2a2d31, 0.7, 0.35), partition: std(0x7d8792, 0.0, 0.95), partitionTrim: std(0xb9c0c7, 0.6, 0.35),
    fabric: std(0x1c1f24, 0.0, 0.9), plastic: std(0x111316, 0.1, 0.45), chrome: std(0xd0d4d8, 1.0, 0.18),
    bezel: std(0x0d0f12, 0.3, 0.35), keyboard: std(0x16181b, 0.1, 0.55), keys: std(0x2b2f35, 0.0, 0.7),
    rackBody: std(0x14171b, 0.5, 0.45), raised: std(0x9aa1a8, 0.2, 0.6), wallPanel: std(0x1b2026, 0.2, 0.5), tower: std(0x1d2024, 0.4, 0.4),
  };
  return MAT;
}

// ---------- texturas de frente de rack ----------
export function rackTexture(kind) {
  const W = 300, H = 1000;
  const c = makeCanvas(W, H), x = c.getContext('2d');
  const e = makeCanvas(W, H), ex = e.getContext('2d');
  ex.fillStyle = '#000'; ex.fillRect(0, 0, W, H);
  x.fillStyle = '#0d0f11'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#1b1e22'; x.fillRect(0, 0, 18, H); x.fillRect(W - 18, 0, 18, H);
  x.fillStyle = '#050607';
  for (let y = 10; y < H; y += 8) { x.fillRect(6, y, 6, 4); x.fillRect(W - 12, y, 6, 4); }
  const U = 22.5;
  let y = 30;
  const led = (lx, ly, col, r = 2.2) => { x.fillStyle = col; x.beginPath(); x.arc(lx, ly, r, 0, 6.3); x.fill(); ex.fillStyle = col; ex.beginPath(); ex.arc(lx, ly, r + 0.8, 0, 6.3); ex.fill(); };
  const plan = kind === 'net'
    ? ['patch', 'switch', 'patch', 'switch', 'blank', 'fw', 'blank', 'srv1', 'srv1', 'srv2', 'blank', 'srv2', 'ups2', 'blank', 'srv1', 'srv1', 'blank', 'storage', 'blank', 'srv2']
    : kind === 'fw'
      ? ['patch', 'switch', 'fw', 'fw', 'blank', 'switch', 'blank', 'srv1', 'blank', 'blank', 'srv2', 'blank', 'ups2', 'blank']
      : ['switch', 'patch', 'blank', 'srv2', 'srv2', 'srv1', 'srv1', 'srv1', 'blank', 'storage', 'blank', 'srv2', 'srv2', 'blank', 'srv1', 'srv1', 'ups2', 'blank'];
  for (const it of plan) {
    const h = it === 'storage' ? 3 * U : /2$/.test(it) ? 2 * U : U;
    if (y + h > H - 30) break;
    const X0 = 22, X1 = W - 22;
    if (it === 'blank') { x.fillStyle = '#16181b'; x.fillRect(X0, y, X1 - X0, h - 1); }
    else if (it === 'switch' || it === 'patch') {
      x.fillStyle = it === 'switch' ? '#2a2f35' : '#1a1c1f'; x.fillRect(X0, y, X1 - X0, h - 1);
      for (let i = 0; i < 24; i++) {
        const px = X0 + 14 + i * 9.6, py = y + (i % 2 ? 12 : 4);
        x.fillStyle = '#050505'; x.fillRect(px, py, 7, 6);
        if (it === 'switch' && Math.random() < 0.8) led(px + 3.5, py - 1.5, Math.random() < 0.7 ? '#3bff6b' : '#ffb21e', 1.2);
        if (it === 'patch' && Math.random() < 0.85) { x.strokeStyle = ['#2f80ed', '#f2c94c', '#eb5757', '#27ae60', '#bbbbbb'][(i / 5) | 0]; x.lineWidth = 2.2; x.beginPath(); x.moveTo(px + 3.5, py + 6); x.quadraticCurveTo(px + 3.5 + rand(-6, 6), py + 30, X0 + 120 + rand(-60, 60), y + h + 20); x.stroke(); }
      }
    } else if (it === 'fw') {
      x.fillStyle = '#8f1d22'; x.fillRect(X0, y, X1 - X0, h - 1);
      x.fillStyle = '#3a0b0e'; for (let i = 0; i < 8; i++) x.fillRect(X0 + 90 + i * 15, y + 6, 10, 9);
      led(X0 + 14, y + 11, '#3bff6b'); led(X0 + 26, y + 11, '#3bff6b'); led(X0 + 38, y + 11, '#ffb21e');
      x.fillStyle = '#fff'; x.font = `700 9px ${FONT}`; x.fillText('NGFW', X0 + 48, y + 15);
    } else if (it === 'ups2') {
      x.fillStyle = '#25282c'; x.fillRect(X0, y, X1 - X0, h - 1);
      x.fillStyle = '#0a0f0a'; x.fillRect(X0 + 100, y + 10, 60, 22); led(X0 + 20, y + 22, '#3bff6b', 3);
      x.fillStyle = '#7cff9a'; x.font = `600 10px ${FONT}`; x.fillText('UPS 98%', X0 + 104, y + 25);
    } else {
      // servidores 1U/2U y almacenamiento: bahías de disco, rejillas y LEDs
      const g = x.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#5d646c'); g.addColorStop(1, '#3e444b');
      x.fillStyle = g; x.fillRect(X0, y, X1 - X0, h - 1);
      x.fillStyle = '#23272c'; x.fillRect(X0, y, 10, h - 1); x.fillRect(X1 - 10, y, 10, h - 1);
      const rows = it === 'storage' ? 3 : it === 'srv2' ? 2 : 1, bays = it === 'storage' ? 12 : 8;
      for (let r = 0; r < rows; r++) for (let b = 0; b < bays; b++) {
        const bx = X0 + 16 + b * ((X1 - X0 - 90) / bays), by = y + 3 + r * (U - 1), bw = (X1 - X0 - 90) / bays - 2, bh = U - 6;
        x.fillStyle = '#1e2226'; x.fillRect(bx, by, bw, bh);
        x.fillStyle = '#6e767f'; x.fillRect(bx + 2, by + bh / 2 - 1, bw - 4, 2);
        if (Math.random() < 0.9) led(bx + bw - 3, by + 3, Math.random() < 0.85 ? '#3bff6b' : '#3aa0ff', 1.1);
      }
      x.fillStyle = '#2c3137';
      for (let i = 0; i < 6; i++) x.fillRect(X1 - 70 + i * 8, y + 4, 4, h - 9);
      led(X1 - 16, y + 7, '#3aa0ff', 2); if (Math.random() < 0.3) led(X1 - 16, y + 14, '#ffb21e', 1.6);
    }
    y += h;
  }
  x.fillStyle = '#16181b'; x.fillRect(22, y, W - 44, H - 30 - y);
  const t = canvasTex(c), te = canvasTex(e);
  return { t, te };
}
const RACK = {};
function rackMats(kind, W) {
  if (RACK[kind]) return RACK[kind];
  const m = mats(), { t, te } = rackTexture(kind);
  const front = new THREE.MeshStandardMaterial({ map: t, emissiveMap: te, emissive: 0xffffff, emissiveIntensity: 1.6, roughness: 0.5, metalness: 0.4 });
  (W.rackLeds = W.rackLeds || []).push(front);
  // 6 caras: +x, -x, +y, -y, +z (frente), -z
  RACK[kind] = [m.rackBody, m.rackBody, m.rackBody, m.rackBody, front, m.rackBody];
  return RACK[kind];
}
const RACK_GEO = new THREE.BoxGeometry(0.6, 2.0, 1.07);
// Rack de Meshy con una capa de LEDs (solo emisiva, mezcla aditiva) que sigue parpadeando; si no, caja con textura.
const LEDS = {};
function ledMat(kind, W) {
  if (LEDS[kind]) return LEDS[kind];
  const { te } = rackTexture(kind);
  const m = new THREE.MeshStandardMaterial({ color: 0x000000, emissiveMap: te, emissive: 0xffffff, emissiveIntensity: 1.6, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  (W.rackLeds = W.rackLeds || []).push(m);
  return (LEDS[kind] = m);
}
export function addRack(root, W, x, z, ry, kind = 'srv') {
  const real = machine('rack', { dims: [0.6, 2.0, 1.0] });
  if (real) {
    real.position.set(x, 0, z); real.rotation.y = ry;
    const leds = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.75), ledMat(kind, W));
    leds.position.set(0, 1.02, 0.515); real.add(leds);
    root.add(real);
    return real;
  }
  const r = new THREE.Mesh(RACK_GEO, rackMats(kind, W));
  r.position.set(x, 1.0, z); r.rotation.y = ry;
  root.add(r);
  return r;
}

// ---------- mobiliario (se fusiona por material con el Batcher) ----------
export function chair(sb, x, y, z, ry) {
  const m = mats(), c = Math.cos(ry), s = Math.sin(ry);
  const at = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c];
  for (let i = 0; i < 5; i++) {
    const a = ry + (i / 5) * Math.PI * 2;
    sb.add(G.box, m.plastic, x + Math.sin(a) * 0.17, y + 0.08, z + Math.cos(a) * 0.17, 0, a, 0, 0.05, 0.04, 0.34);
    sb.add(G.sphere, m.plastic, x + Math.sin(a) * 0.33, y + 0.03, z + Math.cos(a) * 0.33, 0, 0, 0, 0.03, 0.03, 0.03);
  }
  sb.cyl(0.025, 0.32, m.chrome, x, y + 0.26, z);
  let p = at(0, 0); sb.add(G.box, m.fabric, p[0], y + 0.46, p[1], 0, ry, 0, 0.5, 0.08, 0.48);
  p = at(0, -0.26); sb.add(G.box, m.fabric, p[0], y + 0.8, p[1], -0.12, ry, 0, 0.46, 0.56, 0.07);
  p = at(0, -0.3); sb.add(G.box, m.plastic, p[0], y + 0.58, p[1], 0, ry, 0, 0.06, 0.24, 0.04);
  for (const sx of [-0.27, 0.27]) {
    p = at(sx, 0.02); sb.add(G.box, m.plastic, p[0], y + 0.62, p[1], 0, ry, 0, 0.05, 0.03, 0.24);
    p = at(sx, -0.04); sb.add(G.box, m.plastic, p[0], y + 0.54, p[1], 0, ry, 0, 0.03, 0.16, 0.03);
  }
}
export function keyboard(sb, x, y, z, ry) {
  const m = mats(), c = Math.cos(ry), s = Math.sin(ry);
  sb.add(G.box, m.keyboard, x, y + 0.012, z, 0.05, ry, 0, 0.44, 0.022, 0.15);
  sb.add(G.box, m.keys, x, y + 0.026, z, 0.05, ry, 0, 0.41, 0.006, 0.12);
  sb.add(G.box, m.keyboard, x + 0.31 * c, y + 0.015, z - 0.31 * s, 0, ry, 0, 0.065, 0.03, 0.1);
}
// monitor con bisel delgado, brazo y base; pantalla = plano con material de canvas
export function monitor(sb, root, x, y, z, ry, screenMat, w = 0.6, h = 0.36) {
  const m = mats(), c = Math.cos(ry), s = Math.sin(ry);
  sb.add(G.box, m.bezel, x, y + h / 2 + 0.17, z, 0, ry, 0, w + 0.02, h + 0.02, 0.03);
  const bx = x - 0.03 * s, bz = z - 0.03 * c;
  sb.add(G.box, m.bezel, bx - 0.05 * s, y + 0.1, bz - 0.05 * c, 0, ry, 0, 0.05, 0.2, 0.04);
  sb.add(G.box, m.bezel, bx - 0.05 * s, y + 0.01, bz - 0.05 * c, 0, ry, 0, 0.24, 0.02, 0.18);
  const sc = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.01, h - 0.01), screenMat);
  sc.position.set(x + 0.016 * s, y + h / 2 + 0.17, z + 0.016 * c); sc.rotation.y = ry;
  root.add(sc);
}

// ---------- pantallas de oficina (correo, hoja de cálculo, código) ----------
export function officeScreens() {
  const make = (draw) => { const p = new CanvasPanel(512, 300, 0.6); draw(p.ctx, 512, 300); p.update(); return p.mat; };
  const bar = (x, t, col = '#1f6feb') => { x.fillStyle = col; x.fillRect(0, 0, 512, 26); x.fillStyle = '#fff'; x.font = `600 14px ${FONT}`; x.fillText(t, 10, 18); };
  return [
    make((x) => { x.fillStyle = '#f5f7fa'; x.fillRect(0, 0, 512, 300); bar(x, 'Hoja de cálculo · Inventario', '#1e7e45'); x.strokeStyle = '#cfd6dd'; for (let i = 0; i < 14; i++) { x.beginPath(); x.moveTo(0, 30 + i * 19); x.lineTo(512, 30 + i * 19); x.stroke(); } for (let j = 0; j < 7; j++) { x.beginPath(); x.moveTo(j * 74, 26); x.lineTo(j * 74, 300); x.stroke(); } x.fillStyle = '#444'; x.font = `12px ${FONT}`; for (let i = 0; i < 13; i++) for (let j = 0; j < 6; j++) x.fillText(String((Math.random() * 9000) | 0), j * 74 + 6, 44 + i * 19); }),
    make((x) => { x.fillStyle = '#1e1e1e'; x.fillRect(0, 0, 512, 300); bar(x, 'Inventario · equipos médicos', '#333'); const cols = ['#9cdcfe', '#ce9178', '#569cd6', '#6a9955', '#dcdcaa']; x.font = `12px monospace`; for (let i = 0; i < 16; i++) { x.fillStyle = cols[i % 5]; x.fillText(' '.repeat((i % 4) * 2) + ['BOMBA-QX1  fw 4.2.1  ok', 'MON-URG03  fw 7.0.4  parche', 'VENT-UCI2  fw 2.9  ok', '# revisión mensual', 'TEL-AP07   fw 11.3  ok'][i % 5], 10, 44 + i * 16); } }),
    make((x) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, 512, 300); bar(x, 'Correo corporativo'); x.fillStyle = '#e9eef5'; x.fillRect(0, 26, 150, 274); for (let i = 0; i < 9; i++) { x.fillStyle = i === 1 ? '#fff4d6' : '#fff'; x.fillRect(152, 30 + i * 30, 360, 28); x.fillStyle = '#222'; x.font = `600 12px ${FONT}`; x.fillText(['Compras', 'Proveedor', 'TI', 'RR.HH.', 'Calidad', 'Logística', 'Dirección', 'Seguridad', 'Finanzas'][i], 160, 48 + i * 30); } }),
    make((x) => { x.fillStyle = '#0b1220'; x.fillRect(0, 0, 512, 300); bar(x, 'Monitoreo de servidores', '#334155'); for (let k = 0; k < 4; k++) { x.strokeStyle = ['#38bdf8', '#22c55e', '#f59e0b', '#a78bfa'][k]; x.lineWidth = 2; x.beginPath(); for (let i = 0; i < 50; i++) x.lineTo(10 + i * 10, 80 + k * 55 - Math.random() * 30); x.stroke(); } }),
  ];
}

