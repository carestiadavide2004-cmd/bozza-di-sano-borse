"""Crea la grana di lino: due tasselli piccolissimi e trasparenti che si ripetono senza giunture.

lino.webp       per i fondi chiari
lino-scuro.webp per i fondi bordeaux
"""
import os
import numpy as np
from PIL import Image

QUI = os.path.dirname(os.path.abspath(__file__))
USCITA = os.path.join(os.path.dirname(QUI), "assets", "img", "grana")
N = 180


def sfuma(a, nx, ny):
    """Media scorrevole che gira attorno ai bordi: cosi' il tassello si ripete senza righe."""
    k = np.zeros_like(a)
    for dx in range(-nx, nx + 1):
        for dy in range(-ny, ny + 1):
            k += np.roll(np.roll(a, dx, 1), dy, 0)
    return k / ((2 * nx + 1) * (2 * ny + 1))


def tassello(nome, scuro_max, chiaro_max):
    r = np.random.default_rng(11)
    trama = sfuma(r.normal(size=(N, N)), 4, 0)       # fili orizzontali, corti
    ordito = sfuma(r.normal(size=(N, N)), 0, 4)      # fili verticali, corti
    polvere = r.normal(size=(N, N))                  # granelli di carta
    g = trama / trama.std() * .42 + ordito / ordito.std() * .42 + polvere * .62
    g = np.clip(g / (g.std() * 2.6), -1, 1)
    px = np.zeros((N, N, 4), np.uint8)
    s = g < 0
    px[s, :3] = (70, 44, 30)
    px[~s, :3] = (255, 252, 244)
    a = np.where(s, np.abs(g) * scuro_max, np.abs(g) * chiaro_max)
    px[..., 3] = (a / 4).round().astype(np.uint8) * 4
    f = os.path.join(USCITA, nome)
    Image.fromarray(px, "RGBA").save(f, "WEBP", lossless=True, quality=100, method=6)
    print(nome, os.path.getsize(f) // 1024, "KB")


if __name__ == "__main__":
    tassello("lino.webp", 18, 52)
    tassello("lino-scuro.webp", 46, 12)
