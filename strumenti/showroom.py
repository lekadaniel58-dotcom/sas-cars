"""
Sasà Cars — auto in showroom.

Prende le foto originali (img/originali/) e, per gli esterni, sostituisce
SOLO l'ambiente: la strada diventa uno showroom con il logo Sasà Cars alle
spalle, pavimento lucido, faretti, ombra e riflesso sotto l'auto.

Regole che questo script rispetta:
  - l'auto resta nella stessa posizione e alla stessa scala della foto vera:
    i suoi pixel non vengono spostati, deformati o ritoccati localmente;
  - sull'auto si applica solo una correzione di luce UNIFORME (esposizione e
    bilanciamento del bianco su tutta l'auto), per accordarla alla stanza;
  - graffi, segni, colore, cerchi e targhe restano quelli reali.

Le maschere (che cosa è "auto" in ogni foto) sono in img/maschere/ e sono
state create con rembg (modello BiRefNet).

Uso:  pip install opencv-python-headless numpy
      python3 strumenti/showroom.py
"""

from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "img" / "originali"
MASKS = ROOT / "img" / "maschere"
OUT = ROOT / "img"
THUMBS = ROOT / "img" / "thumbs"
LOGO = ROOT / "img" / "logo-sasa-cars.jpeg"

JPEG = [cv2.IMWRITE_JPEG_QUALITY, 88, cv2.IMWRITE_JPEG_PROGRESSIVE, 1, cv2.IMWRITE_JPEG_OPTIMIZE, 1]


# --------------------------------------------------------------------------
# La stanza
# --------------------------------------------------------------------------

def radial(h, w, cx, cy, rx, ry):
    """Macchia di luce ellittica morbida, 1 al centro e 0 ai bordi."""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
    return np.exp(-d * 2.2)


def build_room(h, w, horizon, car_box):
    """Parete scura con logo e faretti, pavimento lucido. Ritorna BGR float 0..1."""
    x0, y0, x1, y1 = car_box
    car_cx = (x0 + x1) / 2
    room = np.zeros((h, w, 3), np.float32)
    rows = np.arange(h, dtype=np.float32)[:, None]

    # Parete: antracite, più chiara verso l'orizzonte.
    t = np.clip(rows / max(horizon, 1), 0, 1)
    wall = (0.09 + 0.10 * t ** 1.4)[..., None] * np.array([1.0, 1.0, 1.08])
    room[:horizon] = np.broadcast_to(wall[:horizon], (horizon, w, 3))

    # Faretti dal soffitto: coni di luce che scendono sulla parete.
    for fx in (0.18, 0.5, 0.82):
        cone = radial(h, w, fx * w, horizon * 0.35, w * 0.16, horizon * 0.75)
        room[:horizon] += cone[:horizon, :, None] * np.array([0.16, 0.17, 0.18])

    # Pavimento: cemento lucido scuro, con il bagliore della parete riflesso.
    floor_h = h - horizon
    if floor_h > 0:
        tf = np.linspace(0, 1, floor_h, dtype=np.float32)[:, None]
        floor = (0.20 - 0.11 * tf ** 0.8)[..., None] * np.array([1.0, 1.0, 1.05])
        room[horizon:] = np.broadcast_to(floor, (floor_h, w, 3))
        # pozza di luce sotto l'auto (la illumina "da sopra")
        pool = radial(h, w, car_cx, y1, (x1 - x0) * 0.85, (y1 - y0) * 0.55 + 40)
        room[horizon:] += pool[horizon:, :, None] * np.array([0.10, 0.10, 0.105])
        # riflessi verticali delle luci sul pavimento lucido
        for fx in (0.18, 0.5, 0.82):
            streak = np.exp(-((np.arange(w) - fx * w) / (w * 0.035)) ** 2)[None, :]
            fade = np.exp(-tf * 3.0)
            room[horizon:] += (streak * fade)[..., None] * np.array([0.09, 0.09, 0.095])

    # Linea LED rossa alla base della parete: il colore del marchio.
    band = np.exp(-((rows - horizon) / 3.0) ** 2)
    glow = np.exp(-((rows - horizon) / 26.0) ** 2) * 0.35
    room += (band + glow)[..., None] * np.array([0.03, 0.04, 0.55])[None, None, :] * 0.6

    # Logo sulla parete, centrato sopra l'auto.
    logo = cv2.imread(str(LOGO)).astype(np.float32) / 255
    lw = int(w * 0.86)
    lh = int(logo.shape[0] * lw / logo.shape[1])
    logo = cv2.resize(logo, (lw, lh), interpolation=cv2.INTER_AREA)
    top = max(int(horizon * 0.42 - lh / 2), int(h * 0.04))
    top = min(top, max(horizon - lh - 10, 0))
    left = int(np.clip(car_cx - lw / 2, w * 0.02, w - lw - w * 0.02))
    region = room[top:top + lh, left:left + lw]
    # Il logo ha fondo nero: "schiarisci" lo fonde con la parete senza riquadro.
    region[:] = 1 - (1 - region) * (1 - logo * 0.92)
    # alone luminoso dietro il logo
    halo = cv2.GaussianBlur(logo.max(axis=2), (0, 0), 30)[..., None] * 0.22
    room[top:top + lh, left:left + lw] += halo * np.array([0.8, 0.85, 1.0])

    # Vignettatura della stanza.
    vig = radial(h, w, w / 2, h * 0.55, w * 0.95, h * 0.85)
    room *= (0.62 + 0.38 * vig)[..., None]
    return np.clip(room, 0, 1)


