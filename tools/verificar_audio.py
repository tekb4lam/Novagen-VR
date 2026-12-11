#!/usr/bin/env python3
"""Verifica la narración con transcripción automática local (faster-whisper):
que cada clip diga todo el texto del guion y que no lea en voz alta las etiquetas [emoción].
Uso: python3 tools/verificar_audio.py [--umbral 0.8]   -> imprime los clips que hay que rehacer."""
import json, os, re, subprocess, sys, unicodedata
import numpy as np
from faster_whisper import WhisperModel

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cfg = json.load(open(os.path.join(ROOT, 'tools', 'narracion.json'), encoding='utf-8'))
UMBRAL = float(sys.argv[sys.argv.index('--umbral') + 1]) if '--umbral' in sys.argv else 0.8
TAGS = set(re.findall(r'\[([a-z ]+)\]', json.dumps(cfg)))

def norm(t):
    t = unicodedata.normalize('NFD', t.lower()); t = ''.join(c for c in t if unicodedata.category(c) != 'Mn')
    return re.findall(r'[a-z0-9]+', t)
def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 's16le', '-ac', '1', '-ar', '16000', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768
def clips():
    for sid, sc in cfg['scenarios'].items():
        yield f'{sid}_intro', sc['intro']; yield f'{sid}_cierre', sc['outro']; yield f'{sid}_bloqueo', sc['gate']['text']
        for i, st in enumerate(sc['steps']): yield f'{sid}_{i}', st['text']

m = WhisperModel('small', device='cpu', compute_type='int8')
bad = []
for cid, text in clips():
    f = os.path.join(ROOT, 'assets', 'audio', 'voz', cid + '.mp3')
    if not os.path.exists(f): bad.append((cid, 'falta')); continue
    segs, _ = m.transcribe(load(f), language='es', beam_size=1)
    heard = norm(' '.join(s.text for s in segs))
    want = norm(re.sub(r'\[[^\]]*\]', ' ', text))
    hs = set(heard); cov = sum(1 for w in want if w in hs) / max(1, len(want))
    tags = [t for t in TAGS if all(w in hs for w in norm(t)) and not any(w in want for w in norm(t))]
    ok = cov >= UMBRAL and not tags
    print(f"{'OK ' if ok else 'MAL'} {cid:22s} cobertura {cov:.0%}" + (f" etiquetas leídas: {tags}" if tags else ''), flush=True)
    if not ok: bad.append((cid, f'{cov:.0%}'))
print('REHACER:', ','.join(c for c, _ in bad) if bad else 'ninguno')
