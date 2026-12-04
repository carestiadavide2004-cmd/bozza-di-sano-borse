"""Crea la grana di lino: un tassello piccolissimo e trasparente che si ripete senza giunture."""
import os
import numpy as np
from PIL import Image

QUI = os.path.dirname(os.path.abspath(__file__))
USCITA = os.path.join(os.path.dirname(QUI), "assets", "img", "grana", "lino.webp")
N = 160
r = np.random.default_rng(7)


def sfuma(a, nx, ny):
    """Media scorrevole che gira attorno ai bordi: cosi' il tassello si ripete senza righe."""
    k = np.zeros_like(a)
    for dx in range(-nx, nx + 1):
        for dy in range(-ny, ny + 1):
            k += np.roll(np.roll(a, dx, 1), dy, 0)
    return k / ((2 * nx + 1) * (2 * ny + 1))


trama = sfuma(r.normal(size=(N, N)), 9, 0)      # fili orizzontali
ordito = sfuma(r.normal(size=(N, N)), 0, 9)     # fili verticali
polvere = sfuma(r.normal(size=(N, N)), 1, 1)    # granelli di carta
g = trama / trama.std() * .5 + ordito / ordito.std() * .5 + polvere / polvere.std() * .6
g = g / np.abs(g).max()
px = np.zeros((N, N, 4), np.uint8)
scuro = g < 0
px[scuro, :3] = (70, 44, 30)
px[~scuro, :3] = (255, 252, 244)
alfa = np.abs(g) ** 1.15
px[..., 3] = np.where(scuro, alfa * 30, alfa * 70).round().astype(np.uint8) // 6 * 6
Image.fromarray(px, "RGBA").save(USCITA, "WEBP", lossless=True, quality=100, method=6, exact=False)
print(USCITA, os.path.getsize(USCITA) // 1024, "KB")
