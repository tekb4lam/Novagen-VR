import { S } from './state.js';
import { view } from './config.js';

// Seis escenarios de concientización. Cada paso: t (s), texto, tipo, run(ctx, bloqueado) y opcionalmente go (vista).
// El paso con "gate" se bloquea si el interruptor "Controles de seguridad" está activo.
const RED = 0xff2a2a;
export const DEFS = [
  {
    id: 'ransomware', n: 1, title: 'Ransomware y robo de expedientes', short: 'Phishing → AD → robo del EHR → cifrado',
    view: { ...view(25.5, -0.8, 22.6, 1.0, -7.4), where: 'Admisión de Urgencias' },
    techniques: ['T1566 Phishing (adjunto malicioso)', 'T1078 Cuentas válidas robadas', 'T1021 Servicios remotos', 'T1567 Exfiltración a la nube', 'T1486 Cifrado de datos (impacto)'],
    ref: 'Casos reales: Change Healthcare (2024) robo de datos + ransomware; Synnovis/NHS Londres (2024) detuvo laboratorio y transfusiones.',
    mitig: ['MFA en correo, VPN y cuentas privilegiadas', 'Segmentación: TI separada de la red clínica (DMZ)', 'EDR y bloqueo de adjuntos ejecutables', 'DLP y control de salida a Internet', 'Respaldos inmutables y plan de continuidad clínica (HIPAA)'],
    steps: [
      { t: 0, text: 'En Admisión abren un correo "urgente" de una aseguradora y ejecutan el adjunto. La PC queda comprometida.', run: (c) => { c.screen('adm', 'phish'); c.compromise('adm'); c.mark('adm', 'Phishing: adjunto malicioso', '#ffb020'); c.zone('it', 'attack', 'PC comprometida'); c.net.stream(['adm', 'mail'], RED, { life: 4 }); } },
      { t: 6, text: 'Con la contraseña robada, el atacante entra al correo y al directorio, y busca los servidores clínicos.', gate: 'BLOQUEADO: la MFA impide usar la contraseña robada y la segmentación entre TI y la red clínica corta el paso. El incidente queda en una sola PC.',
        run: (c, b) => { c.compromise('mail'); c.net.stream(['mail', 'fw', 'ehr'], RED, { blockAt: b ? 'fw' : null, life: b ? 10 : 6 }); } },
      { t: 12, go: 'dc', text: 'Antes de cifrar, copia la base de datos del expediente clínico y la envía a Internet: robo de expedientes.', run: (c) => { c.compromise('ehr'); c.compromise('fw'); c.compromise('inet'); c.mark('ehr', 'Robo de la base de datos', '#ff3030'); c.net.stream(['ehr', 'fw', 'inet'], RED, { life: 14, rate: 10 }); c.records(186000, 9000); c.zone('dc', 'attack', 'Exfiltración'); } },
      { t: 20, text: 'Se despliega el ransomware: expediente clínico, PACS y laboratorio cifrados. Las pantallas muestran la nota de rescate.', run: (c) => { S.screens.ransom = true; c.screen('adm', 'ransom'); c.svcDown('ehr'); c.svcDown('lab'); c.zone('lab', 'stop', 'Sin LIS'); c.zone('dc', 'stop', 'Cifrado'); c.audio.alert(); } },
      { t: 26, kind: 'impact', go: view(59.5, -31.5, 53, 1.3, -40), text: 'Urgencias opera en papel y desvía ambulancias a otro hospital. Un paciente en espera se agrava por la demora.', run: (c) => { S.divert = true; c.svcDown('urg'); c.zone('urg', 'stop', 'Desvío de ambulancias'); c.alarm(true); c.delayed(); } },
      { t: 36, kind: 'impact', text: 'Recuperar toma semanas: reconstruir servidores, validar cada sistema, notificar a 186 000 pacientes y enfrentar multas y demandas.' },
    ],
  },
  {
    id: 'ia', n: 2, title: 'Ataque a la IA local', short: 'Inyección de prompt → agente con acceso al EHR → fuga',
    view: { ...view(31.6, -0.2, 28.6, 1.3, -4.2), where: 'Kiosco del asistente virtual' },
    techniques: ['AML.T0051 Inyección de prompt indirecta (MITRE ATLAS)', 'OWASP LLM01 Prompt Injection', 'OWASP LLM06 Agencia excesiva', 'OWASP LLM02 Divulgación de datos sensibles', 'T1567 Exfiltración a la nube'],
    ref: 'Riesgo documentado en agentes con herramientas: el modelo obedece texto oculto en documentos que procesa (OWASP Top 10 para LLM, 2025).',
    mitig: ['Separar el agente externo del interno: sin herramienta EHR para pacientes', 'Mínimo privilegio y aprobación humana en herramientas (MCP)', 'Guardrails de entrada y salida, y filtrado de documentos', 'IA local sin salida directa a Internet (DLP)', 'Registro y monitoreo de las consultas del agente'],
    steps: [
      { t: 0, text: 'Un "paciente" sube al asistente virtual un PDF de resultados con instrucciones ocultas en texto invisible.', run: (c) => { c.screen('kiosk', 'inject'); S.screens.aiInject = true; c.compromise('kiosk'); c.mark('kiosk', 'Documento con instrucciones ocultas', '#ffb020'); c.zone('ia', 'warn', 'Entrada sospechosa'); } },
      { t: 6, text: 'El agente externo obedece el texto oculto y usa su herramienta de expediente clínico, que nunca debió tener.', gate: 'BLOQUEADO: el agente externo no tiene la herramienta del EHR (mínimo privilegio) y los guardrails detectan la instrucción oculta. Se alerta al SOC.',
        run: (c, b) => { c.net.stream(['kiosk', 'ia', 'ehr'], RED, { blockAt: b ? 'ia' : null, life: b ? 10 : 6, rate: 8 }); } },
      { t: 12, go: 'ia', text: 'El núcleo de IA consulta miles de expedientes en segundos: diagnósticos, medicamentos y datos personales.', run: (c) => { c.compromise('ia'); c.compromise('ehr'); S.screens.aiLeak = true; c.mark('ia', 'Agente manipulado', '#ff3030'); c.zone('ia', 'attack', 'Consultas masivas'); c.records(12400, 900); } },
      { t: 20, kind: 'impact', text: 'Los datos salen a Internet por una conexión que la IA local no necesitaba. 12 400 expedientes expuestos.', run: (c) => { c.compromise('fw'); c.compromise('inet'); c.net.stream(['ia', 'fw', 'inet'], RED, { life: 14, rate: 10 }); c.screen('kiosk', 'leak'); c.zone('dc', 'warn', 'Tráfico saliente'); } },
      { t: 30, kind: 'impact', text: 'Hay que apagar el asistente y notificar a los pacientes. El costo no es solo la multa: se pierde la confianza en la IA del hospital.', run: (c) => { c.zone('ia', 'stop', 'Apagado'); c.alarm(true); } },
    ],
  },
  {
    id: 'monitores', n: 3, title: 'Falla de comunicación en monitores', short: 'Wi-Fi invitados → telemetría saturada → sin señal',
    view: { ...view(43.2, -11.6, 40.6, 0.9, -8.1), where: 'Sala de espera: equipo infectado' },
    techniques: ['T1200 Equipo agregado a la red (Wi-Fi de invitados)', 'T1046 Escaneo de servicios de red', 'T1498 Denegación de servicio de red', 'T1565 Manipulación de datos clínicos', 'IEC 80001-1: riesgo en red con dispositivos médicos'],
    ref: 'Avisos reales: vulnerabilidades MDhex en monitores de pacientes (2020) y la puerta trasera del monitor Contec CMS8000 (CISA, 2025).',
    mitig: ['VLAN aislada para dispositivos médicos (IEC 80001-1)', 'NAC: ningún equipo de invitados entra a la red clínica', 'IDS de red clínica y control de tormentas de tráfico', 'Alarma local de pérdida de señal en la central', 'Inventario y monitoreo de los dispositivos médicos'],
    steps: [
      { t: 0, text: 'En la sala de espera, una laptop infectada conectada a la Wi-Fi de invitados empieza a escanear la red.', run: (c) => { c.W.rogue.visible = true; c.compromise('guest'); c.mark('rogue', 'Equipo infectado en Wi-Fi', '#ffb020'); c.zone('urg', 'warn', 'Equipo sospechoso'); } },
      { t: 6, text: 'La red es plana: desde invitados llega a la red de telemetría de los monitores de signos vitales.', gate: 'BLOQUEADO: la red de dispositivos médicos está aislada y el NAC rechaza al equipo de invitados. La telemetría sigue normal.',
        run: (c, b) => { c.net.stream(['guest', 'tel'], RED, { blockAt: b ? 'tel' : null, life: b ? 10 : 6, rate: 8 }); } },
      { t: 11, go: 'enf', text: 'Satura el punto de acceso de telemetría. La central de enfermería pierde la señal de las 10 camas.', run: (c) => { c.compromise('tel'); c.compromise('central'); S.screens.nosignal = true; c.zone('enf', 'attack', 'Sin señal'); c.mark('central', 'Central sin señal', '#ff3030'); c.audio.alert(); } },
      { t: 19, go: 'hab', text: 'En la habitación 102 la paciente entra en arritmia. El monitor suena en el cuarto, pero la alarma no llega a la central.', run: (c) => { c.vitals.bedOf(102).mode = 'arrest'; c.zone('hab', 'attack', 'Alarmas sin enlace'); } },
      { t: 27, kind: 'impact', text: 'Nadie ve la alarma. Una enfermera la encuentra en su ronda, minutos después: código azul con atención tardía.', run: (c) => { c.arrest(); c.svcDown('monit'); c.alarm(true); } },
      { t: 37, kind: 'impact', text: 'Mientras dure el ataque, enfermería vigila las 10 camas a mano. Un fallo de red se convirtió en un riesgo para la vida.' },
    ],
  },
  {
    id: 'biolab', n: 4, title: 'Sabotaje al BMS del biolaboratorio', short: 'Acceso remoto del proveedor → control HVAC → presión invertida',
    view: { ...view(-52.5, -6, -63.7, 1.8, -13), where: 'SOC: acceso remoto del proveedor' },
    techniques: ['T1133 Servicios remotos externos', 'T1078 Cuentas válidas del proveedor', 'T1565 Manipulación de datos mostrados', 'T1485 Destrucción de datos de configuración', 'BMBL (CDC/NIH): contención de un laboratorio BSL-3'],
    ref: 'El sistema de gestión del edificio (BMS) controla presión, temperatura y esterilización. Si alguien lo altera, puede romper la contención de un laboratorio de bioseguridad.',
    mitig: ['Acceso remoto de terceros por jump server con MFA y sesión grabada', 'Configuración del control HVAC firmada y con gestión de cambios', 'Interbloqueos independientes: esclusa y alivio del autoclave sin depender de la red', 'Monitoreo de la red del edificio y alertas del SOC', 'Sensores de presión redundantes fuera del BMS'],
    steps: [
      { t: 0, text: 'El proveedor de aire acondicionado se conecta por acceso remoto con una contraseña compartida y sin MFA. Un atacante la reutiliza.', run: (c) => { c.compromise('vendor'); c.net.stream(['vendor', 'fw'], RED, { life: 6 }); c.zone('soc', 'warn', 'Acceso remoto'); } },
      { t: 6, text: 'Desde esa sesión cambia la configuración del control de extracción y del autoclave del biolaboratorio.', gate: 'BLOQUEADO: el acceso de terceros pasa por un jump server con MFA y el control HVAC rechaza cambios sin firma. El SOC revoca la sesión.',
        run: (c, b) => { c.net.stream(['vendor', 'fw', 'bms', 'plc_bio'], RED, { blockAt: b ? 'fw' : null, life: b ? 10 : 6, rate: 8 }); } },
      { t: 12, go: view(-42.4, 23.2, -48.2, 1.0, 25.6), text: 'La extracción se invierte: la presión pasa de -45 a +15 Pa. La consola del BMS sigue mostrando -45 Pa, así que nadie reacciona.', run: (c) => { c.compromise('fw'); c.compromise('bms'); c.compromise('plc_bio'); S.screens.bioSpoof = true; c.bioPressure(15); c.zone('bio', 'attack', 'Control HVAC alterado'); c.mark('plc_bio', 'Configuración HVAC modificada', '#ff3030'); c.bioTech(); } },
      { t: 19, text: 'El control alterado abre las dos puertas de la esclusa al mismo tiempo: el aire del laboratorio sale hacia el vestidor.', run: (c) => { S.bio.door = true; S.bio.leak = true; c.mark('airlock', 'Esclusa abierta: fuga de aire', '#ff3030'); } },
      { t: 26, kind: 'impact', text: 'El autoclave pierde su alivio de presión y libera vapor. El técnico que estaba al lado cae lesionado.', run: (c) => { S.bio.autoclave = 'SOBREPRESIÓN'; c.steam(); c.zone('bio', 'stop', 'Evacuación'); } },
      { t: 36, kind: 'impact', text: 'Hay que evacuar el área, descontaminar y avisar a la autoridad sanitaria. El biolaboratorio queda cerrado varios días.' },
    ],
  },
  {
    id: 'farmacia', n: 5, title: 'Cadena de medicamentos: frío y AGV', short: 'Credencial de tercero → monitoreo de frío → AGV desviado',
    view: { ...view(-14, -11.5, -22, 1.2, -19.5), where: 'Farmacia: robot y cámara fría' },
    techniques: ['T1199 Relación de confianza (proveedor)', 'T1078 Cuentas válidas (proveedor)', 'T1565 Manipulación de datos (temperatura)', 'T1489 Detención de servicio', 'Buenas prácticas de cadena de frío (OMS)'],
    ref: 'La cadena de frío y la logística automatizada dependen de la red: si se falsea un sensor, nadie sabe que un lote se perdió.',
    mitig: ['Gestión de accesos privilegiados (PAM) con MFA para proveedores', 'Segmentación del servidor de farmacia y la flota AGV', 'Sensor de temperatura redundante con registro independiente', 'Paro de seguridad del AGV por escáner, independiente de la red', 'Mensajes autenticados del servidor de flota'],
    steps: [
      { t: 0, text: 'Con una credencial filtrada del proveedor del robot de farmacia, el atacante entra al portal de soporte.', run: (c) => { c.agv.reset(); c.agv.wait = 999; c.compromise('vendor'); c.net.stream(['vendor', 'fw'], RED, { life: 6 }); c.zone('farm', 'warn', 'Sesión de proveedor'); } },
      { t: 6, text: 'Llega al servidor de farmacia, que también controla la flota de AGV y la cámara fría.', gate: 'BLOQUEADO: el proveedor entra solo con MFA por el gestor de accesos privilegiados (PAM) y la red de farmacia está segmentada. Sesión rechazada.',
        run: (c, b) => { c.net.stream(['vendor', 'fw', 'farmsrv'], RED, { blockAt: b ? 'fw' : null, life: b ? 10 : 6, rate: 8 }); } },
      { t: 12, text: 'Apaga el compresor de la cámara fría y falsea el sensor: la pantalla dice 4.5 °C, pero dentro ya hay 14 °C.', run: (c) => { c.compromise('fw'); c.compromise('farmsrv'); c.compromise('frio'); S.screens.spoofFrio = true; S.frio.target = 14; c.zone('frio', 'attack', 'Sensor falseado'); c.mark('frio', 'Temperatura falseada', '#ff3030'); } },
      { t: 19, go: view(6.5, -1.3, -2, 0.8, 0.3), text: 'Cambia la ruta del AGV de medicamentos y le quita el límite de velocidad.', run: (c) => { c.compromise('disp'); c.agvStrike(); c.zone('farm', 'attack', 'AGV desviado'); } },
      { t: 27, kind: 'impact', text: 'El AGV golpea a un camillero en el pasillo. Se detienen las entregas de medicamentos a los pisos.' },
      { t: 35, kind: 'impact', text: 'Se descubre la temperatura real: un lote de vacunas y biológicos de USD 180 000 se pierde.', run: (c) => { S.frio.shown = 14; S.screens.spoofFrio = false; S.kpi.wasteUSD += 180000; c.zone('frio', 'stop', 'Lote perdido'); } },
    ],
  },
  {
    id: 'quirofano', n: 6, title: 'Manipulación de una bomba de infusión', short: 'USB en biomédica → servidor de dispositivos → bomba',
    view: { ...view(-8.5, 18.6, -8.5, 1.1, 21.4), where: 'Ingeniería biomédica' },
    techniques: ['T1091 Propagación por medios removibles (USB)', 'T1021 Servicios remotos', 'T1210 Explotación de servicios remotos', 'T1565 Manipulación de parámetros de la bomba', 'FDA / IEC 81001-5-1: ciberseguridad de dispositivos médicos'],
    ref: 'Avisos reales de la FDA: bombas de infusión con mandos de red sin autenticación (Hospira Symbiq, 2015).',
    mitig: ['Control de USB y lista blanca de aplicaciones en biomédica', 'Segmentación por quirófano y por tipo de dispositivo', 'Firmas de firmware y comandos autenticados en bombas', 'Bibliotecas de dosis con límites duros en la bomba', 'Inventario y parches de dispositivos (FDA / IEC 81001-5-1)'],
    steps: [
      { t: 0, text: 'En Ingeniería biomédica conectan una USB "de actualización" del fabricante. Trae malware.', run: (c) => { c.screen('biomed', 'alert'); c.compromise('biomed'); c.mark('biomed', 'USB con malware', '#ffb020'); c.zone('hub', 'warn', 'Equipo infectado'); } },
      { t: 6, text: 'Desde esa estación llega al servidor de dispositivos médicos, que administra las bombas de infusión.', gate: 'BLOQUEADO: la lista blanca impide ejecutar el malware y la red de dispositivos está segmentada. Las bombas solo aceptan comandos firmados.',
        run: (c, b) => { c.net.stream(['biomed', 'dev'], RED, { blockAt: b ? 'dev' : null, life: b ? 10 : 5, rate: 8 }); } },
      { t: 12, go: 'qx', text: 'Envía un comando a la bomba del quirófano en plena cirugía: la infusión pasa de 12 a 120 mL/h.', run: (c) => { c.compromise('dev'); c.compromise('bomba'); c.net.stream(['dev', 'bomba'], RED, { life: 6 }); S.screens.pumpHack = true; S.pump.rate = 120; c.mark('bomba', 'Dosis alterada', '#ff3030'); c.zone('qx', 'attack', 'Bomba alterada'); } },
      { t: 19, kind: 'impact', text: 'La presión del paciente cae y suena la alarma crítica de anestesia. El equipo suspende la cirugía para estabilizarlo.', run: (c) => { c.vitals.or.mode = 'crit'; c.orCritical(); c.alarm(true); } },
      { t: 28, kind: 'impact', text: 'Hay que revisar todas las bombas del hospital: se cancelan las cirugías programadas y el quirófano queda fuera de servicio.', run: (c) => { c.svcDown('qx'); c.zone('qx', 'stop', 'Revisión de bombas'); } },
    ],
  },
];

