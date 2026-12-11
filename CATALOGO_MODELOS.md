# Catálogo de modelos de NovaGen VR

Estado de los modelos 3D por zona: qué ya está integrado, qué se descarga de Sketchfab con tu token y qué conviene generar en **Meshy AI**.
Todos son de uso no comercial con su crédito en `CREDITOS.md`.

## 1. Integrados (Poly Haven, CC0) — `assets/models/props/`

| Modelo | Dónde se usa | Origen |
|---|---|---|
| `silla_ruedas.glb` | Hub de elevadores, acceso de ambulancias, acceso principal | wheelchair_01 |
| `planta.glb`, `planta2.glb` | Urgencias, enfermería, pasillo, SOC, IA (en maceta procedural) | anthurium_botany_01, calathea_orbifolia_01 |
| `extintor.glb` | Pasillo principal, laboratorio, farmacia, centro de datos, biolab | korean_fire_extinguisher_01 |
| `reloj.glb` | Urgencias, quirófano, laboratorio, SOC, enfermería | wall_clock |
| `sillon.glb` | Sillón de acompañante en las 10 habitaciones | modern_arm_chair_01 |
| `sofa.glb` | Sala de espera de Urgencias | sofa_02 |
| `microscopio.glb` | Laboratorio clínico y biolaboratorio | industrial_microscope |
| `escritorio.glb` | Ingeniería biomédica | metal_office_desk |
| `camara.glb` | Cámaras de seguridad en pasillo y zonas | security_camera_02 |
| `laptop.glb` | Disponible para el equipo del atacante | classic_laptop |

## 2. Sketchfab (CC-BY) — integrados en la v4

Descargados con `SKETCHFAB_TOKEN=… python3 tools/sketchfab_dl.py`. Integrados: ambulancia, mesa quirúrgica, cortinas con monitor, suero, bancadas, carros, esterilizador, negatoscopio, incubadora y desfibrilador. Descartados: la camilla (sin colchón; se queda la procedural), la máquina de anestesia (muy simple) y los dos personajes (la optimización les quita el esqueleto; se usan los de Meshy).

| Clave | Modelo | Autor | Triángulos |
|---|---|---|---|
| `ambulancia_sk` | Shvan '92 Ambulance – Low Poly | DanielZhabotinsky | 26 k → 14 k |
| `camilla_sk` | Paramedics Ramsden Stretcher Trolley | zramsden | 9.8 k → 6 k |
| `mesa_qx_sk` | Operating Table (con lámparas quirúrgicas) | shashkinv1ad | 46 k → 18 k |
| `cortina_monitor_sk` | Bed Curtain and Vital Signs Monitor | EDIIIC | 8.8 k |
| `suero_sk` | IV Stand and Bag | Somar52 | 3.8 k |
| `silla_espera_sk` | Waiting Chair (bancada metálica) | ranahacs | 12 k → 6 k |
| `carro_medico_sk` | Medical Cart | NicolasVB | 17.8 k → 8 k |
| `autoclave_sk` | Esterilizador RVEQ21 | EBP | 2.3 k |
| `negatoscopio_sk` | Medical X-ray Image Viewer | re1monsen | 12.5 k → 6 k |
| `incubadora_sk` | Incubator | kodapojken | 2 k |
| `desfibrilador_sk` | UK Automated External Defibrillator | jacobwarrenlee | 3.6 k |
| `anestesia_sk` | Anesthesia machine | limj4913 | 0.7 k |
| `doctor_sk` | Doctor (bata blanca) | BrushDip | 12.8 k |
| `enfermera_qx_sk` | Nurse Surgical Rigged | bachelorgkv | 35 k → 16 k |

> Los dos personajes de Sketchfab se integran solo si su esqueleto es compatible con Mixamo (lo reviso al descargar);
> si no, se quedan como referencia y se generan en Meshy.

