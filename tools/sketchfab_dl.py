#!/usr/bin/env python3
"""Descarga modelos CC-BY / CC0 de Sketchfab (versión glTF) y los deja optimizados en assets/models/props/.

Uso:  SKETCHFAB_TOKEN=... python3 tools/sketchfab_dl.py [clave ...]
- El token se lee SOLO de la variable de entorno SKETCHFAB_TOKEN (nunca se guarda en el repositorio).
- Las claves y UIDs están en CATALOGO abajo (ver también CATALOGO_MODELOS.md y CREDITOS.md).
- Cada modelo se simplifica al número de triángulos indicado y sus texturas pasan a WebP.
"""
import json, os, shutil, subprocess, sys, tempfile, urllib.request, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'models', 'props')
# clave: (uid, triángulos objetivo, tamaño de textura, descripción, autor)
CATALOGO = {
    'ambulancia_sk': ('2856dd3c61f940909dced9a5c0379484', 14000, 1024, "Shvan '92 Ambulance - Low Poly", 'DanielZhabotinsky'),
    'camilla_sk': ('7924b502c54649c2b536d2f7bf2a5ae6', 6000, 512, 'PARAMEDICS Ramsden Stretcher Trolley', 'zramsden'),
    'mesa_qx_sk': ('e3a4512227d34b098e2ef0d11c8a80fd', 18000, 1024, 'Operating Table', 'shashkinv1ad'),
    'cortina_monitor_sk': ('295ed50eeaa249e8bbeed7b305d3da71', 8000, 512, 'Bed Curtain and Vital Signs Monitor', 'EDIIIC'),
    'suero_sk': ('a93a8e70ecd2459c99e7812c6e09b88c', 3800, 512, 'IV Stand and Bag', 'Somar52'),
    'silla_espera_sk': ('3bd109dcaaab463b92e747ad6f95f46f', 6000, 512, 'Waiting Chair', 'ranahacs'),
    'carro_medico_sk': ('2a0a574f9e374702af8c415fce296f45', 8000, 512, 'Medical Cart', 'NicolasVB'),
    'autoclave_sk': ('d3e1d1e363de41249d041fb3540d256f', 2300, 1024, 'Esterilizador RVEQ21 equipos biomedicos', 'EBP'),
    'negatoscopio_sk': ('1caaa90f0e6b48d08109e517ddd8aab0', 6000, 1024, 'Medical X-ray Image Viewer', 're1monsen'),
    'incubadora_sk': ('19d77c14b2704058adcb064c30cc799e', 2000, 512, 'Incubator', 'kodapojken'),
    'desfibrilador_sk': ('997cdb42217f4ef78b65e18e7e506e78', 3600, 512, 'UK Automated External Defibrillator', 'jacobwarrenlee'),
    'anestesia_sk': ('51090bba7aa249bb88f77099f4e90ca2', 728, 512, 'anesthesia machine', 'limj4913'),
    'doctor_sk': ('9c89a438a5e940e59a0f9a07c22d6ade', 12000, 1024, 'Doctor - Sketchfab Weekly', 'BrushDip'),
    'enfermera_qx_sk': ('0abc982946cf445fa6c0b68a20e1514f', 16000, 1024, 'Nurse Surgical Rigged', 'bachelorgkv'),
}

def api(url, token):
    req = urllib.request.Request(url, headers={'Authorization': f'Token {token}', 'User-Agent': 'NovaGenVR/1.0'})
    return json.load(urllib.request.urlopen(req, timeout=60))

def main():
    token = os.environ.get('SKETCHFAB_TOKEN')
    if not token: raise SystemExit('Define SKETCHFAB_TOKEN con tu token de API de Sketchfab.')
    keys = sys.argv[1:] or list(CATALOGO)
    os.makedirs(OUT, exist_ok=True)
    creditos = []
    for k in keys:
        uid, tris, tex, name, author = CATALOGO[k]
        info = api(f'https://api.sketchfab.com/v3/models/{uid}', token)
        lic = info['license']['label']
        d = api(f'https://api.sketchfab.com/v3/models/{uid}/download', token)
        url = (d.get('gltf') or {}).get('url')
        if not url: print('sin glTF', k); continue
        tmp = tempfile.mkdtemp()
        z = os.path.join(tmp, 'm.zip')
        urllib.request.urlretrieve(url, z)
        zipfile.ZipFile(z).extractall(tmp)
        src = next(os.path.join(r, f) for r, _, fs in os.walk(tmp) for f in fs if f.endswith('.gltf'))
        # razón de simplificación a partir del número de triángulos de origen
        ratio = min(1.0, tris / max(1, info.get('faceCount') or tris))
        out = os.path.join(OUT, k + '.glb')
        subprocess.run(['node', os.path.join(ROOT, 'optimize.mjs'), src, out, f'{ratio:.3f}', json.dumps({'tex': tex, 'keepLeaves': False})], check=True)
        creditos.append(f"| {name} (`props/{k}.glb`) | {author} – https://sketchfab.com/3d-models/{uid} | {lic} |")
        shutil.rmtree(tmp, ignore_errors=True)
        print('ok', k, lic)
    print('\n'.join(creditos))

if __name__ == '__main__':
    main()
