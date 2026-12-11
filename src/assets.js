import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

// Recursos externos (carpeta ./assets junto a index.html). Si algo falla, la planta usa los modelos procedurales.
export const A = { ok: false, tex: {} };
const BASE = './assets/';
const MODELS = {
  worker: 'worker.glb', shelves: 'steel_frame_shelves_01.glb', toolCart: 'tool_cart.glb', box: 'cardboard_box_01.glb',
  wetSign: 'wetfloorsign_01.glb', cam: 'security_camera_01.glb', ubox: 'utility_box_01.glb',
};
// Personajes por rol (Meshy AI u otro rig Mixamo). Si un archivo no existe se usa el personaje de respaldo.
// Un rol puede tener varias variantes (se reparten en orden entre las personas de ese rol).
// Para NovaGen: el SOC usa los analistas de Meshy; el personal clínico usa el personaje Mixamo con uniforme pintado
// (si generas rol_enfermeria.glb, rol_medico.glb, etc., agrégalos aquí como roles y se usan en automático).
export const ROLE_FILES = {
  mantenimiento: ['rol_mantenimiento.glb'], sala: ['rol_sala_control_1.glb', 'rol_sala_control_2.glb'], oficina: ['rol_oficina.glb'], supervisor: ['rol_supervisor.glb'],
};
// Si falta un rol se usa otro (p. ej. sin rol_linea.glb los operarios de línea usan a Paco de mantenimiento).
const ROLE_FALLBACK = { oficina: 'supervisor' };
// Equipos generados con Meshy AI (malla única texturizada). Si falta alguno se usa la versión procedural.
const MACHINES = { rack: 'rack_servidores.glb', tablero: 'tablero_plc.glb' };
const TEX = ['floor', 'wall', 'panel', 'tile', 'plaster'];

export async function loadAssets(renderer, onProgress) {
  const mgr = new THREE.LoadingManager();
  mgr.onProgress = (_, l, t) => onProgress?.(l / Math.max(t, 1));
  const gl = new GLTFLoader(mgr).setMeshoptDecoder(MeshoptDecoder);
  const tl = new THREE.TextureLoader(mgr);
  const jobs = [];
  for (const [k, f] of Object.entries(MODELS)) jobs.push(gl.loadAsync(BASE + 'models/' + f).then((g) => (A[k] = g)).catch((e) => console.warn('No se pudo cargar', f, e)));
  for (const n of TEX) for (const s of ['col', 'nor', 'arm']) {
    jobs.push(tl.loadAsync(`${BASE}textures/${n}_${s}.webp`).then((t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
      if (s === 'col') t.colorSpace = THREE.SRGBColorSpace;
      A.tex[n + '_' + s] = t;
    }).catch(() => {}));
  }
  A.roles = {}; A.roleVariants = {}; A.mach = {};
  const variants = {};
  for (const [role, files] of Object.entries(ROLE_FILES)) {
    variants[role] = [];
    files.forEach((f, i) => jobs.push(gl.loadAsync(BASE + 'models/' + f).then((g) => (variants[role][i] = g)).catch(() => {})));
  }
  for (const [k, f] of Object.entries(MACHINES)) jobs.push(gl.loadAsync(BASE + 'models/' + f).then((g) => (A.mach[k] = prepMachine(g.scene))).catch(() => {}));
  jobs.push(new RGBELoader(mgr).loadAsync(BASE + 'textures/env.hdr').then((h) => {
    const pm = new THREE.PMREMGenerator(renderer);
    A.env = pm.fromEquirectangular(h).texture; h.dispose(); pm.dispose();
  }).catch(() => {}));
  await Promise.all(jobs);
  for (const [r, v] of Object.entries(variants)) { const ok = v.filter(Boolean); if (ok.length) { A.roles[r] = ok[0]; A.roleVariants[r] = ok; } }
  for (const [r, fb] of Object.entries(ROLE_FALLBACK)) if (!A.roles[r] && A.roles[fb]) { A.roles[r] = A.roles[fb]; A.roleVariants[r] = A.roleVariants[fb]; }
  A.ok = !!A.worker;
  return A;
}

// ---------------- Equipos Meshy: normaliza materiales y entrega clones escalados ----------------
function prepMachine(scene) {
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    m.metalness = Math.min(m.metalness ?? 0, 0.2); m.roughness = Math.max(m.roughness ?? 1, 0.72);
    m.side = THREE.DoubleSide;
    if (m.map) { m.map.anisotropy = 4; m.map.colorSpace = THREE.SRGBColorSpace; }
  });
  return { scene, box: new THREE.Box3().setFromObject(scene) };
}
// machine('prensa', { height }) o { length } o { dims: [x, y, z] } (escala no uniforme).
// Devuelve un Group con la base en y=0 y centrado en x/z; userData.toW(mx,my,mz) convierte coords del modelo.
export function machine(k, o = {}) {
  const R = A.mach && A.mach[k];
  if (!R) return null;
  const size = R.box.getSize(new THREE.Vector3()), c = R.box.getCenter(new THREE.Vector3());
  let sx, sy, sz;
  if (o.dims) { sx = o.dims[0] / size.x; sy = o.dims[1] / size.y; sz = o.dims[2] / size.z; }
  else { const s = o.height ? o.height / size.y : o.length ? o.length / size.x : 1; sx = sy = sz = s; }
  const inner = R.scene.clone(true);
  inner.scale.set(sx, sy, sz);
  inner.position.set(-c.x * sx, -R.box.min.y * sy, -c.z * sz);
  const g = new THREE.Group(); g.add(inner); g.name = 'mach:' + k;
  g.userData.size = new THREE.Vector3(size.x * sx, size.y * sy, size.z * sz);
  g.userData.toW = (mx, my, mz) => new THREE.Vector3((mx - c.x) * sx, (my - R.box.min.y) * sy, (mz - c.z) * sz);
  return g;
}

// Material PBR con texturas de Poly Haven (UV en metros: repeat = 1/tamaño de mosaico)
export function pbr(name, tile = 2, extra = {}) {
  const c = A.tex[name + '_col'];
  if (!c) return null;
  const clone = (t) => { if (!t) return null; const x = t.clone(); x.repeat.set(1 / tile, 1 / tile); x.needsUpdate = true; return x; };
  const arm = clone(A.tex[name + '_arm']);
  const m = new THREE.MeshStandardMaterial({ map: clone(c), normalMap: clone(A.tex[name + '_nor']), roughnessMap: arm, metalnessMap: arm, roughness: 1, metalness: 1, ...extra });
  m.userData.tile = tile;
  return m;
}

