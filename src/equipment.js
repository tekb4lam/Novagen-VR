import * as THREE from 'three';
import { G, M, P, mergeColored } from './util.js';
import { mats } from './interiors.js';

// Equipamiento hospitalario procedural (se fusiona por material con el Batcher: pocas llamadas de dibujo).
// Medidas reales aproximadas: cama 2.1 x 1.0 m, colchón a 0.62 m, mesa quirúrgica a 0.9 m, cabina de
// bioseguridad 1.5 m de frente, autoclave 1.2 x 1.9 m, refrigerador de vacunas 0.7 x 1.9 m.
let EM;
export function emats() {
  if (EM) return EM;
  const std = (c, m = 0.05, r = 0.6, e = {}) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r, ...e });
  const lam = (c, e = {}) => new THREE.MeshLambertMaterial({ color: c, ...e });
  EM = {
    white: std(0xf1f3f4, 0.05, 0.55), off: std(0xe2e6e8, 0.05, 0.6), steel: std(0xb8c0c6, 0.75, 0.32), chrome: std(0xdfe3e6, 1.0, 0.18),
    grayPl: std(0x9aa3aa, 0.1, 0.55), dark: std(0x2b3035, 0.2, 0.5), black: std(0x15171a, 0.2, 0.5),
    mattress: std(0x3d6e9a, 0.0, 0.7), sheet: lam(0xf7f9fb), blanket: lam(0x86b6d6), pillow: lam(0xffffff),
    curtain: lam(0x8fd3c7, { side: THREE.DoubleSide }), curtain2: lam(0xb7c9e2, { side: THREE.DoubleSide }),
    wood: std(0xb48a5c, 0.0, 0.7), seat: std(0x2f6f9f, 0.05, 0.6), seatOr: std(0xe07b39, 0.05, 0.6),
    bench: std(0xdfe5e9, 0.05, 0.5), benchTop: std(0x2e3337, 0.05, 0.35), cabinet: std(0xcfd8dc, 0.1, 0.5),
    green: std(0x2e9d6a, 0.05, 0.5), teal: std(0x2a9d8f, 0.05, 0.5), blue: std(0x2563a8, 0.05, 0.5), red: std(0xc62828, 0.1, 0.45), yellow: std(0xf2c200, 0.1, 0.5), orange: std(0xef7d22, 0.1, 0.5),
    glass: Object.assign(new THREE.MeshStandardMaterial({ color: 0xbfe3f2, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }), { name: 'vidrio' }),
    lampLight: new THREE.MeshBasicMaterial({ color: 0xfffbe8 }), screenDark: std(0x0b0f14, 0.3, 0.3),
    box1: lam(0xffffff), box2: lam(0xdce9f5), box3: lam(0xf6e6c8), box4: lam(0xe3f1e1),
    tire: std(0x18191b, 0, 0.85), ambRed: std(0xd0202a, 0.2, 0.45), ambWhite: std(0xf4f6f7, 0.3, 0.35), carGlass: std(0x1d2a35, 0.6, 0.15),
    leaf: lam(0x4f8a3c), leaf2: lam(0x6aa84f), trunk: lam(0x6b4f35), asphalt: lam(0x3a3d40), lineW: lam(0xf2f2f2, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    grass: lam(0x6f9a4a), curb: lam(0xc9c9c4), canopy: std(0xe9ecee, 0.3, 0.5), rubber: std(0x2a2d31, 0, 0.8),
    steelBlue: std(0x7d93a8, 0.6, 0.35), hvac: std(0xa7b0b7, 0.6, 0.4),
  };
  return EM;
}
const rot = (x, z, ry) => { const c = Math.cos(ry), s = Math.sin(ry); return (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c]; };

