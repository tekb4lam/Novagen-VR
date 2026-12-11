// Estado global compartido de la simulación
export const S = {
  t: 0,
  timeScale: 1, // 1 => tiempo real; 60 => 1 s de demo = 1 min real (solo para KPIs)
  simSpeed: 1,
  defenses: false,
  showNetwork: false,
  sound: true,
  narration: true,
  alarm: false,
  // servicios clínicos afectados: id de servicio -> motivo (urg, farm, lab, qx, monit, bio, ehr)
  down: new Map(),
  zones: {}, // id -> {status:'ok'|'warn'|'stop'|'attack', note}
  screens: { ransom: false, nosignal: false, spoofFrio: false, aiLeak: false, pumpHack: false, bioSpoof: false },
  compromised: new Set(), // nodos de red comprometidos
  kpi: { downtime: 0, safety: 0, records: 0, patients: 0, doses: 0, samples: 0, wasteUSD: 0, delayed: 0 },
  scenario: null,
  ui: { tab: 'riesgos', dirty: true },
  bio: { pressure: -45, door: false }, // presión diferencial del BSL-3 en Pa
  frio: { temp: 4.2, shown: 4.2 },
  pump: { rate: 12, shown: 12 },
  player: null,
  listeners: [],
};

export function setZone(id, status, note = '') {
  const z = S.zones[id] || (S.zones[id] = { status: 'ok', note: '' });
  if (z.status === status && z.note === note) return;
  z.status = status; z.note = note;
  S.listeners.forEach((fn) => fn('zone', id));
  S.ui.dirty = true;
}
export const svcLabels = { urg: 'Urgencias', farm: 'Farmacia', lab: 'Laboratorio', qx: 'Quirófano', monit: 'Monitoreo', bio: 'Biolab', ehr: 'Expediente clínico' };
export function svcDown(id, reason = '') { S.down.set(id, reason); S.ui.dirty = true; }
export function svcUp(id) { S.down.delete(id); S.ui.dirty = true; }
export function allOK() { return S.down.size === 0; }
