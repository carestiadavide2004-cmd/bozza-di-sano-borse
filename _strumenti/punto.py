"""Primo piano del punto a uncinetto, ritagliato dalla foto della clutch bordeaux.

1. raddrizza la prospettiva; 2. allinea le righe di punti; 3. salva la WebP.
Stampa anche l'altezza di ogni riga: e' il campo "righe" in js/main.js.
"""
import os
import cv2
import numpy as np
from PIL import Image
from foto import ORIGINALI, SITO, pulita

USCITA = os.path.join(SITO, "assets", "img", "punto")
W, H = 460, 372
# angoli della zona nella foto: alto-sx, alto-dx, basso-dx, basso-sx
ZONA = np.float32([[280, 548], [608, 557], [660, 914], [182, 848]])
# a che altezza passa la linea scura tra due righe, per ogni colonna (misurate sulla foto raddrizzata)
COLONNE = [0, 24, 80, 136, 192, 248, 304, 360, 416, 440]
LINEE = [
    [36, 38, 43, 51, 59, 70, 70, 69, 62, 60],
    [76, 79, 91, 94, 100, 112, 115, 110, 117, 118],
    [124, 127, 128, 135, 146, 144, 157, 158, 154, 154],
    [172, 174, 176, 180, 183, 188, 203, 198, 203, 204],
    [213, 213, 213, 216, 217, 230, 236, 243, 238, 238],
    [243, 244, 246, 249, 253, 260, 270, 276, 274, 273],
    [277, 278, 281, 283, 287, 297, 304, 311, 308, 307],
    [302, 303, 312, 314, 319, 327, 331, 337, 338, 338],
    [328, 329, 338, 346, 351, 354, 360, 365, 366, 366],
]


def crea():
    im = np.array(pulita(os.path.join(ORIGINALI, "IMG_2709.JPG")))
    base = np.float32([[283, 552], [600, 560], [652, 908], [186, 846]])
    # stessa prospettiva usata per misurare le linee (440 x 360)
    M = cv2.getPerspectiveTransform(base, np.float32([[0, 0], [440, 0], [440, 360], [0, 360]]))
    alto = 30                                   # un po' di spazio sopra e sotto
    T = np.float32([[1, 0, 0], [0, 1, alto], [0, 0, 1]])
    dritta = cv2.warpPerspective(im, T @ M, (440, 360 + alto + 40), flags=cv2.INTER_LANCZOS4)
    linee = np.array(LINEE, float) + alto
    meta = linee.mean(1)                        # dove deve finire ogni linea
    y0, y1 = int(round(meta[0])) - 34, int(round(meta[-1])) + 24
    alt = y1 - y0
    xs = np.arange(440, dtype=np.float32)
    yy = np.arange(y0, y1, dtype=np.float32)
    mappa_y = np.zeros((alt, 440), np.float32)
    for x in range(440):
        s = np.array([np.interp(x, COLONNE, r) for r in linee])
        # fuori dalle linee misurate: stesso spostamento della linea piu' vicina
        sx = np.concatenate([[s[0] - 60], s, [s[-1] + 60]])
        mx = np.concatenate([[meta[0] - 60], meta, [meta[-1] + 60]])
        mappa_y[:, x] = np.interp(yy, mx, sx)
    mappa_y = cv2.GaussianBlur(mappa_y, (0, 0), sigmaX=10, sigmaY=.01)
    mappa_x = np.repeat(xs[None, :], alt, 0)
    out = cv2.remap(dritta, mappa_x, mappa_y, cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REFLECT)
    righe = [(v - y0) / alt for v in meta]
    return out, righe


if __name__ == "__main__":
    os.makedirs(USCITA, exist_ok=True)
    img, righe = crea()
    f = os.path.join(USCITA, f"punto-bordeaux-{img.shape[1]}.webp")
    Image.fromarray(img).save(f, "WEBP", quality=90, method=6)
    print(f, img.shape, os.path.getsize(f)//1024, "KB")
    print("righe dall'alto (in percentuale):", [round(r*100, 1) for r in righe])
