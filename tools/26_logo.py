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


if __name__ == "__main__":
    main()