# --------------------------------------------------------------------------
# L'auto
# --------------------------------------------------------------------------

def light_car(car, alpha):
    """Correzione UNIFORME: stessa curva su ogni pixel dell'auto, niente ritocchi locali."""
    weights = alpha[..., 0] > 0.9
    pix = car[weights]
    # bilanciamento del bianco: porta la media dell'auto verso il neutro (a metà)
    mean = pix.mean(axis=0)
    gains = 1 + (mean.mean() / np.maximum(mean, 1e-3) - 1) * 0.5
    car = car * gains
    # esposizione: luminosità mediana dell'auto verso un valore da showroom
    lum = (car[weights] @ np.array([0.114, 0.587, 0.299])).astype(np.float32)
    med = float(np.median(lum))
    gain = np.clip(0.36 / max(med, 1e-3), 0.85, 1.9)
    car = car * gain
    # contrasto morbido identico ovunque (curva a S leggera)
    car = np.clip(car, 0, 1)
    car = car + 0.18 * car * (1 - car) * (car - 0.5) * 2
    return np.clip(car, 0, 1)


def composite(img, mask):
    h, w = img.shape[:2]
    m = mask.astype(np.float32) / 255
    # Bordo pulito: tolgo un pixel di "strada" attaccato al contorno e sfumo.
    m = cv2.erode(m, np.ones((3, 3), np.uint8))
    m = cv2.GaussianBlur(m, (0, 0), 0.9)
    alpha = m[..., None]

    ys, xs = np.where(m > 0.5)
    box = (xs.min(), ys.min(), xs.max(), ys.max())
    x0, y0, x1, y1 = box
    car_h = y1 - y0
    # Orizzonte all'altezza del tetto: è dove sta la camera, a circa 1,4 m.
    horizon = int(np.clip(y0 + car_h * 0.18, h * 0.18, h * 0.62))

    room = build_room(h, w, horizon, box)
    car = light_car(img.astype(np.float32) / 255, alpha)

    # Per ogni colonna, il punto più basso dell'auto: lì la gomma tocca terra.
    # L'auto è quasi sempre di traverso, quindi ombra e riflesso si calcolano
    # colonna per colonna e non attorno a un'unica linea.
    present = m > 0.5
    has = present.any(axis=0)
    bottom = np.where(has, h - 1 - np.argmax(present[::-1], axis=0), -1)
    # Linea del suolo: l'inviluppo convesso inferiore unisce i punti in cui
    # le gomme toccano terra. Tra la scocca e questa linea c'è il buio
    # sotto l'auto.
    pts = np.stack([np.where(has)[0], bottom[has]], axis=1).astype(np.int32)
    hull_img = np.zeros((h, w), np.uint8)
    cv2.fillConvexPoly(hull_img, cv2.convexHull(pts), 1)
    hull_img |= present.astype(np.uint8)
    ground = np.where(has, h - 1 - np.argmax(hull_img[::-1] > 0, axis=0), -1).astype(np.float32)
    valid = np.where(has)[0]
    ground = np.interp(np.arange(w), valid, ground[valid])
    bottom_s = cv2.GaussianBlur(ground[None, :], (0, 0), 2)[0]
    body = np.interp(np.arange(w), valid, bottom[valid].astype(np.float32))

    rows = np.arange(h, dtype=np.float32)[:, None]
    below = rows - bottom_s[None, :]               # >0 sotto il punto di contatto
    inside = (has[None, :] & (below > -car_h * 0.25)).astype(np.float32)

    # Ombra: stretta e scura a contatto, più larga e morbida intorno.
    contact = np.exp(-(below / 7.0) ** 2) * (below > -6)
    soft = np.exp(-np.clip(below, 0, None) / 45.0) * (below > -car_h * 0.18)
    occl = cv2.GaussianBlur((contact * 0.85 + soft * 0.55) * has[None, :], (0, 0), 6)
    occl = np.maximum(occl, cv2.GaussianBlur(m, (0, 0), 22) * 0.6 * (rows > y0 + car_h * 0.5))
    # Buio sotto la scocca: tra il fondo dell'auto e la linea del suolo.
    under = ((rows > body[None, :] - 4) & (rows < bottom_s[None, :] + 3) & has[None, :]).astype(np.float32)
    occl = np.maximum(occl, cv2.GaussianBlur(under, (0, 0), 5) * 0.92)
    room *= (1 - np.clip(occl, 0, 0.93))[..., None]

    # Riflesso: pixel a distanza k sotto il contatto = pixel a distanza k sopra.
    k = np.clip(below, 0, None)
    src_y = np.clip(bottom_s[None, :] - k, 0, h - 1).astype(np.int32)
    cols = np.broadcast_to(np.arange(w)[None, :], (h, w))
    refl = (car * alpha)[src_y, cols]
    ra = alpha[src_y, cols, 0]
    fade = np.clip(1 - k / (car_h * 0.45), 0, 1) ** 1.8 * 0.22 * (below > 1) * has[None, :]
    refl = cv2.GaussianBlur(refl * (ra * fade)[..., None], (0, 0), 2.0)
    room = 1 - (1 - room) * (1 - refl)
    del inside

    out = car * alpha + room * (1 - alpha)
    return (np.clip(out, 0, 1) * 255).astype(np.uint8)


def main():
    THUMBS.mkdir(exist_ok=True)
    for src in sorted(SRC.glob("auto-*.jpeg")):
        img = cv2.imread(str(src))
        mask_path = MASKS / src.name.replace(".jpeg", ".png")
        if mask_path.exists():
            mask = cv2.imread(str(mask_path), cv2.IMREAD_GRAYSCALE)
            out = composite(img, mask)
            what = "showroom"
        else:
            out = img            # interni: restano l'originale
            what = "originale"
        cv2.imwrite(str(OUT / src.name), out, JPEG)
        h, w = out.shape[:2]
        s = 560 / max(h, w)
        cv2.imwrite(str(THUMBS / src.name.replace(".jpeg", ".jpg")),
                    cv2.resize(out, (round(w * s), round(h * s)), interpolation=cv2.INTER_AREA),
                    [cv2.IMWRITE_JPEG_QUALITY, 80, cv2.IMWRITE_JPEG_PROGRESSIVE, 1])
        print(what, src.name)


if __name__ == "__main__":
    main()
