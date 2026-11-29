"""
Ritocco fotografico delle auto Sasà Cars.

Prende gli originali da img/originali/ e scrive le versioni ritoccate in img/
(più le miniature in img/thumbs/). Gli originali non vengono mai toccati.

Il ritocco migliora la foto ma non cambia l'auto: niente graffi cancellati,
niente colori diversi, niente oggetti aggiunti o tolti. Solo quello che farebbe
un fotografo in post-produzione:

  1. riduzione del rumore (foto notturne col telefono)
  2. bilanciamento del bianco (attenua il giallo dei lampioni)
  3. ombre più aperte e luci protette (curva tonale)
  4. contrasto locale per far emergere carrozzeria e dettagli
  5. colore più vivo ma naturale (vibranza, non saturazione piatta)
  6. nitidezza
  7. toni da notte "cinematografica": ombre fredde, luci calde, gialli
     dei lampioni più spenti
  8. vignettatura per guidare l'occhio verso l'auto
  9. inquadratura più stretta sull'auto dove c'era troppo asfalto

Uso:  python3 strumenti/ritocco.py
"""

from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "img" / "originali"
OUT = ROOT / "img"
THUMBS = ROOT / "img" / "thumbs"


# Inquadrature: (centro x, centro y, zoom) in frazioni dell'immagine.
# Zoom 0.82 = tengo l'82% del lato. Solo dove l'auto era piccola o decentrata.
CROPS = {
    "auto-03.jpeg": (0.46, 0.47, 0.86),
    "auto-05.jpeg": (0.60, 0.46, 0.80),
    "auto-06.jpeg": (0.55, 0.46, 0.84),
    "auto-10.jpeg": (0.46, 0.55, 0.82),
    "auto-13.jpeg": (0.50, 0.50, 0.90),
    "auto-15.jpeg": (0.55, 0.50, 0.86),
    "auto-16.jpeg": (0.55, 0.54, 0.90),
}


# Gli interni hanno luci di cortesia calde: lì le ombre fredde stonano.
INTERIORS = {"auto-01.jpeg", "auto-02.jpeg", "auto-04.jpeg", "auto-07.jpeg",
             "auto-09.jpeg", "auto-12.jpeg", "auto-14.jpeg"}


def crop(img, name):
    if name not in CROPS:
        return img
    cx, cy, z = CROPS[name]
    h, w = img.shape[:2]
    cw, ch = int(w * z), int(h * z)
    x0 = int(np.clip(cx * w - cw / 2, 0, w - cw))
    y0 = int(np.clip(cy * h - ch / 2, 0, h - ch))
    cut = img[y0:y0 + ch, x0:x0 + cw]
    # Torno alla misura originale con un ricampionamento di qualità.
    return cv2.resize(cut, (w, h), interpolation=cv2.INTER_LANCZOS4)


def denoise(img):
    # Il rumore notturno sta soprattutto nel colore: lo togliamo più lì
    # che nella luminanza, così i dettagli restano.
    return cv2.fastNlMeansDenoisingColored(img, None, h=6, hColor=10,
                                           templateWindowSize=7, searchWindowSize=21)


def white_balance(img, strength=0.55):
    # "Mondo grigio" applicato a metà: corregge la dominante senza
    # rendere la notte fredda e finta.
    f = img.astype(np.float32)
    means = f.reshape(-1, 3).mean(axis=0)
    gray = means.mean()
    gains = gray / np.maximum(means, 1)
    gains = 1 + (gains - 1) * strength
    return np.clip(f * gains, 0, 255).astype(np.uint8)


