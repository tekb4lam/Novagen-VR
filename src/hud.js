import * as THREE from 'three';
import { BRAND, SHORT, COST_PER_MIN_USD, PAT_H, LOCATIONS } from './config.js';
import { CanvasPanel, FONT, roundRect, wrapText, warnIcon } from './util.js';
import { S, allOK } from './state.js';
import { DEFS } from './scenarios.js';
import { drawNet } from './network.js';
import { kpiValues, fmt, fmtT, drawKPI, drawSCADA, drawAdm, drawKiosk, drawApp, drawFrio, drawBioP, drawPACS, drawIA, drawRansom } from './screens.js';
export { kpiValues };

const COL = { bg: '#0b1620', panel: '#13222f', panel2: '#1a2e3e', line: '#28445a', text: '#e8f1f8', mute: '#8aa4b8', accent: '#38e1ff', red: '#ff3b3b', amber: '#ffb020', green: '#2ecc71' };
export class HUD {
  constructor(scene, W, actions) {
    this.W = W; this.actions = actions;
    this.tablet = new CanvasPanel(1024, 680, 0.36);
    this.tablet.mat.depthTest = true;
    this.tablet.mesh.renderOrder = 5;
    this.buttons = [];
    this.hover = null;
    this.toast = new CanvasPanel(1024, 300, 1.05, { transparent: true, fog: false });
    this.toast.mat.depthTest = false;
    this.toast.mesh.renderOrder = 20;
    this.toast.mesh.visible = false;
    scene.add(this.toast.mesh);
    this.toastT = 0;
    this.toastData = null;
    this.timer = 0;
    this.dom = null;
    this.lastScreens = '';
    this.mode = { adm: 'normal', kiosk: 'normal', biomed: 'normal' };
  }

