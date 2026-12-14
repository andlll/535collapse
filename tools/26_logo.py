#!/usr/bin/env python3
"""[STUDIO.md §9.305] Il logo di Mount Fuji Software per la schermata di
caricamento, ricalcato in vettoriale dal PNG dell'autore.

Il PNG (nuovi/logo/mtfuji.png): sagoma nera su fondo trasparente, il cubo
(tre facce staccate) sopra "mtFUJI" e "SOFTWARE". Ogni pezzo staccato
(una faccia, una lettera) si ricalca da solo con potrace (potracer, il suo
porting in Python), a 2x per i bordi fra i pixel. Le righe si riconoscono
da sole (pezzi che si sovrappongono in verticale): il cubo (3 pezzi), la
parola (6), SOFTWARE (8); le facce si chiamano alto, sx, dx.

Scrive game/src/logodata.js (versionato: il gioco non ricalca niente):
LOGO = {W, H, X0, Y0, pieces: [{n: nome, g: gruppo, b: [x, y, w, h], d:
tracciato SVG}]}, coordinate del PNG; lo usa game/src/loadlogo.js.

[§9.306] Scrive anche, per il logo di vetro del menu principale, due
sprite della stessa tela (il logo con un margine di SPREAD texel per parte,
SDF_H px d'altezza), nel gruppo gui:
  nuovi/sprites/logo_mtfuji_sdf.png  la distanza dal bordo nell'alpha
      (0,5 sul bordo, piu' dentro piu' alta; SPREAD texel = 0,5), bianca:
      draw.js glassShape ci fa il vetro a forma di logo (gl.js glassSdf)
  nuovi/sprites/logo_mtfuji.png      il logo bianco, per il disegno senza
      vetro (opzione spenta)

Richiede numpy, scipy e potracer (pip install numpy scipy potracer), solo
qui: si rilancia solo se cambia il logo.

  python3 tools/26_logo.py
"""
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _paths import REPO_DIR  # noqa: E402

SRC = os.path.join(REPO_DIR, "nuovi", "logo", "mtfuji.png")
OUT = os.path.join(REPO_DIR, "game", "src", "logodata.js")
S = 2          # ricalco a 2x
MARGIN = 3     # px attorno a ogni pezzo (i bordi sfumati)
SDF_H = 384    # px d'altezza degli sprite del logo di vetro (§9.306)
SPREAD = 20    # texel della distanza codificata (0..0,5 dell'alpha)
SPRITES = os.path.join(REPO_DIR, "nuovi", "sprites")
ROWS = [("cubo", None), ("mtfuji", ["m", "t", "F", "U", "J", "I"]), ("software", list("SOFTWARE"))]


def fmt(v):
    return ("%.1f" % v).rstrip("0").rstrip(".")


