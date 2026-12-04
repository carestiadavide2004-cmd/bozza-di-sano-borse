"""Prepara le foto del sito partendo da foto-cliente/.

Cosa fa:
  1. raddrizza la foto secondo l'orientamento, poi butta via TUTTI i metadati (EXIF, GPS, XMP);
  2. crea le WebP in piu' misure, mai piu' grandi dell'originale.

Uso, dalla cartella del sito:  python3 _strumenti/foto.py
Serve Pillow:                  pip install pillow
"""
import os
from PIL import Image, ImageOps

QUI = os.path.dirname(os.path.abspath(__file__))
SITO = os.path.dirname(QUI)
ORIGINALI = os.path.join(SITO, "foto-cliente")
USCITA = os.path.join(SITO, "assets", "img", "borse")

# foto originale -> nome del file nel sito (uguale al campo "foto" in config.js)
FOTO = {
    "IMG_2709.JPG": "bordeaux-filo-dorato",
    "IMG_2719.JPG": "ocra-frange",
    "IMG_2717.JPG": "marrone-anelli-dorati",
    "IMG_2741.JPG": "nera-paillettes",
    "IMG_2744.JPG": "shopper-marrone-cuore",
    "IMG_2718.JPG": "panna-punti-rilievo",
    "IMG_2743.JPG": "marrone-ciondolo-cuore",
    "IMG_2742.JPG": "nera-tracolla",
    "IMG_2716.JPG": "nera-manico",
    "IMG_2710.JPG": "marrone-scuro-manico",
    "IMG_2707.JPG": "nera-effetto-pelliccia",
}
MISURE = [400, 640, 1080, 1600]


def pulita(percorso):
    """Apre la foto, la raddrizza e restituisce solo i pixel, senza metadati."""
    im = ImageOps.exif_transpose(Image.open(percorso)).convert("RGB")
    nuova = Image.new("RGB", im.size)
    nuova.paste(im)
    return nuova


def larghezze(originale):
    """Le misure richieste che stanno dentro l'originale, piu' l'originale stesso."""
    return sorted({w for w in MISURE if w < originale} | {originale})


if __name__ == "__main__":
    os.makedirs(USCITA, exist_ok=True)
    for file, nome in FOTO.items():
        im = pulita(os.path.join(ORIGINALI, file))
        fatte = []
        for w in larghezze(im.width):
            h = round(im.height * w / im.width)
            piccola = im if w == im.width else im.resize((w, h), Image.LANCZOS)
            dest = os.path.join(USCITA, f"{nome}-{w}.webp")
            piccola.save(dest, "WEBP", quality=84, method=6)
            fatte.append(f"{w}x{h} {os.path.getsize(dest)//1024}KB")
        print(f"{nome:26s} originale {im.width}x{im.height}  ->  {' | '.join(fatte)}")