  // ================= TABLET =================
  btn(id, x, y, w, h, action, draw) { this.buttons.push({ id, x, y, w, h, action }); draw(this.hover === id); }
  drawTablet() {
    const p = this.tablet, ctx = p.ctx, W = p.w, H = p.h;
    this.buttons = [];
    ctx.fillStyle = COL.bg; ctx.fillRect(0, 0, W, H);
    // header
    ctx.fillStyle = COL.panel; ctx.fillRect(0, 0, W, 72);
    ctx.fillStyle = COL.accent; ctx.font = `800 22px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(BRAND.toUpperCase(), 24, 24);
    ctx.fillStyle = COL.text; ctx.font = `700 26px ${FONT}`; ctx.fillText(SHORT + ' · Hospital · Biolab · Medicamentos', 24, 52, W - 290);
    const run = allOK();
    ctx.fillStyle = run ? COL.green : COL.red; roundRect(ctx, W - 236, 16, 216, 42, 21); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = `800 19px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(run ? '● HOSPITAL OPERANDO' : '● OPERACIÓN AFECTADA', W - 128, 38, 200);
    // tabs
    const tabs = [['riesgos', 'Riesgos'], ['recorrido', 'Recorrido'], ['escenario', 'Escenario'], ['opciones', 'Opciones']];
    const tw = (W - 40) / tabs.length;
    tabs.forEach(([id, label], i) => {
      this.btn('tab_' + id, 20 + i * tw, 84, tw - 8, 48, () => { S.ui.tab = id; }, (hov) => {
        const act = S.ui.tab === id;
        ctx.fillStyle = act ? (id === 'escenario' && S.scenario ? '#5a1414' : COL.panel2) : hov ? '#16293a' : COL.panel;
        roundRect(ctx, 20 + i * tw, 84, tw - 8, 48, 10); ctx.fill();
        if (act) { ctx.fillStyle = id === 'escenario' ? COL.red : COL.accent; ctx.fillRect(20 + i * tw + 10, 128, tw - 28, 4); }
        ctx.fillStyle = act ? '#fff' : COL.mute; ctx.font = `700 24px ${FONT}`; ctx.textAlign = 'center';
        ctx.fillText(label, 20 + i * tw + (tw - 8) / 2, 109);
      });
    });
    const y0 = 148;
    if (S.ui.tab === 'riesgos') this.tabRisks(ctx, W, H, y0);
    else if (S.ui.tab === 'recorrido') this.tabTour(ctx, W, H, y0);
    else if (S.ui.tab === 'opciones') this.tabOptions(ctx, W, H, y0);
    else if (S.ui.tab === 'escenario') { if (S.scenario) this.tabScenario(ctx, W, H, y0); else this.tabNoScenario(ctx, W, H, y0); }
    else { S.ui.tab = 'riesgos'; this.tabRisks(ctx, W, H, y0); }
    p.update();
    if (this.dom) { const d = this.dom.getContext('2d'); d.clearRect(0, 0, this.dom.width, this.dom.height); d.drawImage(p.canvas, 0, 0, this.dom.width, this.dom.height); }
    S.ui.dirty = false;
  }
  tabRisks(ctx, W, H, y0) {
    const bw = (W - 52) / 2, bh = 112;
    DEFS.forEach((d, i) => {
      const x = 20 + (i % 2) * (bw + 12), y = y0 + Math.floor(i / 2) * (bh + 10);
      this.btn('sc_' + d.id, x, y, bw, bh, () => this.actions.start(d.id), (hov) => {
        const act = S.scenario && S.scenario.id === d.id;
        ctx.fillStyle = act ? '#4a1010' : hov ? '#1d3447' : COL.panel; roundRect(ctx, x, y, bw, bh, 14); ctx.fill();
        ctx.strokeStyle = act ? COL.red : hov ? COL.accent : COL.line; ctx.lineWidth = 3; roundRect(ctx, x, y, bw, bh, 14); ctx.stroke();
        ctx.fillStyle = act ? COL.red : '#24394b'; ctx.beginPath(); ctx.arc(x + 44, y + bh / 2, 28, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = `800 30px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText(String(d.n), x + 44, y + bh / 2 + 1);
        ctx.textAlign = 'left'; ctx.font = `700 25px ${FONT}`; ctx.fillStyle = '#fff';
        wrapText(ctx, d.title, x + 88, y + 34, bw - 100, 28, 2);
        ctx.font = `500 18px ${FONT}`; ctx.fillStyle = COL.mute; ctx.fillText(d.short, x + 88, y + bh - 20, bw - 100);
      });
    });
    const yb = y0 + 3 * (bh + 10) + 6, bw2 = (W - 52) / 2;
    this.btn('def', 20, yb, bw2, 76, () => { S.defenses = !S.defenses; }, (hov) => {
      ctx.fillStyle = S.defenses ? '#0e4d2c' : hov ? '#1d3447' : COL.panel; roundRect(ctx, 20, yb, bw2, 76, 14); ctx.fill();
      ctx.strokeStyle = S.defenses ? COL.green : COL.line; ctx.lineWidth = 3; roundRect(ctx, 20, yb, bw2, 76, 14); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.font = `800 25px ${FONT}`; ctx.fillText('Controles de seguridad: ' + (S.defenses ? 'ON' : 'OFF'), 40, yb + 28, bw2 - 40);
      ctx.font = `500 18px ${FONT}`; ctx.fillStyle = S.defenses ? '#b8f5cf' : COL.mute; ctx.fillText(S.defenses ? 'El próximo ataque será bloqueado' : 'Actívalos y repite un ataque para comparar', 40, yb + 56, bw2 - 40);
    });
    this.btn('reset', 32 + bw2, yb, bw2, 76, () => this.actions.reset(), (hov) => {
      ctx.fillStyle = hov ? '#2b3e4f' : COL.panel2; roundRect(ctx, 32 + bw2, yb, bw2, 76, 14); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = `800 26px ${FONT}`; ctx.fillText('↺ Reiniciar hospital', 32 + bw2 + bw2 / 2, yb + 39);
    });
  }
  tabTour(ctx, W, H, y0) {
    const cols = 3, bw = (W - 40 - (cols - 1) * 12) / cols, bh = 92;
    LOCATIONS.forEach((l, i) => {
      const x = 20 + (i % cols) * (bw + 12), y = y0 + Math.floor(i / cols) * (bh + 12);
      this.btn('loc_' + l.id, x, y, bw, bh, () => this.actions.go(l), (hov) => {
        ctx.fillStyle = hov ? '#1d3447' : COL.panel; roundRect(ctx, x, y, bw, bh, 14); ctx.fill();
        ctx.strokeStyle = hov ? COL.accent : COL.line; ctx.lineWidth = 3; roundRect(ctx, x, y, bw, bh, 14); ctx.stroke();
        ctx.fillStyle = COL.accent; ctx.font = `800 22px ${FONT}`; ctx.textAlign = 'left'; ctx.fillText(String(i + 1).padStart(2, '0'), x + 18, y + 30);
        ctx.fillStyle = '#fff'; let fs = 26; ctx.font = `700 ${fs}px ${FONT}`;
        while (fs > 16 && ctx.measureText(l.name).width > bw - 30) { fs -= 1; ctx.font = `700 ${fs}px ${FONT}`; }
        ctx.fillText(l.name, x + 18, y + 64);
      });
    });
    ctx.fillStyle = COL.mute; ctx.font = `500 19px ${FONT}`; ctx.textAlign = 'left';
    ctx.fillText('Stick izq.: caminar · Stick der. ↑: teletransporte · ←/→: girar · X: tablet · Y: red', 20, H - 22, W - 40);
  }
  tabOptions(ctx, W, H, y0) {
    const rows = [
      ['net', 'Capa de red por niveles (Purdue)', S.showNetwork ? 'Visible' : 'Oculta', () => { S.showNetwork = !S.showNetwork; }, S.showNetwork],
      ['def2', 'Controles de seguridad (defensa en profundidad)', S.defenses ? 'ON' : 'OFF', () => { S.defenses = !S.defenses; }, S.defenses],
      ['snd', 'Sonido ambiente y alarmas', S.sound ? 'ON' : 'OFF', () => this.actions.sound(), S.sound],
      ['nar', 'Narradora y efectos de los escenarios', S.narration ? 'ON' : 'OFF', () => this.actions.narration(), S.narration],
      ['spd', 'Velocidad de la simulación', '×' + S.simSpeed, () => { S.simSpeed = S.simSpeed === 1 ? 2 : S.simSpeed === 2 ? 4 : 1; }, S.simSpeed > 1],
      ['cst', 'Escala de impacto (costos y tiempos)', S.timeScale === 1 ? 'Tiempo real' : '1 s = 1 min', () => { S.timeScale = S.timeScale === 1 ? 60 : 1; }, S.timeScale > 1],
    ];
    rows.forEach(([id, label, val, fn, on], i) => {
      const y = y0 + i * 71;
      this.btn('opt_' + id, 20, y, W - 40, 62, fn, (hov) => {
        ctx.fillStyle = hov ? '#1d3447' : COL.panel; roundRect(ctx, 20, y, W - 40, 62, 14); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = `700 24px ${FONT}`; ctx.textAlign = 'left'; ctx.fillText(label, 44, y + 32, W - 330);
        ctx.fillStyle = on ? COL.green : '#33485a'; roundRect(ctx, W - 260, y + 9, 216, 44, 22); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = `800 22px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText(val, W - 152, y + 32);
      });
    });
    ctx.fillStyle = COL.mute; ctx.font = `500 18px ${FONT}`; ctx.textAlign = 'left';
    ctx.fillText(`Supuestos: USD ${fmt(COST_PER_MIN_USD)}/min de operación afectada · ${PAT_H} pacientes/h · USD 400 por expediente (editables).`, 20, H - 22, W - 40);
    ctx.font = `500 15px ${FONT}`; ctx.fillStyle = '#6f8ba0';
    ctx.fillText('Créditos: personaje base Mixamo/three.js · analistas, racks y tablero PLC: Meshy AI · Texturas, HDRI y utilería: Poly Haven (CC0)', 20, H - 70, W - 40);
    ctx.fillText('Narración (voz "Angelica") y efectos: ElevenLabs · Controles: WebXR Input Profiles (MIT) · Uso no comercial · INET', 20, H - 50, W - 40);
  }
  tabScenario(ctx, W, H, y0) {
    const d = S.scenario, eng = this.actions.engine;
    ctx.fillStyle = COL.red; ctx.font = `800 28px ${FONT}`; ctx.textAlign = 'left';
    ctx.fillText(`${d.n}. ${d.title}`, 20, y0 + 18, 610);
    // sub tabs
    [['log', 'Cronología'], ['tech', 'Técnicas y defensa']].forEach(([id, label], i) => {
      const x = 20 + i * 180;
      this.btn('sub_' + id, x, y0 + 40, 170, 40, () => { S.ui.sub = id; }, (hov) => {
        const act = (S.ui.sub || 'log') === id;
        ctx.fillStyle = act ? COL.panel2 : hov ? '#16293a' : COL.bg; roundRect(ctx, x, y0 + 40, 170, 40, 8); ctx.fill();
        ctx.strokeStyle = act ? COL.accent : COL.line; ctx.lineWidth = 2; roundRect(ctx, x, y0 + 40, 170, 40, 8); ctx.stroke();
        ctx.fillStyle = act ? '#fff' : COL.mute; ctx.font = `700 19px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText(label, x + 85, y0 + 61, 156);
      });
    });
    const lx = 20, lw = 610, ly = y0 + 96;
    ctx.textAlign = 'left';
    if ((S.ui.sub || 'log') === 'log') {
      let y = ly;
      const log = eng.log;
      const start = Math.max(0, log.length - 5);
      for (let i = start; i < log.length; i++) {
        const e = log[i], c = e.kind === 'block' ? COL.green : e.kind === 'impact' ? COL.red : COL.amber;
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(lx + 12, y + 12, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = COL.mute; ctx.font = `600 16px ${FONT}`; ctx.fillText('T+' + Math.round(e.t) + ' s', lx + 30, y + 6);
        ctx.fillStyle = i === log.length - 1 ? '#fff' : '#b8c7d3'; ctx.font = `${i === log.length - 1 ? 600 : 500} 19px ${FONT}`;
        const n = wrapText(ctx, e.text, lx + 30, y + 28, lw - 40, 22, 4);
        y += 34 + n * 22;
        if (y > H - 60) break;
      }
      if (!log.length) { ctx.fillStyle = COL.mute; ctx.font = `500 20px ${FONT}`; ctx.fillText('Iniciando escenario…', lx, ly + 20); }
      if (eng.blocked) { ctx.fillStyle = COL.green; ctx.font = `800 22px ${FONT}`; ctx.fillText('✔ Ataque contenido por los controles de seguridad', lx, H - 24); }
    } else {
      ctx.fillStyle = COL.accent; ctx.font = `800 20px ${FONT}`; ctx.fillText('Técnicas (MITRE ATT&CK / ATLAS · OWASP LLM)', lx, ly + 6, lw);
      let y = ly + 22;
      ctx.font = `600 18px ${FONT}`;
      d.techniques.forEach((t) => { ctx.fillStyle = COL.panel2; roundRect(ctx, lx, y, lw - 10, 28, 6); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(t, lx + 10, y + 15, lw - 30); y += 33; });
      ctx.fillStyle = COL.green; ctx.font = `800 20px ${FONT}`; ctx.fillText('Controles que lo habrían evitado', lx, y + 14); y += 30;
      ctx.font = `500 18px ${FONT}`; ctx.fillStyle = '#dff7e9';
      d.mitig.forEach((m) => { y += wrapText(ctx, '• ' + m, lx, y + 10, lw - 10, 21, 2) * 21; });
      ctx.fillStyle = COL.mute; ctx.font = `italic 500 16px ${FONT}`; wrapText(ctx, d.ref, lx, H - 44, lw - 10, 19, 2);
    }
    // KPIs
    const k = kpiValues(), kx = 650, kw = W - kx - 20;
    const tiles = [
      ['Estado', k.ok ? 'Operando' : 'AFECTADO', k.ok ? COL.green : COL.red],
      ['Tiempo afectado' + (S.timeScale > 1 ? ' (esc.)' : ''), fmtT(k.down), k.down > 0 ? COL.red : COL.text],
      ['Pacientes/h · Dosis/h', k.pat + ' · ' + k.dose, k.pat < 40 || k.dose < 180 ? COL.red : COL.text],
      ['Costo estimado', 'USD ' + fmt(k.cost), k.cost > 0 ? COL.red : COL.text],
      ['Expedientes expuestos', fmt(k.records), k.records ? COL.amber : COL.text],
      ['Incidentes de seguridad', String(k.safety), k.safety ? COL.red : COL.text],
    ];
    tiles.forEach(([l, v, c], i) => {
      const y = y0 + i * 80;
      ctx.fillStyle = COL.panel; roundRect(ctx, kx, y, kw, 72, 12); ctx.fill();
      ctx.fillStyle = COL.mute; ctx.font = `600 17px ${FONT}`; ctx.textAlign = 'left'; ctx.fillText(l, kx + 16, y + 20);
      ctx.fillStyle = c; ctx.font = `800 28px ${FONT}`; ctx.fillText(v, kx + 16, y + 52, kw - 30);
    });
    this.btn('reset2', kx, H - 52, kw, 42, () => this.actions.reset(), (hov) => {
      ctx.fillStyle = hov ? '#2b3e4f' : COL.panel2; roundRect(ctx, kx, H - 52, kw, 42, 10); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = `800 21px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('↺ Restablecer', kx + kw / 2, H - 30);
    });
  }
  tabNoScenario(ctx, W, H, y0) {
    ctx.fillStyle = COL.mute; ctx.font = `600 26px ${FONT}`; ctx.textAlign = 'left';
    ctx.fillText('Sin escenario activo.', 30, y0 + 40);
    ctx.font = `500 22px ${FONT}`;
    wrapText(ctx, 'Elige un ataque en la pestaña Riesgos. Aquí verás la bitácora de pasos, las técnicas usadas, los controles que lo habrían evitado y los indicadores del hospital.', 30, y0 + 90, W - 60, 30, 5);
  }
  pointer(u, v, click) {
    const x = u * this.tablet.w, y = (1 - v) * this.tablet.h;
    const b = this.buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    const id = b ? b.id : null;
    if (id !== this.hover) { this.hover = id; S.ui.dirty = true; }
    if (click && b) { b.action(); this.actions.click(); S.ui.dirty = true; }
    return !!b;
  }

  // ================= TOAST (panel narrativo que sigue la vista) =================
  showToast(def, entry) { this.toastData = { def, entry }; this.toastT = 0; this.drawToast(); this.toast.mesh.visible = true; }
  drawToast() {
    const p = this.toast, ctx = p.ctx, d = this.toastData; if (!d) return;
    const c = d.entry.kind === 'block' ? COL.green : d.entry.kind === 'impact' ? COL.red : COL.amber;
    ctx.clearRect(0, 0, p.w, p.h);
    ctx.fillStyle = 'rgba(8,14,20,0.9)'; roundRect(ctx, 6, 6, p.w - 12, p.h - 12, 22); ctx.fill();
    ctx.strokeStyle = c; ctx.lineWidth = 6; roundRect(ctx, 6, 6, p.w - 12, p.h - 12, 22); ctx.stroke();
    if (d.entry.kind === 'block') { ctx.fillStyle = COL.green; ctx.font = `900 64px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('✔', 70, 70); }
    else warnIcon(ctx, 70, 70, 74, c);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = c; ctx.font = `800 30px ${FONT}`;
    ctx.fillText((d.entry.kind === 'block' ? 'ATAQUE BLOQUEADO · ' : d.entry.kind === 'impact' ? 'IMPACTO · ' : 'ATAQUE EN CURSO · ') + d.def.title.toUpperCase(), 130, 52, p.w - 160);
    ctx.fillStyle = '#fff'; ctx.font = `600 31px ${FONT}`; ctx.textBaseline = 'top';
    wrapText(ctx, d.entry.text, 130, 94, p.w - 160, 38, 5);
    p.update();
  }

  // ================= PANTALLAS DEL HOSPITAL =================
  screen(id, mode) { this.mode[id] = mode; this.drawScreens(true); }
  drawScreens(all = false) {
    const P = S.player || _p, Sc = this.W.screens, near = (p, d) => all || Math.hypot(P.x - p.mesh.position.x, P.z - p.mesh.position.z) < d;
    const r = S.screens.ransom;
    if (near(Sc.kpi, 40)) drawKPI(Sc.kpi);
    if (near(Sc.kpiSoc, 25)) { drawKPI(Sc.kpiSoc); drawNet(Sc.net); drawSCADA(Sc.scada); }
    if (near(Sc.adm, 20)) drawAdm(Sc.adm, r ? 'ransom' : this.mode.adm);
    if (near(Sc.kiosk, 20)) drawKiosk(Sc.kiosk, this.mode.kiosk);
    if (near(Sc.lis, 22)) drawApp(Sc.lis, 'LIS · Resultados de laboratorio', [['Biometría hemática · Hab. 104', 'Validado'], ['Química sanguínea · Urg. 3', 'En proceso'], ['Gasometría · Quirófano 1', 'URGENTE', '#b00020'], ['Hemocultivo · Hab. 108', 'En incubación'], ['Tiempo de respuesta', '42 min']], { color: '#2563a8', ransom: r });
    if (near(Sc.analyzer, 22)) drawApp(Sc.analyzer, 'Analizador', [['Muestras/h', S.down.has('lab') ? '0' : '120'], ['Estado', S.down.has('lab') ? 'SIN LIS' : 'OK', S.down.has('lab') ? '#b00020' : '#1e7e45']], { color: '#2563a8' });
    if (near(Sc.farm, 22)) drawApp(Sc.farm, 'Farmacia · Surtido de dosis unitarias', [['Pedidos en cola', S.down.has('farm') ? '57' : '6'], ['Robot dispensador', S.down.has('farm') ? 'DETENIDO' : 'Operando', S.down.has('farm') ? '#b00020' : '#1e7e45'], ['AGV en ruta', S.down.has('farm') ? '0/1' : '1/1'], ['Cámara fría', S.screens.spoofFrio ? '4.5 °C (dato falseado)' : S.frio.shown.toFixed(1) + ' °C']], { color: '#2e9d6a', alert: S.screens.spoofFrio ? null : S.frio.shown > 8 ? 'ALERTA: lote fuera de rango 2–8 °C' : null });
    if (near(Sc.frio, 22)) drawFrio(Sc.frio);
    if (near(Sc.bioP, 25)) drawBioP(Sc.bioP);
    if (near(Sc.biomed, 20)) drawApp(Sc.biomed, 'Ingeniería biomédica · Inventario', [['Bombas de infusión', '48'], ['Monitores de signos', '36'], ['Firmware pendiente', '11'], ['USB detectada', this.mode.biomed === 'alert' ? 'Actualizacion_fabricante' : '—', this.mode.biomed === 'alert' ? '#b00020' : '#222']], { color: '#7d6ba8', alert: this.mode.biomed === 'alert' ? 'Proceso desconocido conectando a la red de dispositivos' : null });
    if (near(Sc.pacs, 20)) drawPACS(Sc.pacs);
    if (near(Sc.ia, 22)) drawIA(Sc.ia);
    if (Sc.tvUrg && near(Sc.tvUrg, 22)) drawApp(Sc.tvUrg, 'NovaGen · Sala de espera de Urgencias', [['Turno en atención', r || S.divert ? '—' : 'U-27'], ['Tiempo estimado de espera', S.divert ? 'Sin servicio' : r ? 'Indeterminado' : '35 min', S.divert || r ? '#b00020' : '#222'], ['Triage', S.down.has('urg') ? 'En papel' : 'Digital']], { color: '#b3121f', alert: S.divert ? 'Urgencias en desvío: acuda a otro hospital' : null });
  }
  update(dt) {
    this.timer -= dt;
    if (S.ui.dirty) this.drawTablet();
    if (this.timer <= 0) {
      this.timer = 0.5;
      if (S.ui.tab === 'escenario' && S.scenario) this.drawTablet();
      else { const h = allOK() + '|' + S.defenses; if (h !== this.lastHdr) { this.lastHdr = h; this.drawTablet(); } }
      this.drawScreens(false);
    }
  }
  // Coloca el toast frente a la cabeza con seguimiento suave
  updateToast(dt, cam) {
    if (!this.toast.mesh.visible) return;
    this.toastT += dt;
    const pos = cam.getWorldPosition(_p), dir = cam.getWorldDirection(_dir);
    dir.y = 0; if (dir.lengthSq() < 1e-4) dir.set(0, 0, -1); dir.normalize();
    _t.copy(pos).addScaledVector(dir, 1.7); _t.y = pos.y - 0.3;
    const m = this.toast.mesh;
    if (!this.toastInit) { m.position.copy(_t); this.toastInit = true; }
    m.position.lerp(_t, 1 - Math.exp(-2.5 * dt));
    m.lookAt(pos.x, m.position.y, pos.z);
    m.rotateX(-0.25);
    if (this.toastT > 14 && S.scenario && this.actionsFinished()) this.toast.mesh.visible = false;
  }
  actionsFinished() { return this.actions.engine.finished; }
  hideToast() { this.toast.mesh.visible = false; this.toastData = null; }
}
const _p = new THREE.Vector3(), _dir = new THREE.Vector3(), _t = new THREE.Vector3();
