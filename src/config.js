// ===== Configuración editable =====
export const BRAND = 'INET · Cybersecurity Experts';
export const TITLE = 'NovaGen VR · Hospital · Biolaboratorio · Cadena de medicamentos';
export const SHORT = 'NovaGen VR';
// Supuestos ilustrativos del negocio (ajústalos a tu caso)
export const COST_PER_MIN_USD = 8000; // costo estimado por minuto de operación clínica afectada
export const PAT_H = 40; // pacientes atendidos por hora en Urgencias
export const DOSE_H = 180; // dosis dispensadas por hora en Farmacia
export const SAMPLE_H = 120; // muestras procesadas por hora en Laboratorio
export const COST_PER_RECORD_USD = 400; // costo estimado por expediente expuesto (notificación, multas, litigio)
export const RECORDS_TOTAL = 186000; // expedientes en el EHR

// ===== Geometría (metros, escala 1:1) =====
// Edificio de un nivel en corte: los cuartos tienen plafón visto desde abajo (de una cara) y
// desde la vista elevada se ve todo el hospital por dentro.
export const B = { x0: -64, x1: 64, z0: -28, z1: 28, h: 3.6, ch: 3.2 };
// Terreno navegable (incluye el acceso de ambulancias al norte y el mirador al sur)
export const SITE = { x0: -76, x1: 76, z0: -52, z1: 46 };
// Pasillo principal este-oeste
export const CORR = { z0: -2, z1: 2 };
// Zonas (rectángulos en planta)
export const R = {
  soc: { x0: -64, x1: -50, z0: -28, z1: -2 },
  dc: { x0: -50, x1: -30, z0: -28, z1: -2 },
  farm: { x0: -30, x1: -8, z0: -28, z1: -2 },
  lab: { x0: -8, x1: 14, z0: -28, z1: -2 },
  urg: { x0: 14, x1: 64, z0: -28, z1: -2 },
  bio: { x0: -64, x1: -40, z0: 2, z1: 28 },
  qx: { x0: -40, x1: -12, z0: 2, z1: 28 },
  hub: { x0: -12, x1: 4, z0: 2, z1: 28 },
  enf: { x0: 4, x1: 19, z0: 2, z1: 28 },
  hab: { x0: 19, x1: 64, z0: 2, z1: 28 },
};
// Habitaciones: 5 por fila, 9 m de ancho
export const ROOMS = { x0: 19, w: 9, n: 5, rowN: { z0: 2, z1: 11 }, corr: { z0: 11, z1: 15 }, rowS: { z0: 15, z1: 24 } };
// Mirador para la vista elevada (fuera del edificio, al sur)
export const PLATFORM = { x0: -5, x1: 5, z0: 31, z1: 35, y: 22 };
// Ruta del AGV de medicamentos: Farmacia → pasillo → Central de enfermería
export const AGV_PATH = [[-14, -6], [-14, 0], [9, 0], [9, 6.5]];
// Tubo neumático (a 2.85 m): Urgencias → Laboratorio y Quirófano → Laboratorio
export const TUBE_Y = 2.85;

export const ZONES = {
  it: 'TI / Correo',
  soc: 'SOC y sala BMS',
  dc: 'Centro de datos',
  ia: 'IA local',
  farm: 'Farmacia',
  frio: 'Cadena de frío',
  lab: 'Laboratorio clínico',
  urg: 'Urgencias',
  bio: 'Biolaboratorio BSL-3',
  qx: 'Quirófano',
  hub: 'Ing. biomédica',
  enf: 'Central de enfermería',
  hab: 'Hospitalización',
};

// Vista desde (x, z) mirando al punto (tx, ty, tz); y = altura del piso (0 o el mirador)
export function view(x, z, tx, ty, tz, y = 0) {
  const dx = tx - x, dz = tz - z, h = Math.hypot(dx, dz);
  return { x, y, z, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(ty - (y + 1.65), h) };
}
// Paradas del recorrido (en el orden del proceso)
export const LOCATIONS = [
  { id: 'aerea', name: 'Vista elevada', ...view(0, 31.3, 0, 0, -7, PLATFORM.y) },
  { id: 'urg', name: 'Urgencias', ...view(45, -3.6, 30, 1.0, -18) },
  { id: 'enf', name: 'Central de enfermería', ...view(17.6, 8.4, 10.5, 1.5, 15.2) },
  { id: 'hab', name: 'Habitaciones', ...view(31.0, 7.6, 32.8, 0.8, 3.2) },
  { id: 'qx', name: 'Quirófano', ...view(-21.0, 9.2, -26, 0.9, 14.6) },
  { id: 'con', name: 'Conexión: tubo y AGV', ...view(-5, 1.0, 6, 2.3, -0.6) },
  { id: 'lab', name: 'Laboratorio clínico', ...view(2.5, -4.6, 3, 1.0, -12.5) },
  { id: 'bio', name: 'Biolaboratorio BSL-3', ...view(-42.3, 21.5, -52, 1.2, 21) },
  { id: 'farm', name: 'Farmacia y cadena de frío', ...view(-14, -11.5, -22, 1.2, -19.5) },
  { id: 'dc', name: 'Centro de datos', ...view(-36.2, -24.45, -46, 1.2, -24.45) },
  { id: 'ia', name: 'IA local: agentes', ...view(-39, -2.7, -39, 1.6, -8) },
  { id: 'soc', name: 'SOC y sala BMS', ...view(-52.5, -5.5, -63.7, 1.8, -13) },
];
