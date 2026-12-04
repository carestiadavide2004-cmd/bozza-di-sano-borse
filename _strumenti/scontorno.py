"""Scontorna le 5 borse della scena, tutto sul computer (nessun servizio online).

Serve: pip install "rembg==2.0.59" onnxruntime pillow numpy opencv-python-headless
Uso:   python3 _strumenti/scontorno.py [cartella-con-le-maschere-gia-fatte]

Passaggi: modello birefnet-general -> tolgo i pezzi estranei -> stringo il bordo ->
ricalcolo il colore dei bordi (cosi' non resta l'alone del muro) -> ritaglio -> WebP.
"""
import os
import sys
import cv2
import numpy as np
from PIL import Image
from pymatting import estimate_foreground_ml
from foto import ORIGINALI, SITO, pulita

USCITA = os.path.join(SITO, "assets", "img", "scena")
MISURE = [360, 560]   # piu' la misura piena del ritaglio

BORSE = {
    "IMG_2709": "bordeaux-filo-dorato",
    "IMG_2719": "ocra-frange",
    "IMG_2717": "marrone-anelli-dorati",
    "IMG_2741": "nera-paillettes",
    "IMG_2744": "shopper-marrone-cuore",
}


def maschera(nome, im, cartella):
    pronta = os.path.join(cartella, f"{nome}__birefnet-general.png") if cartella else ""
    if pronta and os.path.exists(pronta):
        return np.array(Image.open(pronta).convert("L")).astype(np.float64) / 255
    from rembg import new_session, remove
    s = new_session("birefnet-general", providers=["CPUExecutionProvider"])
    return np.array(remove(im, session=s, only_mask=True)).astype(np.float64) / 255


def togli_fiori_2741(rgb, a):
    """Nella foto con le paillettes una foglia chiara tocca la borsa nera: tengo solo il nero."""
    luma = rgb @ np.array([.299, .587, .114])
    zona = np.zeros_like(a, bool)
    zona[:, 764:] = True
    zona[430:, :880] = False            # sotto la foglia c'e' la borsa: non si tocca
    nero = np.clip((92 - luma) / 40, 0, 1)
    a = np.where(zona, a * nero, a)
    a[:, 880:] = 0                      # vaso e fiori
    return a


def solo_pezzo_grande(a):
    n, lab, stat, _ = cv2.connectedComponentsWithStats((a > .35).astype(np.uint8), connectivity=8)
    grande = 1 + int(np.argmax(stat[1:, cv2.CC_STAT_AREA]))
    vicino = cv2.dilate((lab == grande).astype(np.uint8), np.ones((5, 5)))
    return a * vicino


if __name__ == "__main__":
    os.makedirs(USCITA, exist_ok=True)
    cartella = sys.argv[1] if len(sys.argv) > 1 else ""
    for nome, dest in BORSE.items():
        im = pulita(os.path.join(ORIGINALI, nome + ".JPG"))
        rgb = np.array(im).astype(np.float64)
        a = maschera(nome, im, cartella)
        if nome == "IMG_2741":
            a = togli_fiori_2741(rgb, a)
        a = solo_pezzo_grande(a)
        a = np.clip((a - .22) / .66, 0, 1)      # bordo un filo piu' stretto e netto
        col = estimate_foreground_ml(rgb / 255, a)
        out = np.dstack([np.clip(col, 0, 1), a])
        out = (out * 255 + .5).astype(np.uint8)
        ys, xs = np.where(a > .04)
        p = 6
        x0, x1 = max(0, xs.min() - p), min(im.width, xs.max() + 1 + p)
        y0, y1 = max(0, ys.min() - p), min(im.height, ys.max() + 1 + p)
        r = Image.fromarray(out[y0:y1, x0:x1], "RGBA")
        fatte = []
        for w in sorted({m for m in MISURE if m < r.width} | {r.width}):
            h = round(r.height * w / r.width)
            q = r if w == r.width else r.resize((w, h), Image.LANCZOS)
            f = os.path.join(USCITA, f"{dest}-{w}.webp")
            q.save(f, "WEBP", quality=86, alpha_quality=90, method=6)
            fatte.append(f"{w}x{h} {os.path.getsize(f)//1024}KB")
        # sagoma scura: serve solo per il lato della borsa mentre gira
        h = round(r.height * 260 / r.width)
        sag = np.array(r.resize((260, h), Image.LANCZOS)).astype(np.float64)
        media = (sag[..., :3] * sag[..., 3:]).sum((0, 1)) / sag[..., 3].sum()
        sag[..., :3] = sag[..., :3] * .30 + media * .16
        f = os.path.join(USCITA, f"{dest}-sagoma.webp")
        Image.fromarray(sag.astype(np.uint8), "RGBA").save(f, "WEBP", quality=60, alpha_quality=70, method=6)
        print(f"{dest:24s} ritaglio x {x0}-{x1}  y {y0}-{y1}  ->  {' | '.join(fatte)} | sagoma {os.path.getsize(f)//1024}KB")
