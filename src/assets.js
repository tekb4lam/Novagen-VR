import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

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
  enfermeria: ['rol_enfermera.glb'], medico: ['rol_medico.glb', 'rol_medica.glb'],
  mantenimiento: ['rol_mantenimiento.glb'], sala: ['rol_sala_control_1.glb', 'rol_sala_control_2.glb'], oficina: ['rol_oficina.glb'], supervisor: ['rol_supervisor.glb'],
};
// Si falta un rol se usa otro (p. ej. sin rol_linea.glb los operarios de línea usan a Paco de mantenimiento).
const ROLE_FALLBACK = { oficina: 'supervisor' };
// Equipos generados con Meshy AI (malla única texturizada). Si falta alguno se usa la versión procedural.
const MACHINES = { rack: 'rack_servidores.glb', tablero: 'tablero_plc.glb' };
// Utilería y equipos de terceros (Poly Haven CC0 y Sketchfab CC-BY, ver CREDITOS.md) en assets/models/props/.
// Se fusionan por material y se dibujan instanciados: una llamada de dibujo por material sin importar cuántas copias haya.
export const PROPS = ['silla_ruedas', 'planta', 'planta2', 'extintor', 'reloj', 'sillon', 'sofa', 'microscopio', 'laptop', 'camara', 'escritorio',
  // Sketchfab (CC-BY)
  'ambulancia_sk', 'mesa_qx_sk', 'cortina_monitor_sk', 'suero_sk', 'silla_espera_sk', 'carro_medico_sk', 'autoclave_sk', 'negatoscopio_sk', 'incubadora_sk', 'desfibrilador_sk', 'anestesia_sk',
  // Meshy AI (propios)
  'cabina_bioseguridad_m', 'analizador_la_m', 'autoclave_puerta_m'];
export const PROPS_OPT = [];
// Ajuste de escala y orientación por modelo (cada fuente usa unidades y ejes distintos):
// h = altura final en metros, len = largo mayor en metros, rx/ry = giro de corrección; se centra en x/z y se apoya en el piso.
export const PROP_FIT = {
  ambulancia_sk: { len: 5.6 }, camilla_sk: { h: 0.95 }, cortina_monitor_sk: { h: 2.4 }, suero_sk: { h: 1.95 }, mesa_qx_sk: { h: 3.05 },
  carro_medico_sk: { h: 0.95 }, silla_espera_sk: { h: 0.85 }, autoclave_sk: { h: 1.75 }, desfibrilador_sk: { h: 0.42 }, anestesia_sk: { h: 1.45 },
  incubadora_sk: { h: 1.8 }, cabina_bioseguridad_m: { h: 2.1 }, analizador_la_m: { h: 1.35 }, autoclave_puerta_m: { h: 1.9, rx: -Math.PI / 2 }, negatoscopio_sk: { keep: true },
};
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
  A.props = {};
  for (const k of [...PROPS, ...PROPS_OPT]) jobs.push(gl.loadAsync(BASE + 'models/props/' + k + '.glb').then((g) => (A.props[k] = prepProp(g.scene, PROP_FIT[k]))).catch(() => { if (!PROPS_OPT.includes(k)) console.warn('Falta prop', k); }));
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


// ---------------- Utilería: fusiona por material (atributos cuantizados → Float32 antes de transformar) ----------------
function prepProp(scene, fit) {
  scene.updateMatrixWorld(true);
  const groups = new Map();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const src = o.geometry, g = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'uv']) {
      const a = src.attributes[k]; if (!a) continue;
      const n = a.itemSize, f = new Float32Array(a.count * n);
      for (let i = 0; i < a.count; i++) { f[i * n] = a.getX(i); f[i * n + 1] = a.getY(i); if (n > 2) f[i * n + 2] = a.getZ(i); }
      g.setAttribute(k, new THREE.BufferAttribute(f, n));
    }
    if (src.index) g.setIndex(Array.from(src.index.array));
    if (!g.attributes.normal) g.computeVertexNormals();
    g.applyMatrix4(o.matrixWorld);
    const m = o.material;
    if (m.map) { m.map.anisotropy = 4; }
    m.envMapIntensity = 0.7;
    // sin transmisión (obliga a dibujar la escena dos veces) ni doble cara en piezas opacas
    if (m.transmission > 0) { m.transmission = 0; m.transparent = true; m.opacity = 0.35; m.depthWrite = false; }
    if (!fit && !m.transparent && !(m.alphaTest > 0) && !m.alphaMap) m.side = THREE.FrontSide; // los de Sketchfab/Meshy conservan su doble cara (cortinas, láminas)
    if (!groups.has(m)) groups.set(m, []);
    groups.get(m).push(g);
  });
  const parts = [];
  for (const [mat, gs] of groups) {
    const keys = Object.keys(gs[0].attributes);
    gs.forEach((g) => keys.forEach((k) => { if (!g.attributes[k]) { const n = k === 'uv' ? 2 : 3; g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * n), n)); } }));
    const geo = gs.length > 1 ? mergeGeometries(gs, false) : gs[0];
    if (geo) parts.push({ geo, mat });
  }
  const box = new THREE.Box3(); parts.forEach((p) => { p.geo.computeBoundingBox(); box.union(p.geo.boundingBox); });
  if (fit && !fit.keep) {
    const m = new THREE.Matrix4();
    if (fit.rx || fit.ry) { m.makeRotationFromEuler(new THREE.Euler(fit.rx || 0, fit.ry || 0, 0)); parts.forEach((p) => p.geo.applyMatrix4(m)); box.makeEmpty(); parts.forEach((p) => { p.geo.computeBoundingBox(); box.union(p.geo.boundingBox); }); }
    const sz = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const k = fit.h ? fit.h / sz.y : fit.len ? fit.len / Math.max(sz.x, sz.z) : 1;
    m.makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-c.x, -box.min.y, -c.z));
    parts.forEach((p) => { p.geo.applyMatrix4(m); p.geo.computeBoundingBox(); p.geo.computeBoundingSphere(); });
    box.makeEmpty(); parts.forEach((p) => box.union(p.geo.boundingBox));
  }
  return { parts, box };
}
// Coloca copias de una utilería: lista de [x, y, z, rotY, escala]. Devuelve los InstancedMesh (o null si falta el modelo).
const _pd = new THREE.Object3D();
export function propInstances(root, name, list) {
  const P = A.props && A.props[name];
  if (!P || !list.length) return null;
  return P.parts.map(({ geo, mat }) => {
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach(([x, y, z, ry = 0, s = 1], i) => { _pd.position.set(x, y, z); _pd.rotation.set(0, ry, 0); _pd.scale.setScalar(s); _pd.updateMatrix(); im.setMatrixAt(i, _pd.matrix); });
    im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.name = 'prop:' + name;
    root.add(im);
    return im;
  });
}
export function propSize(name) { const P = A.props && A.props[name]; return P ? P.box.getSize(new THREE.Vector3()) : null; }
// Copia móvil de una utilería (ambulancia, camilla): grupo con mallas que comparten geometría y material.
export function propGroup(name) {
  const P = A.props && A.props[name];
  if (!P) return null;
  const g = new THREE.Group();
  for (const { geo, mat } of P.parts) g.add(new THREE.Mesh(geo, mat));
  return g;
}
export const hasProp = (name) => !!(A.props && A.props[name]);