// ---------- Cama hospitalaria (cabecera hacia -z local) ----------
export function bed(sb, x, z, ry, opts = {}) {
  const m = emats(), at = rot(x, z, ry);
  let p;
  p = at(0, 0); sb.add(G.box, m.steel, p[0], 0.42, p[1], 0, ry, 0, 0.92, 0.08, 2.0);
  p = at(0, 0); sb.add(G.box, m.mattress, p[0], 0.53, p[1], 0, ry, 0, 0.9, 0.16, 1.98);
  p = at(0, 0.25); sb.add(G.box, opts.patient ? m.blanket : m.sheet, p[0], 0.62, p[1], 0, ry, 0, 0.94, 0.04, 1.4);
  p = at(0, -0.78); sb.add(G.box, m.pillow, p[0], 0.67, p[1], 0, ry, 0, 0.6, 0.1, 0.36);
  p = at(0, -1.03); sb.add(G.box, m.cabinet, p[0], 0.75, p[1], 0, ry, 0, 0.98, 0.7, 0.05);
  p = at(0, 1.03); sb.add(G.box, m.cabinet, p[0], 0.62, p[1], 0, ry, 0, 0.98, 0.42, 0.05);
  for (const sx of [-0.49, 0.49]) { p = at(sx, -0.4); sb.add(G.box, m.grayPl, p[0], 0.72, p[1], 0, ry, 0, 0.03, 0.2, 0.9); }
  for (const [dx, dz] of [[-0.4, -0.9], [0.4, -0.9], [-0.4, 0.9], [0.4, 0.9]]) {
    p = at(dx, dz); sb.cyl(0.03, 0.3, m.chrome, p[0], 0.24, p[1]);
    sb.add(G.cyl, m.tire, p[0], 0.06, p[1], Math.PI / 2, ry, 0, 0.06, 0.04, 0.06);
  }
}
// Cama de traslado / camilla: una sola malla con colores por vértice
export function stretcherMesh() {
  const parts = [[P.box(0.6, 0.05, 1.95, 0, 0.62, 0), 0xb8c0c6], [P.box(0.56, 0.1, 1.9, 0, 0.7, 0), 0xf4f6f7], [P.box(0.6, 0.04, 1.2, 0, 0.77, 0.3), 0x86b6d6]];
  for (const [dx, dz] of [[-0.24, -0.8], [0.24, -0.8], [-0.24, 0.8], [0.24, 0.8]]) parts.push([P.box(0.03, 0.6, 0.03, dx, 0.33, dz), 0xdfe3e6], [P.cyl(0.06, 0.04, dx, 0.06, dz, 0, 0, Math.PI / 2), 0x18191b]);
  const g = new THREE.Group(); g.add(new THREE.Mesh(mergeColored(parts), M.vc)); return g;
}
// ---------- Monitor de signos vitales con brazo de pared ----------
export function vitalsMount(sb, root, x, y, z, ry, screenMat, w = 0.42, h = 0.32) {
  const m = emats(), at = rot(x, z, ry);
  let p = at(0, -0.06); sb.add(G.box, m.grayPl, p[0], y, p[1], 0, ry, 0, w + 0.06, h + 0.06, 0.1);
  p = at(0, -0.09); sb.add(G.box, m.dark, p[0], y - 0.05, p[1], 0, ry, 0, 0.05, 0.05, 0.05);
  const sc = new THREE.Mesh(new THREE.PlaneGeometry(w, h), screenMat);
  p = at(0, -0.005); sc.position.set(p[0], y, p[1]); sc.rotation.y = ry;
  root.add(sc);
  return sc;
}
// Poste de suero con bomba de infusión (pantalla opcional)
export function ivPole(sb, x, z, pump = true) {
  const m = emats();
  sb.cyl(0.015, 1.9, m.chrome, x, 0.95, z);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; sb.add(G.box, m.chrome, x + Math.sin(a) * 0.14, 0.05, z + Math.cos(a) * 0.14, 0, a, 0, 0.03, 0.02, 0.28); }
  sb.add(G.box, m.chrome, x, 1.88, z, 0, 0, 0, 0.3, 0.015, 0.015);
  sb.add(G.box, m.glass, x + 0.1, 1.72, z, 0, 0, 0, 0.09, 0.2, 0.05);
  if (pump) { sb.add(G.box, m.off, x, 1.25, z + 0.06, 0, 0, 0, 0.16, 0.22, 0.12); sb.add(G.box, m.screenDark, x, 1.3, z + 0.121, 0, 0, 0, 0.11, 0.07, 0.005); }
}
// ---------- Cortinas de cubículo (riel en L) ----------
export function curtainBay(sb, x0, x1, z0, z1, open = 0.5) {
  const m = emats(), h = 2.0, y = 0.35 + h / 2;
  sb.box(x1 - x0, 0.03, 0.03, m.chrome, (x0 + x1) / 2, 2.4, z1);
  sb.box(0.03, 0.03, z1 - z0, m.chrome, x0, 2.4, (z0 + z1) / 2);
  sb.box(0.03, 0.03, z1 - z0, m.chrome, x1, 2.4, (z0 + z1) / 2);
  // pliegues
  const folds = (ax, a0, a1, fixed, horiz) => {
    const n = Math.max(2, Math.round((a1 - a0) / 0.22));
    for (let i = 0; i < n; i++) {
      const t = a0 + (i + 0.5) * (a1 - a0) / n, off = (i % 2 ? 0.04 : -0.04);
      if (horiz) sb.box((a1 - a0) / n + 0.02, h, 0.02, m.curtain, t, y, fixed + off, 0, 0.35 * (i % 2 ? 1 : -1));
      else sb.box(0.02, h, (a1 - a0) / n + 0.02, m.curtain, fixed + off, y, t, 0.35 * (i % 2 ? 1 : -1));
    }
  };
  folds('z', z0, z1, x0, false);
  folds('z', z0, z1, x1, false);
  folds('x', x0, x0 + (x1 - x0) * open * 0.5, z1, true);
}
// ---------- Escritorio / mostrador ----------
export function desk(sb, x, z, ry, w = 1.4, d = 0.7, top = null) {
  const m = mats(), e = emats(), at = rot(x, z, ry);
  let p = at(0, 0); sb.add(G.box, top || m.deskTop, p[0], 0.74, p[1], 0, ry, 0, w, 0.04, d);
  for (const sx of [-w / 2 + 0.04, w / 2 - 0.04]) { p = at(sx, 0); sb.add(G.box, e.grayPl, p[0], 0.37, p[1], 0, ry, 0, 0.04, 0.72, d - 0.06); }
  p = at(0, d / 2 - 0.05); sb.add(G.box, e.grayPl, p[0], 0.45, p[1], 0, ry, 0, w - 0.08, 0.5, 0.02);
}
export function counter(sb, x0, x1, z, ry = 0, h = 1.05) {
  const e = emats(), w = x1 - x0, cx = (x0 + x1) / 2;
  sb.box(w, h, 0.6, e.wood, cx, h / 2, z, ry);
  sb.box(w + 0.05, 0.04, 0.75, e.benchTop, cx, h + 0.02, z, ry);
  sb.box(w, 0.06, 0.4, e.white, cx, 0.75, z + 0.45, ry);
}
export function waitingChairs(sb, x, z, n, ry, mat) {
  const e = emats(), at = rot(x, z, ry);
  for (let i = 0; i < n; i++) {
    const dx = (i - (n - 1) / 2) * 0.62;
    let p = at(dx, 0); sb.add(G.box, mat || e.seat, p[0], 0.45, p[1], 0, ry, 0, 0.52, 0.06, 0.48);
    p = at(dx, -0.24); sb.add(G.box, mat || e.seat, p[0], 0.75, p[1], -0.12, ry, 0, 0.52, 0.55, 0.05);
  }
  let p = at(0, 0); sb.add(G.box, e.dark, p[0], 0.4, p[1], 0, ry, 0, n * 0.62, 0.04, 0.08);
  for (const s of [-1, 1]) { p = at(s * (n * 0.31 - 0.1), 0); sb.add(G.box, e.dark, p[0], 0.2, p[1], 0, ry, 0, 0.05, 0.4, 0.4); }
}
// ---------- Laboratorio ----------
export function labBench(sb, x0, x1, z, d = 0.8, shelf = true) {
  const e = emats(), w = x1 - x0, cx = (x0 + x1) / 2;
  sb.box(w, 0.86, d, e.bench, cx, 0.43, z);
  sb.box(w + 0.02, 0.04, d + 0.04, e.benchTop, cx, 0.88, z);
  if (shelf) { sb.box(w, 0.03, 0.3, e.bench, cx, 1.55, z - d / 2 + 0.15); for (let x = x0 + 0.05; x <= x1; x += Math.max(0.6, w / 4)) sb.box(0.03, 0.7, 0.03, e.steel, x, 1.25, z - d / 2 + 0.03); }
}
export function analyzer(sb, root, x, z, ry, w = 1.6, h = 1.5, d = 0.9, screenMat = null) {
  const e = emats(), at = rot(x, z, ry);
  let p = at(0, 0); sb.add(G.box, e.white, p[0], h / 2, p[1], 0, ry, 0, w, h, d);
  p = at(0, d / 2 + 0.005); sb.add(G.box, e.glass, p[0], h * 0.72, p[1], 0, ry, 0, w * 0.75, h * 0.35, 0.01);
  p = at(0, d / 2 - 0.02); sb.add(G.box, e.blue, p[0], h - 0.06, p[1], 0, ry, 0, w, 0.12, 0.05);
  p = at(-w * 0.32, d / 2 - 0.1); sb.add(G.box, e.dark, p[0], h * 0.45, p[1], 0, ry, 0, 0.3, 0.04, 0.2);
  if (screenMat) { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.24), screenMat); p = at(w * 0.3, d / 2 + 0.02); s.position.set(p[0], h * 0.42, p[1]); s.rotation.y = ry; root.add(s); }
}
// Cabina de bioseguridad clase II (frente hacia +z local)
export function bsc(sb, x, z, ry) {
  const e = emats(), at = rot(x, z, ry);
  let p = at(0, 0); sb.add(G.box, e.off, p[0], 0.42, p[1], 0, ry, 0, 1.5, 0.84, 0.8);
  p = at(0, -0.08); sb.add(G.box, e.white, p[0], 1.45, p[1], 0, ry, 0, 1.5, 1.2, 0.66);
  p = at(0, 0.0); sb.add(G.box, e.steel, p[0], 0.92, p[1], 0, ry, 0, 1.42, 0.04, 0.7);
  p = at(0, 0.29); sb.add(G.box, e.screenDark, p[0], 1.55, p[1], 0, ry, 0, 1.36, 0.8, 0.02);
  p = at(0, 0.33); sb.add(G.box, e.glass, p[0], 1.25, p[1], -0.12, ry, 0, 1.36, 0.6, 0.02);
  p = at(0, 0.27); sb.add(G.box, e.blue, p[0], 2.0, p[1], 0, ry, 0, 1.5, 0.12, 0.05);
  for (const sx of [-0.7, 0.7]) { p = at(sx, 0.05); sb.add(G.box, e.off, p[0], 1.35, p[1], 0, ry, 0, 0.08, 0.9, 0.62); }
}
// Autoclave de doble puerta (puerta hacia +z local). La puerta animada la agrega el proceso.
export function autoclave(sb, x, z, ry) {
  const e = emats(), at = rot(x, z, ry);
  let p = at(0, 0); sb.add(G.box, e.steel, p[0], 0.95, p[1], 0, ry, 0, 1.3, 1.9, 1.5);
  p = at(0.5, 0.76); sb.add(G.box, e.screenDark, p[0], 1.45, p[1], 0, ry, 0, 0.18, 0.14, 0.02);
  p = at(0, 0.76); sb.add(G.box, e.dark, p[0], 1.0, p[1], 0, ry, 0, 0.9, 1.1, 0.02);
  p = at(-0.45, -0.3); sb.cyl(0.05, 1.2, e.chrome, p[0], 2.5, p[1]);
}
// ---------- Quirófano ----------
export function orTable(sb, x, z, ry) {
  const e = emats(), at = rot(x, z, ry);
  let p = at(0, 0); sb.add(G.box, e.dark, p[0], 0.05, p[1], 0, ry, 0, 0.6, 0.1, 0.9);
  sb.cyl(0.12, 0.75, e.steel, p[0], 0.45, p[1]);
  sb.add(G.box, e.steel, p[0], 0.82, p[1], 0, ry, 0, 0.55, 0.06, 2.0);
  sb.add(G.box, e.teal, p[0], 0.89, p[1], 0, ry, 0, 0.56, 0.08, 1.96);
  for (const sx of [-0.4, 0.4]) { p = at(sx, 0.2); sb.add(G.box, e.steel, p[0], 0.86, p[1], 0, ry, 0, 0.25, 0.04, 0.12); }
}
export function surgicalLamp(sb, x, z, ceil = 3.2) {
  const e = emats();
  sb.cyl(0.08, 0.2, e.white, x, ceil - 0.1, z);
  sb.cyl(0.03, 0.9, e.white, x, ceil - 0.6, z);
  sb.add(G.box, e.white, x + 0.4, ceil - 1.05, z, 0, 0, 0.3, 0.9, 0.07, 0.07);
  sb.add(G.box, e.white, x - 0.4, ceil - 1.05, z + 0.2, 0, 0.8, -0.3, 0.9, 0.07, 0.07);
  for (const [dx, dz, r] of [[0.8, 0, 0.42], [-0.75, 0.5, 0.36]]) {
    sb.cyl(r, 0.14, e.white, x + dx, ceil - 1.3, z + dz);
    sb.cyl(r * 0.85, 0.02, e.lampLight, x + dx, ceil - 1.375, z + dz);
  }
}
export function anesthesia(sb, root, x, z, ry, screenMat) {
  const e = emats(), at = rot(x, z, ry);
  let p = at(0, 0); sb.add(G.box, e.off, p[0], 0.55, p[1], 0, ry, 0, 0.75, 1.1, 0.7);
  p = at(0, 0); sb.add(G.box, e.white, p[0], 1.15, p[1], 0, ry, 0, 0.75, 0.1, 0.65);
  p = at(0, -0.1); sb.add(G.box, e.off, p[0], 1.55, p[1], 0, ry, 0, 0.6, 0.7, 0.35);
  p = at(-0.25, 0.25); sb.cyl(0.07, 0.25, e.glass, p[0], 1.35, p[1]);
  for (const c of [e.green, e.blue, e.white]) { p = at(-0.3 + 0.3 * [e.green, e.blue, e.white].indexOf(c), -0.4); sb.cyl(0.07, 0.8, c, p[0], 0.4, p[1]); }
  if (screenMat) { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.32), screenMat); p = at(0, 0.081); s.position.set(p[0], 1.6, p[1]); s.rotation.y = ry; root.add(s); }
}
export function scrubSink(sb, x, z, ry) {
  const e = emats(), at = rot(x, z, ry);
  let p = at(0, 0); sb.add(G.box, e.steel, p[0], 0.85, p[1], 0, ry, 0, 2.2, 0.35, 0.6);
  p = at(0, -0.25); sb.add(G.box, e.steel, p[0], 1.35, p[1], 0, ry, 0, 2.2, 0.7, 0.05);
  for (const dx of [-0.7, 0, 0.7]) { p = at(dx, -0.12); sb.add(G.box, e.chrome, p[0], 1.25, p[1], 0, ry, 0, 0.03, 0.03, 0.22); }
}
// ---------- Farmacia ----------
const _d = new THREE.Object3D();
export function medShelves(root, x0, x1, z, ry, levels = 6, depth = 0.45) {
  const e = emats(), sb = [], n = Math.floor((x1 - x0) / 0.24) * levels;
  const inst = new THREE.InstancedMesh(G.box, new THREE.MeshLambertMaterial({ color: 0xffffff }), n);
  const col = new THREE.Color(), cols = [0xffffff, 0xdce9f5, 0xf6e6c8, 0xe3f1e1, 0xf8d7da, 0xfff3c4];
  let k = 0;
  for (let l = 0; l < levels; l++) for (let x = x0 + 0.15; x < x1 - 0.1 && k < n; x += 0.24) {
    if (Math.random() < 0.1) continue;
    const h = 0.12 + Math.random() * 0.1;
    _d.position.set(x, 0.25 + l * 0.32 + h / 2, z); _d.rotation.set(0, ry, 0); _d.scale.set(0.2, h, depth * 0.8); _d.updateMatrix();
    inst.setMatrixAt(k, _d.matrix); inst.setColorAt(k, col.setHex(cols[(Math.random() * cols.length) | 0])); k++;
  }
  inst.count = k; inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  root.add(inst);
  return inst;
}
export function shelfFrame(sb, x0, x1, z, levels = 6, depth = 0.45) {
  const e = emats(), w = x1 - x0, cx = (x0 + x1) / 2;
  for (let l = 0; l <= levels; l++) sb.box(w, 0.03, depth, e.white, cx, 0.22 + l * 0.32, z);
  for (let x = x0; x <= x1 + 0.01; x += w / Math.max(1, Math.round(w / 1.2))) sb.box(0.04, 0.22 + levels * 0.32 + 0.1, depth, e.grayPl, x, (0.22 + levels * 0.32 + 0.1) / 2, z);
}
export function fridge(sb, root, x, z, ry, displayMat) {
  const e = emats(), at = rot(x, z, ry);
  let p = at(0, 0); sb.add(G.box, e.white, p[0], 0.95, p[1], 0, ry, 0, 0.72, 1.9, 0.72);
  p = at(0, 0.365); sb.add(G.box, e.glass, p[0], 1.05, p[1], 0, ry, 0, 0.6, 1.5, 0.01);
  for (let l = 0; l < 5; l++) { p = at(0, 0.1); sb.add(G.box, e.box2, p[0], 0.45 + l * 0.3, p[1], 0, ry, 0, 0.55, 0.12, 0.45); }
  if (displayMat) { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.12), displayMat); p = at(0, 0.37); s.position.set(p[0], 1.82, p[1]); s.rotation.y = ry; root.add(s); }
}
// ---------- Centro de datos: racks (cuerpo y frentes por lote = 2 llamadas de dibujo) ----------
export function rackRow(sb, x0, z, n, ry, frontMat, bodyMat, gap = 0.62) {
  const at = rot(x0, z, ry);
  for (let i = 0; i < n; i++) {
    let p = at(i * gap, 0); sb.add(G.box, bodyMat, p[0], 1.0, p[1], 0, ry, 0, 0.6, 2.0, 1.07);
    p = at(i * gap, 0.537); sb.add(G.plane, frontMat, p[0], 1.0, p[1], 0, ry, 0, 0.56, 1.92, 1);
  }
}
// ---------- Exterior: árboles (instanciados) y autos estacionados ----------
export function trees(root, list) {
  const e = emats(), n = list.length;
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.15, 0.22, 1, 6), e.trunk, n);
  const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), e.leaf, n);
  list.forEach(([x, z, s], i) => {
    _d.rotation.set(0, i, 0); _d.position.set(x, 1.2 * s, z); _d.scale.set(s, 2.4 * s, s); _d.updateMatrix(); trunk.setMatrixAt(i, _d.matrix);
    _d.position.set(x, 3.2 * s, z); _d.scale.set(1.7 * s, 1.9 * s, 1.7 * s); _d.updateMatrix(); crown.setMatrixAt(i, _d.matrix);
  });
  root.add(trunk, crown);
}
export function car(sb, x, z, ry, color) {
  const e = emats(), at = rot(x, z, ry);
  const mat = color;
  let p = at(0, 0); sb.add(G.box, mat, p[0], 0.62, p[1], 0, ry, 0, 1.78, 0.6, 4.3);
  p = at(0, -0.2); sb.add(G.box, e.carGlass, p[0], 1.15, p[1], 0, ry, 0, 1.6, 0.48, 2.2);
  p = at(0, -0.2); sb.add(G.box, mat, p[0], 1.4, p[1], 0, ry, 0, 1.6, 0.06, 2.0);
  for (const [dx, dz] of [[-0.8, 1.35], [0.8, 1.35], [-0.8, -1.35], [0.8, -1.35]]) { p = at(dx, dz); sb.add(G.cyl, e.tire, p[0], 0.33, p[1], 0, ry, Math.PI / 2, 0.33, 0.25, 0.33); }
}
// ---------- Ambulancia (frente hacia +z local): carrocería en una malla + barra de luces ----------
export function ambulanceMesh() {
  const W_ = 0xf4f6f7, RD = 0xd0202a, GL = 0x1d2a35, DK = 0x2b3035, TI = 0x18191b;
  const parts = [[P.box(2.2, 2.3, 4.0, 0, 1.55, -0.6), W_], [P.box(2.22, 0.3, 4.02, 0, 1.2, -0.6), RD], [P.box(2.1, 1.3, 1.6, 0, 1.0, 2.15), W_],
    [P.box(1.9, 0.6, 1.0, 0, 1.75, 2.3), GL], [P.box(2.0, 0.06, 1.2, 0, 2.08, 2.0), W_], [P.box(2.0, 0.3, 0.1, 0, 0.45, 2.98), DK],
    [P.box(2.0, 1.6, 0.04, 0, 1.6, -2.62), 0xe9ecee], [P.box(0.04, 1.6, 0.05, 0, 1.6, -2.64), DK]];
  for (const [x, z] of [[-1.0, 2.1], [1.0, 2.1], [-1.0, -1.6], [1.0, -1.6]]) parts.push([P.cyl(0.42, 0.3, x, 0.42, z, 0, 0, Math.PI / 2), TI]);
  for (const sx of [1, -1]) parts.push([P.box(0.02, 0.18, 0.7, sx * 1.115, 2.0, -0.6), RD], [P.box(0.02, 0.7, 0.18, sx * 1.115, 2.0, -0.6), RD]);
  const g = new THREE.Group();
  g.add(new THREE.Mesh(mergeColored(parts), M.vc));
  const lr = new THREE.MeshBasicMaterial({ color: 0xff2020 }), lb = new THREE.MeshBasicMaterial({ color: 0x2060ff });
  const bar = (mat, x) => { const o = new THREE.Mesh(G.box, mat); o.position.set(x, 2.76, 1.4); o.scale.set(0.7, 0.12, 0.25); g.add(o); return o; };
  g.userData.lights = [bar(lr, -0.5), bar(lb, 0.5)];
  g.userData.lightMats = [lr, lb];
  return g;
}
