# Ricava il contorno di una borsa scontornata e lo scrive in assets/js/sagoma.js
# (serve alla sezione "Dal gomitolo alla borsa"). Tutto in locale.
# uso:  python _strumenti/sagoma.py assets/img/scena/bordeaux-filo-dorato-644.webp
# servono: Pillow, numpy, opencv-python
import sys
import numpy as np, cv2
from PIL import Image

file = sys.argv[1]
uscita = sys.argv[2] if len(sys.argv) > 2 else 'assets/js/sagoma.js'
PUNTI = 132                 # punti del contorno: abbastanza per vedere le gobbe dei punti, pochi per restare leggeri
LISCIO = 3.0                # quanto ammorbidire (in pixel del ritaglio)
PARTENZA = (0.19, 0.866)    # da dove comincia il filo: sulla base, a sinistra (frazione della foto)

im = Image.open(file).convert('RGBA')
L, A = im.size
alpha = (np.array(im)[:, :, 3] > 128).astype('uint8') * 255
cont, _ = cv2.findContours(alpha, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
c = max(cont, key=cv2.contourArea)[:, 0, :].astype(float)

# un punto ogni pixel, poi una media pesata lungo il contorno (che e' chiuso)
def ricampiona(p, n):
    q = np.vstack([p, p[:1]])
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
    t = np.linspace(0, s[-1], n, endpoint=False)
    return np.c_[np.interp(t, s, q[:, 0]), np.interp(t, s, q[:, 1])], s[-1]
_, lungo = ricampiona(c, 10)
p, _ = ricampiona(c, int(lungo))
r = int(LISCIO * 4); k = np.exp(-.5 * (np.arange(-r, r + 1) / LISCIO) ** 2); k /= k.sum()
p = np.c_[[np.convolve(np.r_[p[-r:, j], p[:, j], p[:r, j]], k, 'valid') for j in (0, 1)]].T

# verso: antiorario sullo schermo (prima la base, poi il lato destro, il manico, il lato sinistro)
area = .5 * np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1])
if area > 0: p = p[::-1]
i0 = np.argmin(np.hypot(p[:, 0] / L - PARTENZA[0], p[:, 1] / A - PARTENZA[1]))
p = np.roll(p, -i0, axis=0)
p, lungo = ricampiona(p, PUNTI)

testo = ' '.join(f'{x / L * 1000:.0f} {y / A * 1000:.0f}' for x, y in p)
with open(uscita, 'w', encoding='utf8') as f:
    f.write('/* Contorno vero della clutch bordeaux, ricavato dal suo ritaglio con _strumenti/sagoma.py.\n'
            '   Coppie x y in millesimi della foto, dal basso a sinistra, in senso antiorario. */\n'
            f'window.SAGOMA = {{ larga: {L}, alta: {A}, punti: "{testo}" }};\n')
print('contorno:', len(p), 'punti, lungo', round(lungo), 'px; partenza', p[0] / [L, A])