def tone(img):
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB)
    l, a, b = cv2.split(lab)

    # Curva: apre le ombre, lascia i medi, comprime appena le luci.
    x = np.arange(256, dtype=np.float32) / 255
    mean = l.mean() / 255
    lift = 0.55 if mean < 0.35 else 0.32          # foto più buie, più apertura
    curve = x + lift * x * (1 - x) ** 2.2 - 0.06 * x ** 4
    curve = np.clip(curve, 0, 1)
    l = cv2.LUT(l, (curve * 255).astype(np.uint8))

    # Contrasto locale, poi mescolato all'immagine per non esagerare.
    clahe = cv2.createCLAHE(clipLimit=2.4, tileGridSize=(8, 8))
    l = cv2.addWeighted(clahe.apply(l), 0.7, l, 0.3, 0)

    # Neri un po' più profondi: la foto smette di essere "lattiginosa".
    l = cv2.LUT(l, np.clip((np.arange(256) - 10) * 1.05, 0, 255).astype(np.uint8))
    return cv2.cvtColor(cv2.merge([l, a, b]), cv2.COLOR_LAB2BGR)


def grade(img, cool=1.0):
    # Gialli/arancioni dei lampioni più spenti (le auto sono grigie: non cambiano).
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV).astype(np.float32)
    hue = hsv[..., 0]
    yellow = np.exp(-((hue - 22) / 9) ** 2)          # OpenCV: giallo ~ 15-30
    hsv[..., 1] *= 1 - 0.35 * yellow
    img = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR)

    # Split toning: ombre verso il blu petrolio, luci leggermente calde.
    f = img.astype(np.float32) / 255
    lum = f.mean(axis=2, keepdims=True)
    shadows = (1 - lum) ** 2
    highlights = lum ** 2
    f += shadows * np.array([0.045, 0.018, -0.02]) * cool     # BGR
    f += highlights * np.array([-0.02, 0.0, 0.025])
    return np.clip(f * 255, 0, 255).astype(np.uint8)


def vibrance(img, amount=0.35):
    # Spinge di più i colori spenti e quasi niente quelli già saturi.
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV).astype(np.float32)
    s = hsv[..., 1] / 255
    s = s + amount * s * (1 - s)
    hsv[..., 1] = np.clip(s * 255, 0, 255)
    return cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR)


def sharpen(img, amount=0.6, radius=1.4):
    blur = cv2.GaussianBlur(img, (0, 0), radius)
    return cv2.addWeighted(img, 1 + amount, blur, -amount, 0)


def vignette(img, strength=0.36):
    h, w = img.shape[:2]
    y, x = np.ogrid[:h, :w]
    d = np.sqrt(((x - w / 2) / (w / 2)) ** 2 + ((y - h / 2) / (h / 2)) ** 2) / np.sqrt(2)
    mask = 1 - strength * np.clip(d, 0, 1) ** 2.4
    return np.clip(img.astype(np.float32) * mask[..., None], 0, 255).astype(np.uint8)


def retouch(img, name):
    img = crop(img, name)
    img = denoise(img)
    img = white_balance(img)
    img = tone(img)
    img = grade(img, cool=0.3 if name in INTERIORS else 1.0)
    img = vibrance(img)
    img = sharpen(img)
    img = vignette(img)
    return img


def main():
    THUMBS.mkdir(exist_ok=True)
    for src in sorted(SRC.glob("auto-*.jpeg")):
        img = cv2.imread(str(src))
        out = retouch(img, src.name)
        cv2.imwrite(str(OUT / src.name), out,
                    [cv2.IMWRITE_JPEG_QUALITY, 86, cv2.IMWRITE_JPEG_PROGRESSIVE, 1,
                     cv2.IMWRITE_JPEG_OPTIMIZE, 1])

        h, w = out.shape[:2]
        scale = 560 / max(h, w)
        thumb = cv2.resize(out, (round(w * scale), round(h * scale)), interpolation=cv2.INTER_AREA)
        cv2.imwrite(str(THUMBS / src.name.replace(".jpeg", ".jpg")), thumb,
                    [cv2.IMWRITE_JPEG_QUALITY, 80, cv2.IMWRITE_JPEG_PROGRESSIVE, 1])
        print("ritoccata", src.name)


if __name__ == "__main__":
    main()