export class ScenarioEngine {
  constructor(ctx) { this.ctx = ctx; this.active = null; this.t = 0; this.idx = 0; this.log = []; this.blocked = false; }
  start(id) {
    this.ctx.resetAll();
    const def = DEFS.find((d) => d.id === id);
    if (!def) return;
    this.active = def; S.scenario = def;
    this.t = 0; this.idx = 0; this.log = []; this.blocked = false;
    S.ui.tab = 'escenario'; S.ui.sub = 'log'; S.ui.dirty = true;
    this.ctx.audio.alert();
    // narradora: presenta el escenario y el primer paso espera a que termine la presentación
    const n = this.ctx.narr;
    if (n && S.narration) {
      n.stop();
      this.waitNarr = true;
      n.ready.then(() => {
        if (this.active !== def) return;
        if (!n.on) { this.waitNarr = false; return; }
        n.prefetch(id); const m = n.scen(id);
        if (m && m.intro) { n.say(m.intro); this.introWait = true; }
        this.waitNarr = false;
      });
    } else this.waitNarr = false;
  }
  stop() { this.active = null; S.scenario = null; this.log = []; this.introWait = false; S.ui.dirty = true; this.ctx.narr?.stop(); }
  update(dt) {
    const a = this.active;
    if (!a || this.waitNarr) return;
    const n = this.ctx.narr;
    if (this.introWait) { if (n && n.on && n.busy) return; this.introWait = false; }
    const next = !this.blocked && a.steps[this.idx];
    const hold = n && n.on && n.busy && next && this.t + dt >= next.t;
    if (!hold) this.t += dt;
    while (!hold && !this.blocked && this.idx < a.steps.length && this.t >= a.steps[this.idx].t) {
      const i = this.idx, st = a.steps[this.idx++];
      const nm = n && n.on ? n.scen(a.id) : null;
      if (st.gate && S.defenses) {
        if (nm && nm.steps[i]) n.say(nm.steps[i].voz);
        if (nm && nm.gate) { n.sfx(nm.gate.sfx); n.say(nm.gate.voz); }
        st.run?.(this.ctx, true);
        this.blocked = true;
        this.log.push({ text: st.text, kind: 'step', t: this.t });
        this.log.push({ text: st.gate, kind: 'block', t: this.t });
        this.ctx.fwFlash?.();
        this.ctx.audio.alert();
        if (nm && nm.outro) n.say(nm.outro);
      } else {
        st.run?.(this.ctx, false);
        if (st.go) this.ctx.goto?.(st.go);
        this.log.push({ text: st.text, kind: st.kind || 'step', t: this.t });
        const ns = nm && nm.steps[i];
        if (ns) { n.sfx(ns.sfx); n.say(ns.voz); }
        if (nm && this.idx >= a.steps.length) n.say(nm.outro);
      }
      this.ctx.toast(a, this.log[this.log.length - 1]);
      S.ui.dirty = true;
    }
  }
  get finished() { return this.active && (this.blocked || this.idx >= this.active.steps.length); }
}