def main():
    from scipy import ndimage
    import potrace
    im = Image.open(SRC).convert("RGBA")
    alpha = im.getchannel("A")
    A = np.asarray(alpha)
    big = np.asarray(alpha.resize((A.shape[1] * S, A.shape[0] * S), Image.BICUBIC)) >= 128
    lab, n = ndimage.label(A >= 128)
    comps = []
    for i, sl in enumerate(ndimage.find_objects(lab), 1):
        if (lab[sl] == i).sum() < 30:  # puntini sparsi
            continue
        comps.append({"i": i, "x0": sl[1].start, "y0": sl[0].start, "x1": sl[1].stop, "y1": sl[0].stop})
    # righe: pezzi che si sovrappongono in verticale
    comps.sort(key=lambda c: c["y0"])
    rows = []
    for c in comps:
        if rows and c["y0"] < max(r["y1"] for r in rows[-1]):
            rows[-1].append(c)
        else:
            rows.append([c])
    if [len(r) for r in rows] != [3, 6, 8]:
        raise SystemExit("mi aspettavo 3 facce, 6 lettere e 8 lettere: trovati %s" % [len(r) for r in rows])
    cube = sorted(rows[0], key=lambda c: c["y0"])
    names = {cube[0]["i"]: "alto"}
    sx, dx = sorted(cube[1:], key=lambda c: c["x0"])
    names[sx["i"]], names[dx["i"]] = "sx", "dx"
    labbig = np.asarray(Image.fromarray(lab.astype(np.int32)).resize(big.shape[::-1], Image.NEAREST))
    pieces = []
    for (group, letters), row in zip(ROWS, rows):
        row.sort(key=lambda c: c["x0"])
        for k, c in enumerate(row):
            name = names[c["i"]] if letters is None else letters[k]
            mask = big & ndimage.binary_dilation(labbig == c["i"], iterations=3)
            plist = potrace.Bitmap(~mask).trace(turdsize=4, alphamax=1.0, opticurve=True, opttolerance=0.2)  # potracer: True = bianco
            d = []
            for curve in plist:
                p = curve.start_point
                d.append("M%s %s" % (fmt(p.x / S), fmt(p.y / S)))
                for seg in curve.segments:
                    if seg.is_corner:
                        d.append("L%s %s %s %s" % (fmt(seg.c.x / S), fmt(seg.c.y / S), fmt(seg.end_point.x / S), fmt(seg.end_point.y / S)))
                    else:
                        d.append("C%s %s %s %s %s %s" % (fmt(seg.c1.x / S), fmt(seg.c1.y / S), fmt(seg.c2.x / S), fmt(seg.c2.y / S),
                                                         fmt(seg.end_point.x / S), fmt(seg.end_point.y / S)))
                d.append("Z")
            x, y = c["x0"] - MARGIN, c["y0"] - MARGIN
            pieces.append((name, group, [x, y, c["x1"] - c["x0"] + 2 * MARGIN, c["y1"] - c["y0"] + 2 * MARGIN], "".join(d)))
    X0 = min(p[2][0] for p in pieces)
    Y0 = min(p[2][1] for p in pieces)
    W = max(p[2][0] + p[2][2] for p in pieces) - X0
    H = max(p[2][1] + p[2][3] for p in pieces) - Y0
    out = ["// Generato da tools/26_logo.py (nuovi/logo/mtfuji.png): non modificare a mano.",
           "// [§9.305] Il logo di Mount Fuji Software, un tracciato per pezzo.",
           "export const LOGO = {",
           "  W: %d, H: %d, X0: %d, Y0: %d," % (W, H, X0, Y0),
           "  pieces: ["]
    for name, group, b, d in pieces:
        out.append('    { n: "%s", g: "%s", b: [%d, %d, %d, %d], d: "%s" },' % (name, group, *b, d))
    out += ["  ],", "};", ""]
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(out))
    print("%d pezzi, %dx%d, %d byte -> %s" % (len(pieces), W, H, os.path.getsize(OUT), os.path.relpath(OUT, REPO_DIR)))
    glass_sprites(big, X0, Y0, W, H)


def glass_sprites(big, X0, Y0, W, H):
    """[§9.306] Gli sprite del logo di vetro: distanza dal bordo e logo bianco."""
    from scipy import ndimage
    PAD = 256  # (a 2x) il margine puo' uscire dal PNG
    big = np.pad(big, PAD)
    # distanza con segno dal bordo, in px del PNG (a 2x: mezzo pixel), + dentro
    din = ndimage.distance_transform_edt(big)
    dout = ndimage.distance_transform_edt(~big)
    sd = np.where(big, din - 0.5, 0.5 - dout) / S
    f = SDF_H / (H + 2 * SPREAD * H / (SDF_H - 2 * SPREAD))   # texel per px del PNG
    m = SPREAD / f + 2                                       # margine, px del PNG
    box = (X0 - m, Y0 - m, X0 + W + m, Y0 + H + m)
    tw = round((box[2] - box[0]) * f)
    crop = tuple(v * S + PAD for v in box)
    d = Image.fromarray(sd.astype(np.float32), "F").resize((tw, SDF_H), Image.BILINEAR, box=crop)
    a = np.clip(0.5 + np.asarray(d) * f / (2 * SPREAD), 0, 1)
    out = np.zeros((SDF_H, tw, 4), np.uint8)
    out[..., :3] = 255
    out[..., 3] = np.round(a * 255)
    Image.fromarray(out, "RGBA").save(os.path.join(SPRITES, "logo_mtfuji_sdf.png"))
    cov = Image.fromarray((big * 255).astype(np.uint8), "L").resize((tw, SDF_H), Image.BOX, box=crop)
    out[..., 3] = np.asarray(cov)
    Image.fromarray(out, "RGBA").save(os.path.join(SPRITES, "logo_mtfuji.png"))
    print("logo di vetro: %dx%d, %d texel = 0,5 (%.2f texel per px del PNG)" % (tw, SDF_H, SPREAD, f))


if __name__ == "__main__":
    main()
