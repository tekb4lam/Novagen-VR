#!/usr/bin/env python3
"""Genera texturas procedurales de hospital (repetibles sin costuras) en assets/textures/.

- vinilo_*: piso vinílico homogéneo con chispas (tipo "granito" clínico), mosaico de 2 m (col, nor, arm).
- techo_col: plafón reticular de 60 x 60 cm con perfil en T y fisuras acústicas, mosaico de 1.2 m.
- pintura_col: pintura de muro con textura de cáscara de naranja muy suave, mosaico de 1 m.
Uso: python3 tools/texturas_hospital.py   (requiere numpy y Pillow)
"""
import os
import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'textures')
rng = np.random.default_rng(7)


def noise(n, scale):
    """Ruido periódico (filtrado en frecuencia): sin costuras al repetir."""
    f = np.fft.fftfreq(n)
    k = np.sqrt(f[:, None] ** 2 + f[None, :] ** 2)
    spec = np.exp(-(k * scale) ** 2) * (rng.normal(size=(n, n)) + 1j * rng.normal(size=(n, n)))
    spec[0, 0] = 0
    r = np.real(np.fft.ifft2(spec))
    return r / (np.abs(r).max() + 1e-9)


def dots(img, n, count, rmin, rmax, val):
    ys, xs = rng.integers(0, n, count), rng.integers(0, n, count)
    rs = rng.uniform(rmin, rmax, count)
    for y, x, r in zip(ys, xs, rs):
        ri = int(np.ceil(r))
        for dy in range(-ri, ri + 1):
            for dx in range(-ri, ri + 1):
                if dx * dx + dy * dy <= r * r:
                    img[(y + dy) % n, (x + dx) % n] = val if np.isscalar(val) else val[rng.integers(len(val))]


def normal_from(h, strength):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    nz = np.ones_like(h)
    l = np.sqrt(gx ** 2 + gy ** 2 + nz ** 2)
    return np.stack([(-gx / l + 1) / 2, (gy / l + 1) / 2, (nz / l + 1) / 2], -1)


def save(arr, name, q=90):
    Image.fromarray(np.clip(arr * 255, 0, 255).astype(np.uint8)).save(os.path.join(OUT, name), 'WEBP', quality=q)
    print('ok', name)


def vinilo(n=1024):
    base = 0.885 + 0.018 * noise(n, 18) + 0.008 * noise(n, 120)
    chips = np.zeros((n, n))
    dots(chips, n, 9000, 0.6, 1.6, [-0.20, -0.16, -0.12])   # chispas grises
    dots(chips, n, 5000, 0.6, 1.4, 0.07)                      # chispas claras
    v = np.clip(base + chips, 0, 1)
    col = np.stack([v * 1.0, v * 1.0, v * 0.985], -1)
    save(col, 'vinilo_col.webp')
    h = 0.5 * noise(n, 300) + 0.15 * (chips != 0)
    save(normal_from(h, 0.6), 'vinilo_nor.webp')
    rough = 0.42 + 0.06 * noise(n, 40)
    save(np.stack([np.ones((n, n)), rough, np.zeros((n, n))], -1), 'vinilo_arm.webp')


def techo(n=512):
    v = 0.95 + 0.012 * noise(n, 60)
    fis = np.zeros((n, n))
    dots(fis, n, 2600, 0.5, 1.1, -0.10)
    for _ in range(700):  # fisuras acústicas cortas
        y, x = rng.integers(0, n, 2); a = rng.uniform(0, np.pi); L = rng.integers(3, 9)
        for t in range(L):
            fis[int(y + np.sin(a) * t) % n, int(x + np.cos(a) * t) % n] = -0.08
    v = v + fis
    t = n // 2  # 0.6 m
    for c in (0, t):
        for k in range(-3, 4):
            v[(c + k) % n, :] = 0.9; v[:, (c + k) % n] = 0.9
        v[(c + 4) % n, :] -= 0.07; v[:, (c + 4) % n] -= 0.1   # sombra del perfil
    save(np.stack([v, v, v * 0.99], -1), 'techo_col.webp')


def pintura(n=512):
    v = 0.965 + 0.012 * noise(n, 6) + 0.006 * noise(n, 80)
    save(np.stack([v, v * 0.995, v * 0.985], -1), 'pintura_col.webp')


if __name__ == '__main__':
    vinilo(); techo(); pintura()
