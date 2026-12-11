# NovaGen VR · Hospital · Biolaboratorio · Cadena de medicamentos

Simulador WebXR de concientización en ciberseguridad para **Meta Quest 3** y navegador de PC, de **INET · Cybersecurity Experts**.
Es la segunda entrega de la serie iniciada con *Planta Automotriz VR IN*: un hospital a escala real con sus procesos funcionando
y **6 escenarios de ciberataque** que van de la red de TI a los equipos clínicos y OT, con impacto visible en la operación,
en el dinero y en la seguridad de pacientes y personal, y el contraste **sin controles / con controles**.

**Demo:** https://tekb4lam.github.io/Novagen-VR/

## Cómo usarlo

### En el Meta Quest 3
1. Abre el navegador del visor y entra a la URL de la demo.
2. Toca **Entrar a VR**. Puedes usarlo de pie o sentado.
3. Controles:
   - **Stick izquierdo:** caminar (locomoción suave; mantén el grip para ir más rápido).
   - **Stick derecho ↑ y soltar:** teletransporte con arco. **← / →:** giro por pasos de 30°.
   - **Botón X:** mostrar u ocultar el tablet (muñeca izquierda). **Botón Y:** red por segmentos superpuesta.
   - **Láser del control derecho + gatillo:** elegir en el tablet.

### En la PC (preparar la plática)
`W A S D` caminar · `Shift` correr · arrastrar con el ratón: mirar · `1`–`6` escenarios · `F` controles de seguridad ·
`N` red · `V` siguiente parada · `R` reiniciar · `T` ocultar el panel. El tablet también funciona con clics.

### Tablet
- **Riesgos:** los 6 escenarios, el interruptor **Controles de seguridad** y **Reiniciar hospital**.
- **Recorrido:** 12 paradas numeradas en el orden del proceso.
- **Escenario:** bitácora de pasos, técnicas (MITRE ATT&CK / ATLAS, OWASP LLM), controles que lo habrían evitado e indicadores.
- **Opciones:** sonido ambiente, narradora y efectos, velocidad, escala de impacto y créditos.

## Recorrido (12 paradas)
1. Vista elevada (mirador) · 2. Urgencias (ambulancia, admisión, triage) · 3. Central de enfermería · 4. Habitaciones ·
5. Quirófano · 6. Conexión: tubo neumático y AGV de medicamentos · 7. Laboratorio clínico (banda de muestras) ·
8. Biolaboratorio BSL-3 (esclusa, autoclave) · 9. Farmacia y cadena de frío (robot dispensador) · 10. Centro de datos ·
11. IA local: agentes · 12. SOC y sala BMS.

## Escenarios
| # | Escenario | Ruta del ataque | Control que lo bloquea | Impacto sin controles |
|---|---|---|---|---|
| 1 | Ransomware y robo de expedientes | Phishing en Admisión → correo/AD → EHR → Internet → cifrado | MFA y segmentación TI / clínica | EHR, PACS y LIS cifrados; 186 000 expedientes; desvío de ambulancias; paciente agravado |
| 2 | Ataque a la IA local | PDF con instrucciones ocultas → agente externo → herramienta EHR → Internet | Mínimo privilegio en herramientas y guardrails | 12 400 expedientes expuestos; asistente apagado |
| 3 | Falla de comunicación en monitores | Wi-Fi de invitados → red plana → telemetría saturada | VLAN de dispositivos médicos y NAC | Central sin señal; paciente en paro detectado tarde |
| 4 | Sabotaje al BMS del biolaboratorio | Acceso remoto del proveedor → control HVAC/autoclave del BMS | Jump server con MFA y cambios firmados | Presión positiva, esclusa abierta, vapor; técnico lesionado |
| 5 | Cadena de medicamentos: frío y AGV | Credencial de tercero → servidor de farmacia → monitoreo de frío y flota AGV | PAM con MFA y segmentación | Lote de USD 180 000 perdido; camillero golpeado por el AGV |
| 6 | Manipulación de una bomba de infusión | USB en biomédica → servidor de dispositivos → bomba del quirófano | Lista blanca y comandos firmados | Alarma crítica en cirugía; quirófano fuera de servicio |

Los indicadores (pacientes/h, dosis/h, muestras/h, tiempo afectado, costo, expedientes expuestos e incidentes de seguridad)
usan supuestos ilustrativos editables en `src/config.js`. Normas citadas: HIPAA, IEC 80001-1, HHS 405(d) HICP,
ISO 27001 / 27799, NIST CSF 2.0, NOM-024-SSA3 y la ley mexicana de protección de datos personales.

## Desarrollo
- Pila: three.js 0.170 + WebXR (`immersive-vr`, `local-floor`), módulos ES en `src/`, empaquetado con esbuild en un solo
  `index.html` (`node build.mjs`), recursos en `assets/`. Sin servidor propio; se publica con GitHub Pages desde `main`.
- Narración y efectos: guion en `tools/narracion.json`; `XI_API_KEY=… python3 tools/gen_audio.py [--only clave] [--force]`
  (la clave se lee solo de la variable de entorno). Verificación por transcripción local: `python3 tools/verificar_audio.py`.
- Texturas propias del hospital (piso vinílico, plafón reticular, pintura): `python3 tools/texturas_hospital.py`.
- Pruebas en `tools/pruebas/`: capturas por parada y por fase (`capturas.py`), emulador IWER Meta Quest 3 (`vr_iwer.py`),
  objetos encimados con `?dbgprims` (`encimados.py`) y llamadas de dibujo (`llamadas.py`).

## Versiones
- **v1–v2:** hospital, recorrido de 12 paradas, 6 escenarios, narradora y efectos de sonido.
- **v3–v4:** utilería de Poly Haven y Sketchfab; enfermería, médicos y equipos de laboratorio de Meshy.
- **v5:** ambientación hospitalaria (piso vinílico, plafón 60 × 60, zoclo, lambrín y pasamanos en pasillos, taller de
  ingeniería biomédica); se quitan las plantas y sofás mal acomodados y lo heredado de la planta industrial
  (modelo Purdue, PLC/SCADA, supervisor con casco). La red se muestra por segmentos hospitalarios (IEC 80001-1, HHS 405(d)).

Créditos y licencias: ver [CREDITOS.md](CREDITOS.md). Uso no comercial.