Otra fuente CC0 compatible: **Quaternius · Ultimate Animated Character Pack** trae `Doctor_Female_Young/Old` y
`Doctor_Male_Young/Old` animados, pero Google Drive bloquea la descarga automática por cuota. Se puede bajar a mano desde
https://quaternius.com/packs/ultimatedanimatedcharacter.html (carpeta glTF) y dejarlos en tu carpeta del proyecto.

## 3. Meshy AI

**Ya integrados (v4):** `rol_enfermera`, `rol_medico`, `rol_medica`, `cabina_bioseguridad`, `analizador_la` y `autoclave_puerta`.

**Pendientes:**

**Personas:** pose A, texturizado, auto-rig de Meshy, exporta **GLB con esqueleto Mixamo** e incluye *Idle*, *Walking* y, si se
puede, *Sitting/Typing*. Objetivo 10–20 mil triángulos y texturas de 1024 px. El código acomoda la cadera sobre la silla
y genera las poses de trabajo y de alarma.

| Archivo | Prompt sugerido para Meshy (en inglés da mejores resultados) |
|---|---|
| `rol_enfermera.glb` | Realistic Latina female nurse, teal hospital scrubs, white sneakers, hair in a bun, ID badge, A-pose, full body, game-ready |
| `rol_medico.glb` | Realistic Mexican male doctor, long white lab coat over blue scrubs, stethoscope around neck, short dark hair, A-pose, full body |
| `rol_medica.glb` | Realistic female doctor, white lab coat, light blue blouse, dark trousers, stethoscope, glasses, A-pose, full body |
| `rol_cirujano.glb` | Surgeon in green surgical gown, surgical cap and mask, blue latex gloves, A-pose, full body, game-ready |
| `rol_paciente.glb` | Adult patient in light blue hospital gown with small print, barefoot, A-pose, full body |
| `rol_paramedico.glb` | Paramedic in red and navy uniform with reflective stripes, cargo pants, boots, A-pose, full body |
| `rol_camillero.glb` | Hospital orderly in navy blue scrubs with reflective stripes, A-pose, full body |
| `rol_biolab.glb` | Lab technician in white full-body biosafety suit (Tyvek) with hood, clear face visor, PAPR blower on belt, blue nitrile gloves, A-pose |
| `rol_farmaceutico.glb` | Pharmacist in white lab coat over grey shirt, glasses, A-pose, full body |
| `rol_recepcionista.glb` | Hospital receptionist, navy blazer with ID lanyard, A-pose, full body |

**Equipos** (una malla está bien si no tiene partes móviles; si las tiene, **pide cada pieza por separado**):

| Archivo | Prompt sugerido | Notas |
|---|---|---|
| `cabina_bioseguridad.glb` | Class II biological safety cabinet, white steel body, glass front sash, stainless work surface, blue top panel | Estática, 1.5 m de frente |
| `autoclave_puerta.glb` + `autoclave_cuerpo.glb` | Large stainless steel laboratory autoclave, front loading round door; door as separate object | Puerta separada para animarla |
| `analizador_lab.glb` | Automated clinical chemistry analyzer, white and blue, sample rack, touchscreen | Estático |
| `robot_farmacia.glb` | Pharmacy automation robot cabinet, glass walls, shelves with medicine boxes, orange gantry arm | El pórtico se sigue animando por código |
| `refrigerador_vacunas.glb` | Medical vaccine refrigerator with glass door and digital temperature display | Estático |
| `agv_hospital.glb` | Autonomous hospital delivery robot (TUG style) towing a closed medicine cart | Ruedas aparte si se quiere animar |
| `kiosco_ia.glb` | Self-service hospital kiosk with vertical touchscreen | La pantalla sigue siendo un lienzo animado |
| `estacion_tubo.glb` | Pneumatic tube station for hospitals, wall mounted, with capsule | Estático |
| `bomba_infusion.glb` | Medical infusion pump mounted on IV pole clamp | Estático |
| `esclusa_puerta.glb` | Airlock sliding door, white, small window | Una hoja; se duplica y anima por código |

Deja los GLB en `Novagen-VR\modelos_meshy\` y los optimizo (PyMeshLab respetando la textura, 3–22 mil triángulos) e integro.
