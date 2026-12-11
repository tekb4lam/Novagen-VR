# Créditos y licencias

Uso **no comercial** (concientización en ciberseguridad hospitalaria) de INET · Cybersecurity Experts.
Los recursos se optimizaron para Meta Quest 3 (mallas simplificadas, compresión meshopt, texturas WebP de 512–1024 px).

| Recurso | Uso en NovaGen VR | Autor / fuente | Licencia |
|---|---|---|---|
| Personaje con esqueleto (`worker.glb`) | Personal clínico, pacientes, paramédicos, camilleros y visitantes (uniformes pintados por código) | Personaje Mixamo de los ejemplos de three.js – https://github.com/mrdoob/three.js/tree/dev/examples/models/gltf | Términos de Mixamo (Adobe) |
| `rol_sala_control_1.glb`, `rol_sala_control_2.glb`, `rol_oficina.glb`, `rol_supervisor.glb`, `rol_mantenimiento.glb` | Analistas del SOC y supervisor | Generados por Michel Loranca con Meshy AI (heredados de Planta Automotriz VR IN) | Propio |
| `rol_enfermera.glb`, `rol_medico.glb`, `rol_medica.glb` | Enfermería y médicos (pacientes, central de enfermería, urgencias, pasillos) | Generados por Michel Loranca con Meshy AI (esqueleto Mixamo) | Propio |
| `cabina_bioseguridad_m.glb`, `analizador_la_m.glb`, `autoclave_puerta_m.glb` | Cabinas de bioseguridad, analizadores del laboratorio y autoclave del BSL-3 (simplificados con PyMeshLab respetando la textura) | Generados por Michel Loranca con Meshy AI | Propio |
| `rack_servidores.glb`, `tablero_plc.glb` | Tablero PLC del biolaboratorio | Generados por Michel Loranca con Meshy AI | Propio |
| Texturas PBR **Floor Tiles 06** y **Grey Plaster** | Piso del hospital (contraste reducido) | Rob Tuytel, Poly Haven – https://polyhaven.com/a/floor_tiles_06 | CC0 |
| Texturas de concreto y panel metálico | Explanada exterior y equipos | Poly Haven – https://polyhaven.com/textures | CC0 |
| HDRI `empty_warehouse_01` | Iluminación y reflejos | Poly Haven – https://polyhaven.com/a/empty_warehouse_01 | CC0 |
| Estantería, carro, cajas, señal de piso mojado, cámara | Utilería | Poly Haven – https://polyhaven.com/models | CC0 |
| Silla de ruedas (`wheelchair_01`), plantas (`anthurium_botany_01`, `calathea_orbifolia_01`), extintor (`korean_fire_extinguisher_01`), reloj (`wall_clock`), sillón (`modern_arm_chair_01`), sofá (`sofa_02`), microscopio (`industrial_microscope`), escritorio (`metal_office_desk`), cámara (`security_camera_02`), laptop (`classic_laptop`) | Utilería del hospital (`assets/models/props/`) | Poly Haven – https://polyhaven.com/models | CC0 |
| Perfiles y modelos de controles (Touch Plus de Quest 3, Touch Plus v2, Touch v3, genérico) | Controles en VR | WebXR Input Profiles – https://github.com/immersive-web/webxr-input-profiles | MIT |
| Shvan '92 Ambulance – Low Poly (`ambulancia_sk.glb`) | Ambulancia | DanielZhabotinsky – https://sketchfab.com/3d-models/2856dd3c61f940909dced9a5c0379484 | CC BY 4.0 |
| Operating Table (`mesa_qx_sk.glb`) | Mesa quirúrgica con lámparas | shashkinv1ad – https://sketchfab.com/3d-models/e3a4512227d34b098e2ef0d11c8a80fd | CC BY 4.0 |
| Bed Curtain and Vital Signs Monitor (`cortina_monitor_sk.glb`) | Cubículos de triage | EDIIIC – https://sketchfab.com/3d-models/295ed50eeaa249e8bbeed7b305d3da71 | CC BY 4.0 |
| IV Stand and Bag (`suero_sk.glb`) | Postes de suero | Somar52 – https://sketchfab.com/3d-models/a93a8e70ecd2459c99e7812c6e09b88c | CC BY 4.0 |
| Waiting Chair (`silla_espera_sk.glb`) | Bancadas de espera | ranahacs – https://sketchfab.com/3d-models/3bd109dcaaab463b92e747ad6f95f46f | CC BY 4.0 |
| Medical Cart (`carro_medico_sk.glb`) | Carros médicos | NicolasVB – https://sketchfab.com/3d-models/2a0a574f9e374702af8c415fce296f45 | CC BY 4.0 |
| Esterilizador RVEQ21 (`autoclave_sk.glb`) | Esterilización junto al quirófano | EBP – https://sketchfab.com/3d-models/d3e1d1e363de41249d041fb3540d256f | CC BY 4.0 |
| Medical X-ray Image Viewer (`negatoscopio_sk.glb`) | Negatoscopios (reanimación y quirófano) | re1monsen – https://sketchfab.com/3d-models/1caaa90f0e6b48d08109e517ddd8aab0 | CC BY 4.0 |
| Incubator (`incubadora_sk.glb`) | Incubadora del biolaboratorio | kodapojken – https://sketchfab.com/3d-models/19d77c14b2704058adcb064c30cc799e | CC BY 4.0 |
| UK Automated External Defibrillator (`desfibrilador_sk.glb`) | Desfibriladores en pasillo | jacobwarrenlee – https://sketchfab.com/3d-models/997cdb42217f4ef78b65e18e7e506e78 | CC BY 4.0 |
| Motor 3D | Todo el entorno | three.js 0.170 – https://threejs.org | MIT |
| Narración (voz "Angelica", español mexicano, modelo Eleven v4) | Narradora de los 6 escenarios | ElevenLabs – https://elevenlabs.io (cuenta del autor) | Términos de ElevenLabs |
| Efectos de sonido | Momentos clave de los escenarios | ElevenLabs Sound Effects (cuenta del autor) | Términos de ElevenLabs |

El edificio, el equipamiento médico (camas, monitores, quirófano, cabinas de bioseguridad, autoclave, robot dispensador,
cámara fría, ambulancia, AGV, racks y núcleo de IA) y los letreros son **procedurales** (código en `src/`), sin modelos de terceros.

## Para agregar modelos propios (Meshy AI u otros)

- **Personas por rol:** genera el personaje en pose T/A, auto-rig de Meshy, exporta **GLB con esqueleto Mixamo** y agrégalo
  en `ROLE_FILES` de `src/assets.js` (por ejemplo `enfermeria: ['rol_enfermeria.glb']`). Las poses (de pie, trabajando,
  sentado, alarma) se calculan por código; sentado, la cadera se acomoda sobre el asiento.
- **Equipos con partes móviles** (puertas de esclusa, autoclave, pórtico del robot): pide **cada pieza por separado**;
  si viene en una sola malla, se usa la versión procedural.
- **Simplificación:** `python3 tools/texdec.py entrada.glb /tmp/sal.glb 6000 && node optimize.mjs /tmp/sal.glb assets/models/salida.glb 1 '{"tex":1024}'`
  (PyMeshLab respetando la textura; los atributos cuantizados se pasan a Float32 antes de transformar).
