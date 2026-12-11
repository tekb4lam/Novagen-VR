import * as THREE from 'three';
import { B, SITE, CORR, R, ROOMS, PLATFORM, ZONES, TUBE_Y } from './config.js';
import { Batcher, G, M, CanvasPanel, makeSign, emissiveMat, FONT, roundRect } from './util.js';
import { S } from './state.js';
import { A, pbr, machine, propInstances, hasProp } from './assets.js';
import { mats, chair, keyboard, monitor, officeScreens, rackTexture } from './interiors.js';
import * as E from './equipment.js';

// Hospital NovaGen: un nivel, 128 x 56 m, muros a escala real (plafón a 3.2 m), pasillo principal E-O de 4 m.
const CH = B.ch, T = 0.15, DOOR_H = 2.2;
const TRIMS = {};
const IVS = [];
// poste de suero: modelo de Sketchfab instanciado si está, si no el procedural
function iv(sb, x, z) { if (hasProp('suero_sk')) IVS.push([x, 0, z, (x * 7.3) % 6.28]); else E.ivPole(sb, x, z, true); }
const rp = (r) => ({ cx: (r.x0 + r.x1) / 2, cz: (r.z0 + r.z1) / 2, w: r.x1 - r.x0, d: r.z1 - r.z0 });

export function buildWorld(scene) {
  IVS.length = 0;
  const W = { nodes: {}, zoneSigns: {}, screens: {}, people: [], dyn: {}, beaconPos: [], bedside: [], patients: [] };
  const sb = new Batcher();
  const root = new THREE.Group(); root.name = 'static';
  scene.add(root);
  const e = E.emats(), im = mats();

  // ---------- Materiales de edificio ----------
  // piso vinílico clínico (mosaico de 2 m), pintura de muro y plafón reticular 60 x 60 (texturas en tools/texturas_hospital.py)
  const tile = pbr('vinilo', 2, { color: new THREE.Color(0.68, 0.69, 0.68), metalness: 0, roughness: 1.3, envMapIntensity: 0.3 }) || new THREE.MeshLambertMaterial({ color: 0xdfe2e0 });
  const vin = pbr('vinilo', 2, { metalness: 0, roughness: 1.3, envMapIntensity: 0.3 });
  const plaster = pbr('pintura', 1, { lambert: true, color: 0xf3f4f2, emissive: 0x7c7d7a }) || new THREE.MeshLambertMaterial({ color: 0xeef0ef }); plaster.name = 'muro';
  // zoclo sanitario, lambrín de protección y pasamanos de los pasillos
  const skirt = new THREE.MeshLambertMaterial({ color: 0x7f8f9c }); skirt.name = 'marco';
  const wains = new THREE.MeshLambertMaterial({ color: 0xdbe6ee, emissive: 0x4a5258 }); wains.name = 'marco';
  const rail = new THREE.MeshStandardMaterial({ color: 0xd9c7a6, roughness: 0.55 }); rail.name = 'marco';
  const outWall = new THREE.MeshLambertMaterial({ color: 0xdde3e8 }); outWall.name = 'fachada';
  const pave = pbr('floor', 4, { color: new THREE.Color(1.35, 1.38, 1.4), metalness: 0, envMapIntensity: 0.5 }) || M.concrete;
  const ceil = pbr('techo', 1.2, { basic: true, color: 0xdde1e3 }) || new THREE.MeshBasicMaterial({ color: 0xd9dee2 }); ceil.name = 'plafon';
  const off = (c, f = -1) => new THREE.MeshLambertMaterial({ color: c, polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f });
  // pisos por zona: el mismo vinilo con otro tono (quirófano verde, laboratorio azul claro, SOC y centro de datos grises)
  const offV = (c) => vin ? Object.assign(vin.clone(), { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }, { color: new THREE.Color(c) }) : off(c);
  const FL = { lab: offV(0xc9d8e4), qx: offV(0xaed6c9), dc: offV(0x9ea7ad), bio: offV(0xd3e2df), soc: offV(0x4a5a6a), urgBay: offV(0xd2dde4), corr: offV(0xc9c4b8), corrLine: [off(0x2e9d6a, -2), off(0x2563a8, -2), off(0xd04a3a, -2)] };
  const trim = new THREE.MeshStandardMaterial({ color: 0x6d7f8f, metalness: 0.4, roughness: 0.5 }); trim.name = 'marco';
  const accent = { urg: 0xd64541, enf: 0x2a9d8f, hab: 0x2a9d8f, qx: 0x3f8f6b, hub: 0x7d6ba8, lab: 0x2563a8, bio: 0xf2a900, farm: 0x2e9d6a, dc: 0x37474f, soc: 0x37474f };

  // ---------- Exterior: terreno, banquetas, vialidad, estacionamiento ----------
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(SITE.x1 - SITE.x0 + 40, SITE.z1 - SITE.z0 + 40), e.grass);
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.02, (SITE.z0 + SITE.z1) / 2); root.add(ground);
  const padW = B.x1 - B.x0 + 16, padD = B.z1 - B.z0 + 16;
  for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) if (pave[k]) { pave[k] = pave[k].clone(); pave[k].repeat.set(padW / 4, padD / 4); pave[k].needsUpdate = true; }
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(padW, padD), pave); pad.rotation.x = -Math.PI / 2; pad.position.y = -0.01; root.add(pad);
  // vialidad norte (ambulancias) y sur (estacionamiento)
  sb.box(152, 0.02, 8, e.asphalt, 0, 0.0, -46); sb.box(8, 0.02, 10, e.asphalt, 53, 0.0, -41);
  for (let x = -72; x < 76; x += 6) sb.box(3, 0.022, 0.15, e.lineW, x, 0.001, -46);
  sb.box(60, 0.02, 12, e.asphalt, 44, 0.0, 40);
  for (let x = 16; x < 74; x += 2.8) { sb.box(0.12, 0.022, 4.6, e.lineW, x, 0.001, 37.4); sb.box(0.12, 0.022, 4.6, e.lineW, x, 0.001, 42.6); }
  const carMats = [0x8a1c2b, 0xd9d9d9, 0x24446e].map((c) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.55, roughness: 0.35 }));
  [[18.2, 37.4], [21, 37.4], [26.6, 37.4], [32.2, 37.4], [40.6, 42.6], [46.2, 42.6], [57.4, 37.4], [63, 42.6]].forEach(([x, z], i) => E.car(sb, x + 1.4, z, i % 2 ? Math.PI : 0, carMats[i % 3]));
  // árboles perimetrales
  const tl = [];
  for (let x = -72; x <= 72; x += 9) { tl.push([x, 33 + (x % 2), 1 + ((x * 7) % 3) * 0.15]); if (Math.abs(x - 53) > 8) tl.push([x + 3, -37, 0.9 + ((x * 3) % 4) * 0.08]); }
  for (let z = -30; z <= 30; z += 8) { tl.push([-70, z, 1.0]); tl.push([70, z + 3, 1.1]); }
  E.trees(root, tl.filter(([x, z]) => !(x > -8 && x < 8 && z > 30) && !(x > 12 && z > 30 && z < 46)));

  // ---------- Piso interior y pisos especiales ----------
  for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) if (tile[k]) tile[k].repeat.set((B.x1 - B.x0) / 2, (B.z1 - B.z0) / 2);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(B.x1 - B.x0, B.z1 - B.z0), tile);
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.005; floor.name = 'floor'; root.add(floor);
  const fz = (r, mat) => { const q = rp(r); sb.add(G.planeM, mat, q.cx, 0.012, q.cz, -Math.PI / 2, 0, 0, q.w, q.d, 1); };
  fz({ x0: -8, x1: 14, z0: -28, z1: -2 }, FL.lab); fz({ x0: -32, x1: -20, z0: 8, z1: 20 }, FL.qx);
  fz({ x0: -50, x1: -30, z0: -28, z1: -14 }, FL.dc); fz({ x0: -62, x1: -44, z0: 12, z1: 27.8 }, FL.bio); fz(R.soc, FL.soc); fz({ x0: 14.1, x1: 42, z0: -27.9, z1: -22.0 }, FL.urgBay); fz({ x0: B.x0, x1: B.x1, z0: CORR.z0, z1: CORR.z1 }, FL.corr); fz({ x0: ROOMS.x0, x1: B.x1, z0: ROOMS.corr.z0, z1: ROOMS.corr.z1 }, FL.corr);
  // líneas guía en el pasillo (verde Urgencias, azul Laboratorio/Farmacia, rojo Quirófano)
  FL.corrLine.forEach((m, i) => sb.add(G.plane, m, 0, 0.014, -1.2 + i * 0.25, -Math.PI / 2, 0, 0, B.x1 - B.x0 - 2, 0.12, 1));

  // ---------- Muros (con vanos de puerta) ----------
  const doorTrim = (x, z, w, alongX, col) => {
    const mat = col ? (TRIMS[col] || (TRIMS[col] = Object.assign(new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 }), { name: 'marco' }))) : trim;
    if (alongX) { sb.box(w + 0.16, 0.1, T + 0.04, mat, x, DOOR_H + 0.05, z); sb.box(0.08, DOOR_H, T + 0.04, mat, x - w / 2 - 0.04, DOOR_H / 2, z); sb.box(0.08, DOOR_H, T + 0.04, mat, x + w / 2 + 0.04, DOOR_H / 2, z); }
    else { sb.box(T + 0.04, 0.1, w + 0.16, mat, x, DOOR_H + 0.05, z); sb.box(T + 0.04, DOOR_H, 0.08, mat, x, DOOR_H / 2, z - w / 2 - 0.04); sb.box(T + 0.04, DOOR_H, 0.08, mat, x, DOOR_H / 2, z + w / 2 + 0.04); }
  };
  const segs = (a0, a1, gaps) => {
    const g = gaps.slice().sort((p, q) => p[0] - q[0]), out = [];
    let a = a0;
    for (const [s, t] of g) { if (s > a) out.push([a, s]); a = Math.max(a, t); }
    if (a < a1) out.push([a, a1]);
    return out;
  };
  // gaps: [a, b, opts] ; opts.full = vano completo sin dintel
  const wallX = (x0, x1, z, gaps = [], mat = plaster, h = CH, col = null) => {
    for (const [a, b] of segs(x0, x1, gaps)) { sb.box(b - a, h, T, mat, (a + b) / 2, h / 2, z); if (mat === plaster) sb.box(b - a, 0.1, T + 0.03, skirt, (a + b) / 2, 0.05, z); }
    for (const [a, b, o] of gaps) { if (o && o.full) continue; sb.box(b - a, h - DOOR_H, T, mat, (a + b) / 2, (h + DOOR_H) / 2, z); doorTrim((a + b) / 2, z, b - a, true, col); }
  };
  const wallZ = (z0, z1, x, gaps = [], mat = plaster, h = CH, col = null) => {
    for (const [a, b] of segs(z0, z1, gaps)) { sb.box(T, h, b - a, mat, x, h / 2, (a + b) / 2); if (mat === plaster) sb.box(T + 0.03, 0.1, b - a, skirt, x, 0.05, (a + b) / 2); }
    for (const [a, b, o] of gaps) { if (o && o.full) continue; sb.box(T, h - DOOR_H, b - a, mat, x, (h + DOOR_H) / 2, (a + b) / 2); doorTrim(x, (a + b) / 2, b - a, false, col); }
  };
  // muro con ventanal: zócalo, vidrio y dintel
  const glassX = (x0, x1, z, gaps = [], sill = 0.9, top = 2.5) => {
    for (const [a, b] of segs(x0, x1, gaps)) {
      sb.box(b - a, sill, T, plaster, (a + b) / 2, sill / 2, z); sb.box(b - a, CH - top, T, plaster, (a + b) / 2, (CH + top) / 2, z);
      sb.box(b - a, top - sill, 0.02, e.glass, (a + b) / 2, (sill + top) / 2, z);
      for (let x = a; x <= b + 0.01; x += Math.max(1.2, (b - a) / Math.round((b - a) / 1.5))) sb.box(0.06, top - sill, 0.08, trim, Math.min(x, b), (sill + top) / 2, z);
    }
    for (const [a, b] of gaps) { sb.box(b - a, CH - DOOR_H, T, plaster, (a + b) / 2, (CH + DOOR_H) / 2, z); doorTrim((a + b) / 2, z, b - a, true); }
  };
  const glassZ = (z0, z1, x, gaps = [], sill = 0.9, top = 2.5) => {
    for (const [a, b] of segs(z0, z1, gaps)) {
      sb.box(T, sill, b - a, plaster, x, sill / 2, (a + b) / 2); sb.box(T, CH - top, b - a, plaster, x, (CH + top) / 2, (a + b) / 2);
      sb.box(0.02, top - sill, b - a, e.glass, x, (sill + top) / 2, (a + b) / 2);
      for (let z = a; z <= b + 0.01; z += Math.max(1.2, (b - a) / Math.round((b - a) / 1.5))) sb.box(0.08, top - sill, 0.06, trim, x, (sill + top) / 2, Math.min(z, b));
    }
    for (const [a, b] of gaps) { sb.box(T, CH - DOOR_H, b - a, plaster, x, (CH + DOOR_H) / 2, (a + b) / 2); doorTrim(x, (a + b) / 2, b - a, false); }
  };

  // Fachada (3.6 m) con banda de ventanas; accesos: principal (este, pasillo) y ambulancias (norte de Urgencias)
  const facadeX = (x0, x1, z, gaps) => {
    for (const [a, b] of segs(x0, x1, gaps)) {
      sb.box(b - a, 1.0, 0.3, outWall, (a + b) / 2, 0.5, z); sb.box(b - a, 1.0, 0.3, outWall, (a + b) / 2, B.h - 0.5, z);
      sb.box(b - a, 1.6, 0.04, e.glass, (a + b) / 2, 1.8, z);
      for (let x = a; x <= b; x += 3) sb.box(0.12, 1.6, 0.3, trim, x, 1.8, z);
    }
    for (const [a, b] of gaps) sb.box(b - a, B.h - 2.6, 0.3, outWall, (a + b) / 2, 2.6 + (B.h - 2.6) / 2, z);
  };
  const facadeZ = (z0, z1, x, gaps) => {
    for (const [a, b] of segs(z0, z1, gaps)) {
      sb.box(0.3, 1.0, b - a, outWall, x, 0.5, (a + b) / 2); sb.box(0.3, 1.0, b - a, outWall, x, B.h - 0.5, (a + b) / 2);
      sb.box(0.04, 1.6, b - a, e.glass, x, 1.8, (a + b) / 2);
      for (let z = a; z <= b; z += 3) sb.box(0.3, 1.6, 0.12, trim, x, 1.8, z);
    }
    for (const [a, b] of gaps) sb.box(0.3, B.h - 2.6, b - a, outWall, x, 2.6 + (B.h - 2.6) / 2, (a + b) / 2);
  };
  facadeX(B.x0, B.x1, B.z0, [[50, 56]]);
  facadeX(B.x0, B.x1, B.z1, []);
  facadeZ(B.z0, B.z1, B.x1, [[-2, 2]]);
  facadeZ(B.z0, B.z1, B.x0, []);
  // puertas de vidrio (acceso principal y ambulancias) y letreros de fachada
  sb.box(0.06, 2.6, 4, e.glass, B.x1 - 0.1, 1.3, 0); sb.box(6, 2.6, 0.06, e.glass, 53, 1.3, B.z0 + 0.1);
  const facadeSign = makeSign(['HOSPITAL NOVAGEN', 'Acceso principal'], 6, { w: 1024, h: 256, bg: '#0f3b5f', stripe: '#38e1ff' });
  facadeSign.position.set(B.x1 + 0.17, 3.0, 0); facadeSign.rotation.y = Math.PI / 2; root.add(facadeSign);
  const urgSign = makeSign(['URGENCIAS', 'Acceso de ambulancias'], 5, { w: 1024, h: 256, bg: '#b3121f', stripe: '#ffffff' });
  urgSign.position.set(53, 3.0, B.z0 - 0.17); urgSign.rotation.y = Math.PI; root.add(urgSign);
  W.dyn.divertSign = makeSign(['URGENCIAS EN DESVÍO', 'Sistemas fuera de servicio'], 5, { w: 1024, h: 256, bg: '#ffb020', fg: '#1a1a1a', sizes: [100, 50] });
  W.dyn.divertSign.position.set(53, 1.6, -37.5); W.dyn.divertSign.rotation.y = Math.PI; W.dyn.divertSign.visible = false; root.add(W.dyn.divertSign);
  // cobertizo de ambulancias (cubierta translúcida para no tapar la vista elevada)
  for (const [x, z] of [[47, -39], [59, -39], [47, -29], [59, -29]]) sb.cyl(0.12, 4.4, e.steel, x, 2.2, z);
  sb.box(13, 0.06, 11, new THREE.MeshStandardMaterial({ color: 0xd8eef8, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }), 53, 4.45, -34);
  sb.box(13, 0.2, 0.2, e.steel, 53, 4.35, -39); sb.box(13, 0.2, 0.2, e.steel, 53, 4.35, -29);

  // Pasillo principal (muros norte z=-2 y sur z=+2)
  wallX(B.x0, B.x1, CORR.z0, [[-58, -56.2], [-41, -39.2], [-20.5, -18.5], [-15.3, -12.7], [-8, 14, { full: true }], [18, 30, { full: true }]], plaster);
  glassX(-8, 14, CORR.z0 - 0.001, [[2, 4]]);
  wallX(B.x0, B.x1, CORR.z1, [[-53, -51.2], [-27.2, -24.8], [-11.8, 3.8, { full: true }], [5.5, 17.5, { full: true }]], plaster);
  // lambrín de protección (0.1–1.1 m) y pasamanos (0.9 m) del lado del pasillo; side = +1 si el pasillo queda hacia +z
  const corridorTrim = (x0, x1, z, gaps, side) => {
    for (const [a, b] of segs(x0, x1, gaps)) {
      if (b - a < 0.4) continue;
      const m = (a + b) / 2, w = b - a;
      sb.box(w, 1.0, 0.012, wains, m, 0.6, z + side * (T / 2 + 0.006));
      sb.box(w - 0.1, 0.1, 0.05, rail, m, 0.92, z + side * (T / 2 + 0.06));
      for (let x = a + 0.4; x < b - 0.2; x += 1.6) sb.box(0.04, 0.04, 0.05, trim, x, 0.92, z + side * (T / 2 + 0.03));
    }
  };
  corridorTrim(B.x0, B.x1, CORR.z0, [[-58, -56.2], [-41, -39.2], [-20.5, -18.5], [-15.3, -12.7], [-8, 14], [18, 30], ...[-45, -15, 15, 45].map((x) => [x - 0.35, x + 0.35])], 1);
  corridorTrim(B.x0, B.x1, CORR.z1, [[-53, -51.2], [-27.2, -24.8], [-11.8, 3.8], [5.5, 17.5], [-35.4, -34.6], ...[-30, 0.5, 30, 58].map((x) => [x - 0.35, x + 0.35])], -1);
  W.dyn.corridorTrim = corridorTrim;
  // la pared norte de laboratorio es de vidrio: quitar el muro sólido duplicado se hace evitando ese tramo
  // Divisiones norte (x = -50, -30, -8, 14)
  wallZ(B.z0, CORR.z0, R.soc.x1); wallZ(B.z0, CORR.z0, R.dc.x1); wallZ(B.z0, CORR.z0, R.farm.x1); wallZ(B.z0, CORR.z0, R.lab.x1, [[-12, -9]]);
  // Divisiones sur (x = -40, -12, 4, 19)
  wallZ(CORR.z1, B.z1, R.bio.x1); wallZ(CORR.z1, B.z1, R.qx.x1); wallZ(CORR.z1, B.z1, R.hub.x1, [[14, 17]]);
  wallZ(CORR.z1, B.z1, R.enf.x1, [[ROOMS.corr.z0, ROOMS.corr.z1, { full: true }]]);

  // ---------- Plafones (vistos desde abajo; desde la vista elevada no se dibujan) y luminarias ----------
  const ceilRects = [R.soc, R.dc, R.farm, R.lab, R.urg, R.bio, R.qx, R.hub, R.enf, R.hab, { x0: B.x0, x1: B.x1, z0: CORR.z0, z1: CORR.z1 }];
  for (const r of ceilRects) {
    const q = rp(r);
    sb.add(G.planeM, ceil, q.cx, CH, q.cz, Math.PI / 2, 0, 0, q.w, q.d, 1);
    for (let x = r.x0 + 1.8; x < r.x1 - 0.5; x += 3.0) for (let z = r.z0 + 1.8; z < r.z1 - 0.5; z += 3.0) sb.add(G.plane, M.lightPanel, x, CH - 0.01, z, Math.PI / 2, 0, 0, 0.6, 0.6, 1);
  }

  // ================= ZONAS =================
  buildUrgencias(W, sb, root, { wallX, wallZ, glassX, glassZ, e, im, plaster });
  buildEnfermeria(W, sb, root, { wallX, wallZ, e, im });
  buildHabitaciones(W, sb, root, { wallX, wallZ, e, plaster });
  buildQuirofano(W, sb, root, { wallX, wallZ, glassX, glassZ, e, plaster });
  buildHub(W, sb, root, { e, im });
  buildLab(W, sb, root, { wallX, wallZ, e, im });
  buildBio(W, sb, root, { wallX, wallZ, glassZ, glassX, e, plaster });
  buildFarmacia(W, sb, root, { wallX, wallZ, glassX, glassZ, e, im, plaster });
  buildDC(W, sb, root, { wallX, glassX, e, im });
  buildSOC(W, sb, root, { e, im });
  buildPlatform(W, sb, root, e);
  buildTube(W, sb, e);

  // ---------- Letreros de zona (estado) sobre el pasillo ----------
  const signAt = { soc: [-57.1, -2, 0], dc: [-44, -14, 0], ia: [-40.1, -2, 0], farm: [-19.5, -2, 0], frio: [-12.5, -19.6, 0], lab: [3, -2, 0], urg: [24, -2, 0], it: [-47.5, -14, 0],
    bio: [-52.1, 2, Math.PI], qx: [-26, 2, Math.PI], hub: [-4, 26, 0, 0.6], enf: [11.5, 26.0, 0, 0.75], hab: [19.1, 13, Math.PI / 2, 1] };
  for (const id in ZONES) {
    const a = signAt[id]; if (!a) continue;
    const p = new CanvasPanel(1024, 300, 2.3);
    const dz = a[2] === 0 ? 0.1 : a[2] === Math.PI ? -0.1 : 0;
    p.mesh.position.set(a[0] + (a[2] === Math.PI / 2 ? 0.1 : 0), a[3] ? 2.5 : 2.72, a[1] + dz);
    p.mesh.rotation.y = a[2];
    if (id === 'ia' || id === 'dc' || id === 'it') { p.mesh.position.y = 2.72; }
    root.add(p.mesh);
    W.zoneSigns[id] = p;
  }
  // letreros de flujo en el pasillo (señalética "A → B")
  const flow = [[-30, 'Farmacia → Pisos (AGV de medicamentos)'], [8, 'Urgencias → Laboratorio (tubo neumático)'], [40, '← Laboratorio · Quirófano · Biolab  |  Urgencias →']];
  for (const [x, t] of flow) {
    const s = makeSign([t], 2.6, { w: 1024, h: 128, bg: '#0f3b5f', sizes: [52], double: true });
    s.position.set(x, 2.75, 0); s.rotation.y = Math.PI / 2; root.add(s);
    sb.box(0.02, 0.3, 0.02, e.steel, x, 3.05, -1.0); sb.box(0.02, 0.3, 0.02, e.steel, x, 3.05, 1.0);
  }
  // balizas de emergencia (pasillo y zonas)
  for (let x = -58; x <= 58; x += 14) W.beaconPos.push(new THREE.Vector3(x, CH - 0.15, 0));

  sb.build(root);
  buildProps(W, root);
  return W;
}

// ---------- utilidades de pantallas ----------
function panelAt(root, pw, ph, ww, x, y, z, ry) {
  const p = new CanvasPanel(pw, ph, ww);
  p.mesh.position.set(x, y, z); p.mesh.rotation.y = ry; root.add(p.mesh);
  return p;
}
const frameFor = (sb, mat, x, y, z, ry, w, h) => sb.add(G.box, mat, x - Math.sin(ry) * 0.03, y, z - Math.cos(ry) * 0.03, 0, ry, 0, w + 0.08, h + 0.08, 0.05);

// ================= URGENCIAS (x 14..64, z -28..-2) =================
function buildUrgencias(W, sb, root, { wallX, wallZ, e, im }) {
  // mostrador de admisión (frente al pasillo) con PC de la víctima de phishing
  E.counter(sb, 20, 26, -7, 0, 1.05);
  const scr = officeScreens();
  const adm = new CanvasPanel(512, 320, 0.52);
  monitor(sb, root, 22.4, 0.76, -7.2, Math.PI, adm.mat, 0.52, 0.32);
  W.screens.adm = adm;
  monitor(sb, root, 24.6, 0.76, -7.2, Math.PI, scr[2], 0.52, 0.32);
  keyboard(sb, 22.4, 0.78, -7.5, Math.PI); keyboard(sb, 24.6, 0.78, -7.5, Math.PI);
  chair(sb, 22.4, 0, -8.15, 0); chair(sb, 24.6, 0, -8.15, 0);
  W.people.push({ outfit: 'office', x: 22.4, z: -8.15, yaw: 0, seated: true }, { outfit: 'nurse', x: 24.6, z: -8.15, yaw: 0, seated: true });
  W.nodes.adm = new THREE.Vector3(22.4, 1.2, -7.2);
  const admSign = makeSign(['ADMISIÓN'], 2.4, { w: 1024, h: 200, bg: '#b3121f', sizes: [110], double: true });
  admSign.position.set(23, 2.75, -7.2); root.add(admSign);
  // kiosco del asistente virtual (agente externo de IA)
  sb.box(0.6, 1.1, 0.4, e.white, 28.6, 0.55, -4.2); sb.box(0.7, 0.9, 0.1, e.dark, 28.6, 1.55, -4.15, 0, -0.15);
  const k = new CanvasPanel(400, 512, 0.55); k.mesh.position.set(28.6, 1.55, -4.09); k.mesh.rotation.set(-0.15, 0, 0); root.add(k.mesh);
  W.screens.kiosk = k; W.nodes.kiosk = new THREE.Vector3(28.6, 1.4, -4.2);
  // sala de espera
  if (hasProp('silla_espera_sk')) W.dyn.benches = [-5.4, -7.2, -9.0].flatMap((z) => [[34.77, 0, z, -Math.PI / 2], [37.23, 0, z, -Math.PI / 2]]);
  else for (const z of [-5.4, -7.2, -9.0]) E.waitingChairs(sb, 36, z, 8, Math.PI, z === -7.2 ? e.seatOr : e.seat);
  W.people.push({ outfit: 'visitor', x: 34.13, z: -7.2, yaw: 0, seated: true }, { outfit: 'patient', x: 37.85, z: -5.4, yaw: 0, seated: true }, { outfit: 'visitor', x: 35.37, z: -9.0, yaw: 0, seated: true, variant: 1 });
  const tvU = panelAt(root, 768, 432, 1.6, 36, 2.3, -11.55, 0); W.screens.tvUrg = tvU;
  frameFor(sb, im.bezel, 36, 2.3, -11.55, 0, 1.6, 0.9); sb.box(0.06, 0.4, 0.06, e.steel, 36, 3.0, -11.62);
  W.nodes.guest = new THREE.Vector3(33, 2.95, -8);
  sb.box(0.3, 0.05, 0.3, e.white, 33, 3.17, -8); // AP Wi-Fi de invitados
  // cubículos de triage con cortinas (pared norte)
  for (let i = 0; i < 7; i++) {
    const x0 = 15.2 + i * 3.8, x1 = x0 + 3.6, cx = (x0 + x1) / 2;
    const curtModel = hasProp('cortina_monitor_sk');
    if (curtModel) (W.dyn.curtains = W.dyn.curtains || []).push([cx, 0, -25.3, 0]); else E.curtainBay(sb, x0, x1, -27.8, -22.2, 0.55);
    E.bed(sb, cx, -25.6, 0, { patient: i % 3 !== 2 });
    iv(sb, cx + 1.0, -26.6);
    if (!curtModel) { const p = new CanvasPanel(256, 192, 0.42); W.bedside.push({ panel: p, mesh: E.vitalsMount(sb, root, cx - 0.9, 1.7, -27.6, 0, p.mat), idx: W.bedside.length, zone: 'urg' }); }
    if (i % 3 !== 2) W.patients.push({ x: cx, z: -25.6 + 0.85, yaw: 0, y: 0.72, zone: 'urg', bay: i, bed: curtModel ? -1 : W.bedside.length - 1 });
  }
  W.people.push({ outfit: 'doctor', x: 20.6, z: -23.6, yaw: Math.PI, mode: 'work' }, { outfit: 'nurse', x: 28.6, z: -23.4, yaw: Math.PI - 0.3, mode: 'work' }, { outfit: 'nurse', x: 39.6, z: -23.5, yaw: Math.PI + 0.2 });
  // sala de choque / reanimación junto al acceso de ambulancias
  E.bed(sb, 59.5, -20.5, Math.PI / 2, {}); iv(sb, 60.6, -22);
  const shockP = new CanvasPanel(256, 192, 0.42);
  W.bedside.push({ panel: shockP, mesh: E.vitalsMount(sb, root, 63.7, 1.7, -21.5, -Math.PI / 2, shockP.mat), idx: W.bedside.length, zone: 'urg' });
  const bay = makeSign(['REANIMACIÓN'], 2.4, { w: 1024, h: 200, bg: '#b3121f', sizes: [110] }); bay.position.set(63.85, 2.6, -20.5); bay.rotation.y = -Math.PI / 2; root.add(bay);
  // estación de enfermería de urgencias
  E.counter(sb, 44, 50, -12, 0, 1.05);
  monitor(sb, root, 46, 0.76, -12.2, Math.PI, officeScreens()[3], 0.52, 0.32);
  chair(sb, 46, 0, -13.1, 0); W.people.push({ outfit: 'nurse', x: 46, z: -13.1, yaw: 0, seated: true });
  // tablero de operación (KPIs) en el muro oeste de Urgencias
  const kpi = panelAt(root, 1024, 600, 3.4, 14.16, 1.85, -12, Math.PI / 2);
  frameFor(sb, im.bezel, 14.16, 1.85, -12, Math.PI / 2, 3.4, 2.0);
  W.screens.kpi = kpi;
  W.dyn.stretcherPath = [[53, -32.2], [53, -27.5], [55, -23], [58.6, -20.6]];
  W.dyn.ambulance = { road: -46, bayZ: -36.2, x: 53 };
  W.dyn.triageDelay = { x: 34.9 + 1.8, z: -25.6 };
}

// ================= CENTRAL DE ENFERMERÍA (x 4..19, z 2..28) =================
function buildEnfermeria(W, sb, root, { e, im }) {
  // mostrador en U
  E.counter(sb, 6.5, 16.5, 10.2, 0, 1.05);
  sb.box(0.6, 1.05, 3.4, e.wood, 6.2, 0.525, 12.0); sb.box(0.6, 1.05, 3.4, e.wood, 16.8, 0.525, 12.0);
  const scr = officeScreens();
  for (const [x, i] of [[8.6, 0], [11.5, 1], [14.4, 2]]) {
    monitor(sb, root, x, 0.76, 10.55, 0, scr[[3, 2, 3][i]], 0.52, 0.32); keyboard(sb, x, 0.78, 10.95, 0);
    chair(sb, x, 0, 11.7, Math.PI);
  }
  W.people.push({ outfit: 'nurse', x: 8.6, z: 11.7, yaw: Math.PI, seated: true }, { outfit: 'nurse', x: 14.4, z: 11.7, yaw: Math.PI, seated: true }, { outfit: 'doctor', x: 12.2, z: 13.4, yaw: Math.PI + 0.25 });
  // muro de la central de monitoreo (todas las camas) frente al personal
  const cw = panelAt(root, 1536, 640, 6.2, 11.5, 1.95, 15.9, Math.PI);
  frameFor(sb, im.bezel, 11.5, 1.95, 15.9, Math.PI, 6.2, 2.6);
  sb.box(6.6, 3.0, 0.2, e.dark, 11.5, 1.5, 16.1);
  W.screens.central = cw;
  W.nodes.central = new THREE.Vector3(11.5, 1.4, 15.6);
  const t = makeSign(['CENTRAL DE MONITOREO'], 3.2, { w: 1024, h: 160, bg: '#0f3b5f', sizes: [90] });
  t.position.set(11.5, 3.0, 15.75); t.rotation.y = Math.PI; root.add(t);
  // carro de medicamentos y punto de entrega del AGV
  if (!hasProp('carro_medico_sk')) { sb.box(0.6, 1.0, 0.9, e.blue, 6.3, 0.5, 5.6); sb.box(0.62, 0.04, 0.92, e.white, 6.3, 1.02, 5.6); }
  const dk = makeSign(['ENTREGA AGV · FARMACIA'], 1.8, { w: 1024, h: 160, bg: '#2e9d6a', sizes: [80] }); dk.position.set(4.12, 2.0, 6.5); dk.rotation.y = Math.PI / 2; root.add(dk);
  sb.add(G.plane, new THREE.MeshLambertMaterial({ color: 0x2e9d6a, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 9, 0.015, 6.5, -Math.PI / 2, 0, 0, 1.4, 1.8, 1);
  // sala de espera familiar al fondo
  if (hasProp('silla_espera_sk')) (W.dyn.benches = W.dyn.benches || []).push([10.6, 0, 24.5, Math.PI / 2], [13.06, 0, 24.5, Math.PI / 2]); else E.waitingChairs(sb, 11.5, 24.5, 6, Math.PI, null);
  W.people.push({ outfit: 'visitor', x: 10.57, z: 24.5, yaw: Math.PI, seated: true, variant: 2 });
}

// ================= HABITACIONES (x 19..64) =================
function buildHabitaciones(W, sb, root, { wallX, wallZ, e, plaster }) {
  const { x0, w, n, rowN, corr, rowS } = ROOMS;
  // muros del pasillo interno con puertas
  const doorsN = [], doorsS = [];
  for (let i = 0; i < n; i++) { const a = x0 + i * w + 1.0; doorsN.push([a, a + 1.4]); doorsS.push([a, a + 1.4]); }
  wallX(x0, 64, corr.z0, doorsN, undefined, undefined, 0x2a9d8f);
  wallX(x0, 64, corr.z1, doorsS, undefined, undefined, 0x2a9d8f);
  W.dyn.corridorTrim(x0, 64, corr.z0, doorsN, 1); W.dyn.corridorTrim(x0, 64, corr.z1, doorsS, -1);
  wallX(x0, 64, rowS.z1, [[61, 62.4]]);
  for (let i = 1; i < n; i++) { const x = x0 + i * w; wallZ(rowN.z0, rowN.z1, x); wallZ(rowS.z0, rowS.z1, x); }
  wallZ(rowN.z0, rowN.z1, x0); wallZ(rowS.z0, rowS.z1, x0);
  const occupied = [1, 1, 1, 0, 1, 1, 1, 0, 1, 1];
  for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) {
    const rx = x0 + i * w, N = r === 0, idx = r * n + i;
    const bz = N ? rowN.z0 + 1.45 : rowS.z1 - 1.45, ry = N ? 0 : Math.PI;
    const bx = rx + 4.6;
    const occ = occupied[idx];
    E.bed(sb, bx, bz, ry, { patient: occ });
    iv(sb, bx - 0.9, bz + (N ? -0.6 : 0.6));
    // baño
    const bz0 = N ? rowN.z1 - 3.2 : rowS.z0, bz1 = N ? rowN.z1 : rowS.z0 + 3.2;
    sb.box(2.6, CH, 0.12, plaster, rx + w - 1.3, CH / 2, N ? bz0 : bz1); sb.box(0.12, CH, 3.2, plaster, rx + w - 2.6, CH / 2, (bz0 + bz1) / 2);
    // sillón y buró
    (W.dyn.armchairs = W.dyn.armchairs || []).push([rx + 2.0, 0, bz + (N ? 1.4 : -1.4), Math.PI / 2]);
    // cabecera: riel con tomas de oxígeno, aire y vacío, luz de cabecera
    const hz = N ? rowN.z0 + 0.1 : rowS.z1 - 0.1;
    sb.box(2.4, 0.22, 0.08, e.off, bx, 1.45, hz); sb.box(2.4, 0.03, 0.09, e.lampLight, bx, 1.6, hz);
    for (const [dx, c] of [[-0.5, e.green], [-0.3, e.white], [0.3, e.yellow], [0.5, e.dark]]) sb.box(0.06, 0.06, 0.03, c, bx + dx, 1.42, hz + (N ? 0.05 : -0.05));
    // TV en la pared opuesta y closet
    sb.box(1.0, 0.6, 0.05, e.black, bx, 2.05, N ? rowN.z1 - 0.1 : rowS.z0 + 0.1); sb.box(0.94, 0.54, 0.01, e.screenDark, bx, 2.05, N ? rowN.z1 - 0.13 : rowS.z0 + 0.13);
    sb.box(0.55, 2.1, 1.2, e.wood, rx + 0.38, 1.05, N ? 7.2 : 18.8);
    sb.box(0.5, 0.75, 0.45, e.wood, bx + 0.95, 0.375, bz + (N ? -0.6 : 0.6));
    // ventana interior (luz) y número de cuarto
    const p = new CanvasPanel(256, 192, 0.42);
    const my = 1.75, mz = N ? rowN.z0 + 0.2 : rowS.z1 - 0.2;
    W.bedside.push({ panel: p, mesh: E.vitalsMount(sb, root, bx + 0.75, my, mz, ry, p.mat), idx: W.bedside.length, zone: 'hab', room: 101 + idx });
    if (occ) W.patients.push({ x: bx, z: bz + (N ? 0.85 : -0.85), yaw: ry, y: 0.72, zone: 'hab', room: 101 + idx, bed: W.bedside.length - 1 });
    const num = makeSign([String(101 + idx)], 0.5, { w: 256, h: 160, bg: '#2a9d8f', sizes: [110] });
    num.position.set(rx + 1.7, 2.45, N ? corr.z0 + 0.09 : corr.z1 - 0.09); num.rotation.y = N ? 0 : Math.PI; root.add(num);
  }
  W.people.push({ outfit: 'nurse', x: 25.3, z: 4.6, yaw: -Math.PI / 2 + 0.3, mode: 'work' }, { outfit: 'visitor', x: 39.5, z: 21.3, yaw: Math.PI / 2, variant: 3 }, { outfit: 'doctor', x: 51.6, z: 5.2, yaw: -Math.PI / 2 });
  W.nodes.tel = new THREE.Vector3(37, 2.95, 13); sb.box(0.3, 0.05, 0.3, e.white, 37, 3.17, 13);
  W.nodes.monitors = new THREE.Vector3(33.4, 1.75, 2.3);
  W.dyn.arrestRoom = { bed: 1, room: 102 };
}

// ================= QUIRÓFANO (x -40..-12) =================
function buildQuirofano(W, sb, root, { wallX, wallZ, glassX, e }) {
  // sala quirúrgica 12 x 12 m con ventana de observación al pasillo de acceso
  glassX(-32, -20, 8, [[-27, -25]], 1.0, 2.2);
  wallX(-32, -20, 20); wallZ(8, 20, -32); wallZ(8, 20, -20);
  if (!hasProp('mesa_qx_sk')) { E.orTable(sb, -26, 14.2, 0); E.surgicalLamp(sb, -26, 14.2, CH); }
  const orMon = new CanvasPanel(256, 192, 0.42);
  E.anesthesia(sb, root, -26.2, 11.7, 0, orMon.mat);
  W.screens.orMon = orMon;
  iv(sb, -24.9, 12.6);
  W.nodes.bomba = new THREE.Vector3(-24.9, 1.3, 12.6);
  // mesa de instrumental y monitores en brazo
  sb.box(1.2, 0.05, 0.6, e.steel, -24.4, 0.95, 16.6); sb.cyl(0.02, 0.9, e.chrome, -24.4, 0.47, 16.6);
  // PACS en pared este
  const pacs = panelAt(root, 1024, 512, 2.4, -20.1, 1.75, 14.2, -Math.PI / 2);
  W.screens.pacs = pacs;
  W.people.push(
    { outfit: 'surgeon', x: -26.95, z: 14.6, yaw: Math.PI / 2, mode: 'work', cap: true, helmet: 0x2f7a5a },
    { outfit: 'surgeon', x: -25.05, z: 14.4, yaw: -Math.PI / 2, mode: 'work', cap: true, helmet: 0x2f7a5a },
    { outfit: 'surgeon', x: -25.0, z: 16.5, yaw: -Math.PI / 2 - 0.4, cap: true, helmet: 0x5b7fb5 },
    { outfit: 'surgeon', x: -26.7, z: 11.0, yaw: 0, cap: true, helmet: 0x5b7fb5 },
  );
  W.orPatient = { x: -26, z: 14.2 + 0.85, yaw: 0, y: 1.02 };
  // lavabos quirúrgicos y antesala
  E.scrubSink(sb, -22.5, 6.6, 0);
  const s = makeSign(['QUIRÓFANO 1', 'Acceso restringido'], 2.4, { w: 1024, h: 256, bg: '#3f8f6b' }); s.position.set(-26, 2.75, 7.9); s.rotation.y = Math.PI; root.add(s);
  // recuperación
  E.bed(sb, -15.5, 24.5, Math.PI, {}); E.bed(sb, -36.5, 24.5, Math.PI, {});
}

// ================= HUB: ingeniería biomédica, elevadores, AGV (x -12..4) =================
function buildHub(W, sb, root, { e, im }) {
  W.dyn.biomedDesk = [-8.5, 0, 21.5, 0];
  sb.box(4.0, 0.03, 0.4, e.bench, -8.5, 1.55, 22.85); for (const x of [-10.4, -6.6]) sb.box(0.03, 0.7, 0.03, e.steel, x, 1.25, 22.9);
  const bm = new CanvasPanel(512, 320, 0.52);
  monitor(sb, root, -8.5, 0.79, 21.35, 0, bm.mat, 0.52, 0.32);
  W.screens.biomed = bm; W.nodes.biomed = new THREE.Vector3(-8.5, 1.3, 21.4);
  chair(sb, -8.5, 0, 22.6, Math.PI);
  W.people.push({ outfit: 'maint', x: -8.5, z: 22.6, yaw: Math.PI, seated: true });
  // equipos en mantenimiento (bombas y monitores)
  for (const x of [-9.8, -7.3]) { sb.box(0.18, 0.24, 0.14, e.off, x, 0.91, 21.3); sb.box(0.12, 0.08, 0.01, e.screenDark, x, 0.95, 21.38); }
  const t = makeSign(['INGENIERÍA BIOMÉDICA'], 2.6, { w: 1024, h: 160, bg: '#7d6ba8', sizes: [80] }); t.position.set(-8.5, 2.6, 22.95); t.rotation.y = Math.PI; root.add(t);
  // taller: mesas de trabajo con equipos en reparación, anaquel de refacciones y área de equipo en espera
  E.labBench(sb, -11.6, -6.4, 17.6, 0.8, true);
  for (const [x, kind] of [[-11.0, 0], [-10.2, 1], [-9.2, 0], [-8.1, 2], [-7.1, 1]]) {
    if (kind === 0) { sb.box(0.22, 0.3, 0.18, e.off, x, 1.05, 17.5); sb.box(0.14, 0.09, 0.01, e.screenDark, x, 1.1, 17.6); }
    else if (kind === 1) { sb.box(0.42, 0.32, 0.12, e.dark, x, 1.06, 17.45, 0, -0.15); sb.box(0.38, 0.27, 0.01, e.screenDark, x, 1.06, 17.52, 0, -0.15); }
    else { sb.box(0.5, 0.18, 0.4, e.off, x, 0.99, 17.5); sb.cyl(0.02, 0.5, e.chrome, x + 0.15, 1.15, 17.35); }
  }
  E.shelfFrame(sb, -11.7, -8.1, 27.55, 4, 0.45);
  for (let l = 0; l < 4; l++) for (let i = 0; i < 6; i++) sb.box(0.42, 0.22, 0.34, [e.white, e.off, e.blue][(i + l) % 3], -11.4 + i * 0.6, 0.36 + l * 0.32, 27.55);
  E.bed(sb, -1.2, 19.4, Math.PI / 2, {}); iv(sb, 1.2, 18.5); iv(sb, 1.8, 18.5); iv(sb, 2.4, 18.5);
  sb.add(G.plane, M.hazard, 0.4, 0.016, 17.9, -Math.PI / 2, 0, 0, 5.2, 0.12, 1); sb.add(G.plane, M.hazard, 0.4, 0.016, 20.6, -Math.PI / 2, 0, 0, 5.2, 0.12, 1);
  const rv = makeSign(['EQUIPO EN REVISIÓN · No usar'], 1.6, { w: 1024, h: 140, bg: '#7d6ba8', sizes: [64] }); rv.position.set(3.88, 1.9, 19.2); rv.rotation.y = -Math.PI / 2; root.add(rv);
  W.people.push({ outfit: 'maint', x: -9.6, z: 16.75, yaw: 0, mode: 'work' });
  // elevadores (fachada)
  for (const x of [-6, -2]) { sb.box(1.4, 2.2, 0.05, e.steel, x, 1.1, 27.8); sb.box(1.6, 0.1, 0.08, trimMat(), x, 2.25, 27.8); }
  const el = makeSign(['ELEVADORES'], 2.0, { w: 1024, h: 160, bg: '#37474f', sizes: [90] }); el.position.set(-4, 2.75, 27.85); el.rotation.y = Math.PI; root.add(el);
  // sillas de ruedas y camillas en espera
  W.dyn.wheelchairs = [[1.5, 0, 25.6, 0], [0.5, 0, 25.6, 0], [-0.5, 0, 25.6, 0]];
}
let _trim; const trimMat = () => _trim || (_trim = new THREE.MeshStandardMaterial({ color: 0x6d7f8f, metalness: 0.4, roughness: 0.5 }));

// ================= LABORATORIO CLÍNICO (x -8..14, z -28..-2) =================
function buildLab(W, sb, root, { e, im }) {
  // línea de automatización: banda ovalada (la anima hospital.js) y analizadores alrededor
  W.dyn.labTrack = { cx: 3, cz: -12, rx: 5.2, rz: 1.6 };
  sb.box(11, 0.9, 3.8, e.bench, 3, 0.45, -12); sb.box(11.2, 0.04, 4, e.benchTop, 3, 0.92, -12);
  const ls = new CanvasPanel(256, 192, 0.34);
  if (hasProp('analizador_la_m')) {
    W.dyn.analyzers = [[-1.5, 0, -15.3, 0], [2.5, 0, -15.3, 0], [6.8, 0, -15.3, 0], [9.75, 0, -12, -Math.PI / 2]];
    ls.mesh.position.set(-0.3, 1.55, -14.6); root.add(ls.mesh);
  } else {
    E.analyzer(sb, root, -1.5, -15.2, 0, 2.0, 1.6, 1.0, ls.mat); E.analyzer(sb, root, 2.5, -15.2, 0, 2.4, 1.7, 1.0, null); E.analyzer(sb, root, 6.8, -15.2, 0, 2.0, 1.6, 1.0, null);
    E.analyzer(sb, root, 9.6, -12, -Math.PI / 2, 1.4, 1.3, 0.9, null);
  }
  W.screens.analyzer = ls;
  // bancos con microscopios en el muro norte
  E.labBench(sb, -7, 12, -27.2, 0.8, true);
  W.dyn.microscopes = []; for (let x = -5; x < 12; x += 3) W.dyn.microscopes.push([x, 0.9, -27.15, 0]);
  // estación de LIS con técnico sentado
  E.desk(sb, -5, -20, Math.PI / 2, 1.6, 0.8);
  const lis = new CanvasPanel(512, 320, 0.52);
  monitor(sb, root, -5.2, 0.76, -20, Math.PI / 2, lis.mat, 0.52, 0.32);
  W.screens.lis = lis;
  chair(sb, -4.3, 0, -20, -Math.PI / 2);
  W.people.push({ outfit: 'pharma', x: -4.3, z: -20, yaw: -Math.PI / 2, seated: true }, { outfit: 'pharma', x: 0.4, z: -9.3, yaw: Math.PI, mode: 'work' }, { outfit: 'pharma', x: 5.6, z: -9.3, yaw: Math.PI + 0.2, mode: 'work' });
  // receptor del tubo neumático
  sb.box(0.5, 0.9, 0.4, e.off, 5.5, 1.1, -2.5); sb.box(0.36, 0.08, 0.3, e.dark, 5.5, 1.58, -2.5);
  const tb = makeSign(['TUBO NEUMÁTICO'], 1.2, { w: 1024, h: 160, bg: '#2563a8', sizes: [90] }); tb.position.set(5.5, 2.0, -2.28); root.add(tb);
  W.dyn.tubeEnd = new THREE.Vector3(5.5, 1.5, -2.5);
  W.nodes.lis = new THREE.Vector3(-5.2, 1.2, -20);
}

// ================= BIOLABORATORIO BSL-3 (x -64..-40, z 2..28) =================
function buildBio(W, sb, root, { wallX, wallZ, glassZ, e }) {
  // vestidor (z 2..8), esclusa (x -50..-46, z 8..12), laboratorio de contención (x -62..-44, z 12..27.8)
  wallX(-64, -40, 8, [[-48.7, -47.3], [-42.7, -41.3]]);
  wallX(-64, -44, 12, [[-48.7, -47.3]]);
  wallZ(8, 12, -50); wallZ(8, 12, -46);
  glassZ(12, 27.85, -44, [], 0.9, 2.6);
  W.dyn.airlock = [{ x: -48, z: 8 }, { x: -48, z: 12 }];
  // cabinas de bioseguridad (muro oeste) y autoclave de doble puerta (muro sur)
  if (hasProp('cabina_bioseguridad_m')) W.dyn.bscs = [15.5, 19.5, 23.5].map((z) => [-61.4, 0, z, Math.PI / 2]); else for (const z of [15.5, 19.5, 23.5]) E.bsc(sb, -61.3, z, Math.PI / 2);
  if (hasProp('autoclave_puerta_m')) W.dyn.acModel = [-48.2, 0, 27.15, Math.PI]; else E.autoclave(sb, -48.2, 26.9, Math.PI);
  W.dyn.autoclave = { x: -48.2, z: 26.9 - 0.76, door: new THREE.Vector3(-48.2, 1.0, 26.1) };
  E.labBench(sb, -56, -48, 16.0, 0.8, true);
  // incubadoras y congeladores
  if (!hasProp('incubadora_sk')) for (const x of [-46.2, -45.3]) { sb.box(0.8, 1.9, 0.8, e.white, x, 0.95, 26.9); sb.box(0.6, 1.5, 0.02, e.glass, x, 1.05, 26.49); }
  // ductos de extracción HVAC sobre el plafón (visibles desde la vista elevada)
  sb.box(16, 0.6, 0.9, e.hvac, -53, CH + 0.5, 20); sb.box(0.9, 0.6, 14, e.hvac, -45.5, CH + 0.5, 15);
  sb.cyl(0.5, 0.8, e.hvac, -61.5, CH + 0.6, 20);
  // personal con traje de protección
  W.people.push({ outfit: 'biosuit', x: -60.1, z: 19.5, yaw: -Math.PI / 2, mode: 'work', hood: true });
  W.dyn.bioTech = { x: -48.6, z: 24.6, yaw: 0.2 };
  // controlador del BMS (HVAC y autoclave) en el vestidor: gabinete de pared con pantalla táctil del edificio
  sb.box(1.0, 1.3, 0.3, e.white, -57, 1.45, 2.3); sb.box(1.04, 0.05, 0.32, e.steel, -57, 2.12, 2.3);
  const bmsT = makeSign(['CONTROL HVAC · BIOLAB', 'Presión · Temperatura · Autoclave'], 0.62, { w: 512, h: 160, bg: '#0f3b5f', sizes: [44, 30] });
  bmsT.position.set(-57, 1.75, 2.46); root.add(bmsT);
  sb.box(0.5, 0.3, 0.01, e.screenDark, -57, 1.3, 2.46); sb.box(0.06, 0.06, 0.02, e.green, -56.65, 1.0, 2.46); sb.box(0.06, 0.06, 0.02, e.red, -56.5, 1.0, 2.46);
  W.nodes.plc_bio = new THREE.Vector3(-57, 2.2, 2.6);
  // indicador de presión diferencial (en el pasillo de observación) y señalética de riesgo biológico
  const bp = panelAt(root, 512, 300, 1.1, -43.93, 1.7, 17, Math.PI / 2);
  W.screens.bioP = bp;
  const bs = makeSign(['☣ RIESGO BIOLÓGICO · BSL-3'], 2.2, { w: 1024, h: 160, bg: '#f2a900', fg: '#111', sizes: [80] });
  bs.position.set(-43.93, 2.7, 21); bs.rotation.y = Math.PI / 2; root.add(bs);
  const ds = makeSign(['ESCLUSA · Presión negativa'], 1.8, { w: 1024, h: 160, bg: '#f2a900', fg: '#111', sizes: [80] });
  ds.position.set(-48, 2.6, 7.92); ds.rotation.y = Math.PI; root.add(ds);
  for (let i = 0; i < 3; i++) sb.box(0.5, 0.8, 0.3, e.white, -63.5, 1.4, 3.5 + i * 0.7); // casilleros
  // perchero con trajes de protección y respiradores (vestidor)
  sb.box(2.4, 0.04, 0.04, e.chrome, -60.5, 1.9, 7.6);
  for (let i = 0; i < 4; i++) { sb.box(0.5, 1.3, 0.25, e.white, -61.4 + i * 0.6, 1.2, 7.55); sb.box(0.22, 0.22, 0.2, e.blue, -61.4 + i * 0.6, 1.95, 7.5); }
  // regadera y lavaojos de emergencia (verde) junto a la esclusa
  sb.cyl(0.03, 2.4, e.green, -51.2, 1.2, 9.0); sb.cyl(0.18, 0.08, e.green, -51.2, 2.35, 9.35); sb.box(0.3, 0.05, 0.3, e.green, -51.2, 1.0, 9.3);
  const ss = makeSign(['REGADERA DE EMERGENCIA'], 0.9, { w: 1024, h: 160, bg: '#2e9d6a', sizes: [80] }); ss.position.set(-51.2, 2.65, 8.1); ss.rotation.y = Math.PI; root.add(ss);
  // dentro del BSL-3: centrífuga, congelador -80 °C, ventana de paso, tanques de CO2 y contenedores de residuos biológicos
  sb.box(0.7, 0.45, 0.6, e.off, -53.5, 1.12, 16.0); sb.cyl(0.24, 0.05, e.steel, -53.5, 1.36, 16.0);
  sb.box(0.9, 1.95, 0.85, e.white, -57.8, 0.98, 26.9); sb.box(0.7, 0.2, 0.02, e.screenDark, -57.8, 1.75, 26.46);
  sb.box(0.7, 0.7, 0.5, e.steel, -62.7, 1.3, 12.6); sb.box(0.55, 0.55, 0.02, e.glass, -62.7, 1.3, 12.86);
  for (const x of [-62.6, -62.2]) sb.cyl(0.11, 1.5, e.green, x, 0.75, 26.9);
  for (const [x, z] of [[-60.8, 13.2], [-50.5, 26.8], [-46.4, 13.0]]) { sb.cyl(0.24, 0.6, e.red, x, 0.3, z); sb.cyl(0.25, 0.04, e.red, x, 0.62, z); }
  // franjas de seguridad en el piso frente a la esclusa y el autoclave
  sb.add(G.plane, M.hazard, -48, 0.016, 12.6, -Math.PI / 2, 0, 0, 1.6, 0.3, 1); sb.add(G.plane, M.hazard, -48.2, 0.016, 25.7, -Math.PI / 2, 0, 0, 1.6, 0.25, 1);
}

// ================= FARMACIA Y CADENA DE FRÍO (x -30..-8) =================
function buildFarmacia(W, sb, root, { wallX, wallZ, glassX, glassZ, e, im }) {
  // robot dispensador en gabinete de vidrio (x -28.5..-18.5, z -25..-19)
  const RB = { x0: -28.5, x1: -18.5, z0: -25, z1: -19 };
  W.dyn.robot = RB;
  sb.box(RB.x1 - RB.x0, 0.12, RB.z1 - RB.z0, e.dark, (RB.x0 + RB.x1) / 2, 0.06, (RB.z0 + RB.z1) / 2);
  for (const z of [RB.z0 + 0.35, RB.z1 - 0.35]) { E.shelfFrame(sb, RB.x0 + 0.3, RB.x1 - 0.3, z, 7, 0.5); E.medShelves(root, RB.x0 + 0.3, RB.x1 - 0.3, z, 0, 7, 0.5); }
  // gabinete de vidrio con estructura
  const gl = e.glass;
  sb.box(RB.x1 - RB.x0, 2.6, 0.02, gl, (RB.x0 + RB.x1) / 2, 1.3, RB.z1 + 0.05); sb.box(0.02, 2.6, RB.z1 - RB.z0, gl, RB.x0 - 0.05, 1.3, (RB.z0 + RB.z1) / 2); sb.box(0.02, 2.6, RB.z1 - RB.z0, gl, RB.x1 + 0.05, 1.3, (RB.z0 + RB.z1) / 2);
  for (const x of [RB.x0, (RB.x0 + RB.x1) / 2, RB.x1]) sb.box(0.08, 2.7, 0.08, e.steelBlue, x, 1.35, RB.z1 + 0.05);
  sb.box(RB.x1 - RB.x0 + 0.1, 0.1, 0.1, e.steelBlue, (RB.x0 + RB.x1) / 2, 2.65, RB.z1 + 0.05);
  const rs = makeSign(['ROBOT DISPENSADOR DE MEDICAMENTOS'], 4.2, { w: 1024, h: 128, bg: '#2e9d6a', sizes: [60] }); rs.position.set((RB.x0 + RB.x1) / 2, 2.85, RB.z1 + 0.08); root.add(rs);
  // salida del robot → mesa de surtido → carro del AGV
  E.counter(sb, -27, -20, -14, 0, 0.95);
  const fp = new CanvasPanel(512, 320, 0.52);
  monitor(sb, root, -25, 0.98, -14.15, Math.PI, fp.mat, 0.52, 0.32);
  W.screens.farm = fp;
  W.people.push({ outfit: 'pharma', x: -25, z: -15.0, yaw: 0, mode: 'work' }, { outfit: 'pharma', x: -21.4, z: -15.0, yaw: 0.3, mode: 'work' });
  W.nodes.disp = new THREE.Vector3(-23.5, 2.2, -19);
  // cámara fría (x -16..-9, z -27.8..-20) con puerta de vidrio y display de temperatura
  const CR = { x0: -16.5, x1: -9, z0: -27.8, z1: -20 };
  const pan = e.white;
  sb.box(CR.x1 - CR.x0, 2.8, 0.12, pan, (CR.x0 + CR.x1) / 2, 1.4, CR.z1);
  sb.box(0.12, 2.8, CR.z1 - CR.z0, pan, CR.x0, 1.4, (CR.z0 + CR.z1) / 2);
  sb.box(1.4, 2.2, 0.03, e.glass, -12.5, 1.1, CR.z1 + 0.07);
  sb.box(CR.x1 - CR.x0, 0.12, CR.z1 - CR.z0, pan, (CR.x0 + CR.x1) / 2, 2.86, (CR.z0 + CR.z1) / 2);
  for (const x of [-15.8, -9.7]) { E.shelfFrame(sb, x - 0.4, x + 0.4, -24, 5, 0.5); }
  for (let l = 0; l < 4; l++) for (let z = -27; z < -21; z += 0.5) { sb.box(0.5, 0.18, 0.4, e.box2, -15.8, 0.35 + l * 0.32, z); sb.box(0.5, 0.18, 0.4, e.box2, -9.7, 0.35 + l * 0.32, z); }
  const fr = panelAt(root, 512, 300, 0.95, -14.6, 1.7, CR.z1 + 0.07, 0);
  W.screens.frio = fr;
  W.nodes.frio = new THREE.Vector3(-14.6, 1.7, -19.9);
  const cs = makeSign(['CÁMARA FRÍA · Vacunas y biológicos 2–8 °C'], 3.2, { w: 1024, h: 128, bg: '#2563a8', sizes: [56] }); cs.position.set(-12.75, 2.5, CR.z1 + 0.07); root.add(cs);
  // refrigeradores de vacunas
  for (const z of [-11, -9.6]) E.fridge(sb, root, -29.5, z, Math.PI / 2, null);
  // estantería abierta y servidor de farmacia
  E.shelfFrame(sb, -29.7, -27.7, -5.5, 6, 0.45); E.medShelves(root, -29.7, -27.7, -5.5, 0, 6, 0.45);
  sb.box(0.6, 1.2, 0.8, M.serverRack, -21.5, 0.6, -3.0);
  W.nodes.farmsrv = new THREE.Vector3(-21.5, 1.3, -3.0);
  // dock del AGV con carro
  sb.add(G.plane, new THREE.MeshLambertMaterial({ color: 0x2e9d6a, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), -14, 0.015, -6.5, -Math.PI / 2, 0, 0, 1.4, 1.8, 1);
  const ag = makeSign(['AGV · CARGA'], 1.2, { w: 1024, h: 160, bg: '#2e9d6a', sizes: [90] }); ag.position.set(-14, 2.0, -7.95); root.add(ag);
  sb.box(0.12, 2.6, 0.12, e.steel, -14.9, 1.3, -7.9); sb.box(0.12, 2.6, 0.12, e.steel, -13.1, 1.3, -7.9);
}

// ================= CENTRO DE DATOS + IA LOCAL (x -50..-30) =================
function buildDC(W, sb, root, { wallX, glassX, e, im }) {
  glassX(-50, -30, -14, [[-48.5, -46.5]], 0.9, 2.6);
  const rt = rackTexture('srv');
  const front = new THREE.MeshStandardMaterial({ map: rt.t, emissiveMap: rt.te, emissive: 0xffffff, emissiveIntensity: 1.6, roughness: 0.5, metalness: 0.3 });
  (W.rackLeds = W.rackLeds || []).push(front);
  const body = new THREE.MeshStandardMaterial({ color: 0x14171b, metalness: 0.5, roughness: 0.45 });
  W.dyn.rackFront = front;
  const rows = [[-26.6, 0], [-22.3, Math.PI], [-20.6, 0], [-16.3, Math.PI]];
  for (const [z, ry] of rows) E.rackRow(sb, ry ? -38.06 : -45.5, z, 13, ry, front, body, 0.62);
  // contención de pasillo frío (techos de vidrio sobre los pasillos)
  sb.box(8.5, 0.03, 2.6, e.glass, -40.2, 2.2, -24.45); sb.box(8.5, 0.03, 2.6, e.glass, -40.2, 2.2, -18.45);
  const labels = [['Correo / AD', -45, -26], ['EHR · Expediente clínico', -41, -22.0], ['PACS · Imagen', -37, -22.0], ['Respaldos', -44, -16.0], ['Dispositivos médicos', -36, -16.0]];
  for (const [t, x, z] of labels) { const s = makeSign([t], 2.2, { w: 1024, h: 140, bg: '#0f3b5f', sizes: [70], double: true }); s.position.set(x, 2.45, z); root.add(s); }
  W.nodes.mail = new THREE.Vector3(-45, 2.1, -26.6);
  W.nodes.ehr = new THREE.Vector3(-41, 2.1, -22.3);
  W.nodes.dev = new THREE.Vector3(-36, 2.1, -16.3);
  // IA local: racks GPU, núcleo holográfico (lo anima hospital.js) y pantalla de agentes
  W.dyn.ai = { x: -39, z: -8, gpu: [[-46.5, -9.5], [-46.5, -6.5]] };
  const gpuFront = new THREE.MeshStandardMaterial({ color: 0x0a0d10, emissive: 0x38e1ff, emissiveIntensity: 0.6, roughness: 0.4 });
  W.dyn.gpuMat = gpuFront;
  for (const [x, z] of W.dyn.ai.gpu) { sb.box(1.07, 2.0, 0.6, body, x, 1.0, z); sb.add(G.plane, gpuFront, x + 0.54, 1.0, z, 0, Math.PI / 2, 0, 0.56, 1.8, 1); }
  sb.cyl(0.8, 0.5, e.dark, -39, 0.25, -8); sb.cyl(0.7, 0.02, emissiveMat(0x38e1ff, 1.5), -39, 0.51, -8);
  const ia = panelAt(root, 1024, 560, 3.0, -30.16, 1.75, -8, -Math.PI / 2);
  frameFor(sb, im.bezel, -30.16, 1.75, -8, -Math.PI / 2, 3.0, 1.64);
  W.screens.ia = ia;
  W.nodes.ia = new THREE.Vector3(-39, 1.8, -8);
  W.people.push({ outfit: 'office', x: -33, z: -11.8, yaw: -Math.PI / 2 - 0.5 });
  const t = makeSign(['NÚCLEO DE IA LOCAL · Agentes clínicos'], 3.6, { w: 1024, h: 128, bg: '#0f3b5f', sizes: [62], double: true }); t.position.set(-39, 2.85, -11); root.add(t);
}

// ================= SOC Y SALA BMS (x -64..-50) =================
function buildSOC(W, sb, root, { e, im }) {
  // muro de video (x = -63.8): red, consola BMS y KPIs
  sb.box(0.12, 2.8, 12.6, im.wallPanel, -63.78, 1.75, -13);
  const net = panelAt(root, 1024, 640, 3.9, -63.71, 1.8, -17.1, Math.PI / 2);
  const scada = panelAt(root, 1024, 640, 3.9, -63.71, 1.8, -13, Math.PI / 2);
  const kpi = panelAt(root, 1024, 640, 3.9, -63.71, 1.8, -8.9, Math.PI / 2);
  W.screens.net = net; W.screens.scada = scada; W.screens.kpiSoc = kpi;
  // consolas en dos filas mirando al muro
  const scr = officeScreens();
  [[-59.2, [-16.5, -13, -9.5]], [-55.6, [-15, -11]]].forEach(([x, zs], r) => {
    sb.box(0.9, 0.75, 9, im.consoleBody, x, 0.375, -13 + (r ? 0 : 0)); sb.box(1.0, 0.04, 9, im.consoleTop, x, 0.77, -13);
    for (const z of zs) {
      monitor(sb, root, x - 0.25, 0.78, z - 0.35, -Math.PI / 2, scr[r ? 3 : 1], 0.52, 0.32); monitor(sb, root, x - 0.25, 0.78, z + 0.35, -Math.PI / 2, scr[3], 0.52, 0.32);
      keyboard(sb, x + 0.15, 0.79, z, -Math.PI / 2); chair(sb, x + 0.85, 0, z, -Math.PI / 2);
      W.people.push({ role: r ? 'oficina' : 'sala', outfit: 'operator', x: x + 0.85, z, yaw: -Math.PI / 2, seated: true, headset: true });
    }
  });
  W.nodes.bms = new THREE.Vector3(-59.4, 1.3, -13);
  // firewall / DMZ
  sb.box(0.6, 2.0, 1.0, M.serverRack, -62.5, 1.0, -26.5); sb.box(0.5, 0.25, 0.02, M.fw, -62.5, 1.6, -25.99);
  W.fwLed = emissiveMat(0x33ff66, 2); sb.box(0.05, 0.05, 0.02, W.fwLed, -62.3, 1.85, -25.98);
  W.nodes.fw = new THREE.Vector3(-62.5, 2.2, -26.5);
  const fs = makeSign(['FIREWALL · DMZ'], 1.4, { w: 1024, h: 160, bg: '#b3121f', sizes: [90] }); fs.position.set(-62.5, 2.35, -25.95); root.add(fs);
  const t = makeSign(['SOC · CENTRO DE OPERACIONES DE SEGURIDAD'], 4.2, { w: 1024, h: 128, bg: '#0f3b5f', sizes: [56] }); t.position.set(-63.7, 3.0, -13); t.rotation.y = Math.PI / 2; root.add(t);
  W.people.push({ outfit: 'office', x: -53.4, z: -18.6, yaw: -Math.PI / 2 - 0.3 });
  // nodos externos: Internet (atacante) y proveedor remoto
  W.nodes.inet = new THREE.Vector3(-74, 6, -40);
  W.nodes.vendor = new THREE.Vector3(-74, 6, 14);
}

// ================= MIRADOR (vista elevada) =================
function buildPlatform(W, sb, root, e) {
  const P = PLATFORM, cx = (P.x0 + P.x1) / 2, cz = (P.z0 + P.z1) / 2;
  for (const [x, z] of [[P.x0, P.z0], [P.x1, P.z0], [P.x0, P.z1], [P.x1, P.z1]]) sb.box(0.35, P.y, 0.35, e.steelBlue, x, P.y / 2, z);
  for (let y = 3; y < P.y; y += 3.5) { sb.box(P.x1 - P.x0, 0.15, 0.15, e.steelBlue, cx, y, P.z0); sb.box(P.x1 - P.x0, 0.15, 0.15, e.steelBlue, cx, y, P.z1); sb.box(0.15, 0.15, P.z1 - P.z0, e.steelBlue, P.x0, y, cz); sb.box(0.15, 0.15, P.z1 - P.z0, e.steelBlue, P.x1, y, cz); }
  sb.box(P.x1 - P.x0 + 0.4, 0.2, P.z1 - P.z0 + 0.4, e.dark, cx, P.y - 0.1, cz);
  for (const z of [P.z0 - 0.15, P.z1 + 0.15]) sb.box(P.x1 - P.x0 + 0.4, 1.0, 0.04, e.glass, cx, P.y + 0.5, z);
  for (const x of [P.x0 - 0.15, P.x1 + 0.15]) sb.box(0.04, 1.0, P.z1 - P.z0 + 0.4, e.glass, x, P.y + 0.5, cz);
  const s = makeSign(['MIRADOR · Vista del hospital'], 3.0, { w: 1024, h: 140, bg: '#0f3b5f', sizes: [70], double: true }); s.position.set(cx, P.y + 1.4, P.z1 + 0.2); root.add(s);
}

// ================= TUBO NEUMÁTICO (estático; las cápsulas las mueve hospital.js) =================
function buildTube(W, sb, e) {
  const y = TUBE_Y, mat = new THREE.MeshStandardMaterial({ color: 0xcfe8f5, metalness: 0.2, roughness: 0.15, transparent: true, opacity: 0.45, depthWrite: false });
  const routes = [
    [[30, 1.3, -2.6], [30, y, -2.6], [30, y, -1.6], [5.5, y, -1.6], [5.5, y, -2.5], [5.5, 1.6, -2.5]],
    [[-23.6, 1.3, 7.2], [-23.6, y, 7.2], [-23.6, y, 1.4], [5.5, y, 1.4], [5.5, y, -1.6], [5.5, y, -2.5], [5.5, 1.6, -2.5]],
  ];
  W.dyn.tubeRoutes = routes.map((r) => r.map((p) => new THREE.Vector3(...p)));
  for (const r of W.dyn.tubeRoutes) for (let i = 1; i < r.length; i++) {
    const a = r[i - 1], b = r[i], L = a.distanceTo(b), m = a.clone().add(b).multiplyScalar(0.5);
    const dir = b.clone().sub(a).normalize();
    const rx = Math.abs(dir.y) > 0.9 ? 0 : dir.x !== 0 && Math.abs(dir.x) > 0.5 ? 0 : Math.PI / 2;
    const rz = Math.abs(dir.x) > 0.5 ? Math.PI / 2 : 0;
    sb.add(G.cyl, mat, m.x, m.y, m.z, Math.abs(dir.z) > 0.5 ? Math.PI / 2 : 0, 0, rz, 0.06, L, 0.06);
  }
  // estación emisora en Urgencias y en Quirófano
  sb.box(0.5, 0.9, 0.4, e.off, 30, 1.1, -2.55 + 0.1 - 0.1); sb.box(0.5, 0.9, 0.4, e.off, -23.6, 1.1, 7.3);
}

// ---------- Dibujo de letreros de zona ----------
export function drawZoneSign(W, id) {
  const p = W.zoneSigns[id];
  if (!p) return;
  const z = S.zones[id] || { status: 'ok', note: '' };
  const ctx = p.ctx, w = p.w, h = p.h;
  const col = { ok: '#1f9d55', warn: '#e0a100', stop: '#d62828', attack: '#d62828' }[z.status];
  ctx.fillStyle = '#0f1f2e'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#16324d'; ctx.fillRect(0, 0, w, 175);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  let fs = 92; ctx.font = `800 ${fs}px ${FONT}`;
  const name = ZONES[id].toUpperCase();
  while (fs > 40 && ctx.measureText(name).width > w - 60) { fs -= 4; ctx.font = `800 ${fs}px ${FONT}`; }
  ctx.fillText(name, w / 2, 92);
  ctx.fillStyle = col; roundRect(ctx, 24, 190, w - 48, 92, 16); ctx.fill();
  ctx.fillStyle = '#fff';
  const label = { ok: 'OPERANDO', warn: 'ALERTA', stop: 'FUERA DE SERVICIO', attack: 'INCIDENTE CIBER' }[z.status] + (z.note ? ' · ' + z.note : '');
  fs = 54; ctx.font = `800 ${fs}px ${FONT}`;
  while (fs > 26 && ctx.measureText(label).width > w - 80) { fs -= 2; ctx.font = `800 ${fs}px ${FONT}`; }
  ctx.fillText(label, w / 2, 238);
  p.update();
}

// ---------- Utilería con modelos (instanciada) ----------
export function buildProps(W, root) {
  const P = (n, l) => propInstances(root, n, l);
  P('sillon', W.dyn.armchairs || []);
  P('suero_sk', IVS);
  P('silla_espera_sk', W.dyn.benches || []);
  P('cortina_monitor_sk', W.dyn.curtains || []);
  P('carro_medico_sk', [[6.3, 0, 5.6, Math.PI / 2], [-23.6, 0, 17.6, 0], [42.4, 0, -21.4, 0.3], [21.2, 0, 13.2, Math.PI / 2], [50.2, 0, 14.6, -Math.PI / 2]]);
  P('mesa_qx_sk', [[-26, 0, 14.2, 0]]);
  P('analizador_la_m', W.dyn.analyzers || []);
  P('cabina_bioseguridad_m', W.dyn.bscs || []);
  if (W.dyn.acModel) P('autoclave_puerta_m', [W.dyn.acModel]);
  P('incubadora_sk', [[-45.5, 0, 26.95, Math.PI / 2]]);
  P('autoclave_sk', [[-38.6, 0, 3.4, 0], [-37.0, 0, 3.4, 0]]);
  P('negatoscopio_sk', [[63.83, 0.85, -24.2, -Math.PI / 2], [-31.85, 0.85, 14.2, Math.PI / 2]]);
  P('desfibrilador_sk', [[20.5, 1.1, -1.85, 0], [-35, 1.1, 1.85, Math.PI], [12.5, 1.1, 2.15, 0]]);
  P('silla_ruedas', [...(W.dyn.wheelchairs || []), [56.8, 0, -26.6, -0.4], [61.8, 0, 3.0, Math.PI]]);
  P('microscopio', [...(W.dyn.microscopes || []), [-50.5, 0.9, 16.0, Math.PI], [-54.5, 0.9, 16.0, Math.PI]]);
  P('escritorio', [W.dyn.biomedDesk || [-8.5, 0, 21.5, 0]]);
  const ext = [], alm = [];
  for (const x of [-45, -15, 15, 45]) { ext.push([x, 0, -1.78, 0]); alm.push([x + 0.45, 1.45, -1.92, 0]); }
  for (const x of [-30, 0.5, 30, 58]) { ext.push([x, 0, 1.78, Math.PI]); alm.push([x - 0.45, 1.45, 1.92, Math.PI]); }
  ext.push([-49.6, 0, -27.6, 0], [-29.6, 0, -27.6, 0], [13.6, 0, -27.6, 0], [-63.6, 0, 4.8, Math.PI / 2], [-42, 0, 27.6, Math.PI]);
  P('extintor', ext);
  P('reloj', [[14.09, 2.55, -6, Math.PI / 2], [-26, 2.45, 19.92, Math.PI], [-58, 2.6, -27.83, 0], [3, 2.6, -27.83, 0], [11.5, 3.0, 2.09, Math.PI], [-25, 2.6, -27.83, 0]]);
  P('camara', [[-30, 2.9, -1.93, 0], [0, 2.9, -1.93, 0], [30, 2.9, -1.93, 0], [63.83, 2.9, -20, -Math.PI / 2], [-29.93, 2.9, -10, Math.PI / 2], [-49.93, 2.9, -20, Math.PI / 2], [-40.07, 2.9, 20, -Math.PI / 2]]);
}
