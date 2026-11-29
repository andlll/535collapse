"""[STUDIO.md §9.245] I ponti modulari: dai disegni dell'autore (nuovi/ponti/<stile>/)
gli sprite dei pezzi (nuovi/sprites/ponte_<stile>_{s,c,e}.png: la rampa
d'ingresso, il modulo centrale, la rampa d'uscita) e delle loro ringhiere di
destra, a parte (..._bala.png: si disegnano a fette, davanti a chi passa sul
ponte). La ringhiera della rampa d'ingresso l'autore non l'ha disegnata a
parte: si ritaglia dal pezzo (i pixel marroni e neri nella fascia sopra il
bordo davanti; tolte le macchioline staccate).

Stampa i contorni dei pezzi (l'involucro convesso dei pixel visibili, in px
dall'origine del pezzo, l'angolo davanti a sinistra del piano: game/src/
modbridge.js li ha copiati, insieme agli angoli del piano misurati a mano).

    python3 tools/23_ponti.py
    python3 tools/23_ponti.py --dividi foglio.png cartella/   (§9.246: un foglio di disegni, uno per file)

Richiede numpy (si usa a mano: i suoi risultati sono in nuovi/, la CI non
lo esegue).
"""
import json
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "nuovi", "ponti")
DST = os.path.join(ROOT, "nuovi", "sprites")

# stile -> pezzi: (file del disegno, sprite, angolo B del piano, ringhiera:
# file e scostamento nel disegno del pezzo, o "ritaglia": la fascia sopra il
# bordo davanti, da (x0, y0) a (x1, y1))
STYLES = {
    "m1": {
        "s": ("rampa_ingresso.png", (170, 258), ("ritaglia", (168, 258, 308, 118))),
        "c": ("modulo.png", (175, 222), ("modulo_ringhiera.png", (168, 96))),
        "e": ("rampa_uscita.png", (173, 143), ("rampa_uscita_ringhiera.png", (167, 96))),
    },
    # [§9.247] il secondo angolo (30 gradi piu' ripido), dal foglio diviso
    # (§9.246); le tre ringhiere disegnate a parte
    "m1b": {
        "s": ("rampa_ingresso.png", (233, 222), ("rampa_ingresso_ringhiera.png", (228, 35))),
        "c": ("modulo.png", (238, 195), ("modulo_ringhiera.png", (230, 36))),
        "e": ("rampa_uscita.png", (233, 110), ("rampa_uscita_ringhiera.png", (228, 35))),
    },
}
# la cartella dei disegni di ogni stile (nuovi/ponti/<cartella>)
DIRS = {"m1": "m1", "m1b": "m1_2"}


def cut_rail(im, line):
    """La ringhiera davanti di un pezzo: i pixel marroni o scuri nella fascia
    alta 48 px sopra la retta del bordo davanti (x0, y0)-(x1, y1); solo i
    pezzi attaccati di almeno 40 px. Restituisce (immagine, scostamento)."""
    P = np.asarray(im.convert("RGBA")).astype(int)
    H, W = P.shape[:2]
    x0, y0, x1, y1 = line
    keep = np.zeros((H, W), bool)
    for y in range(H):
        for x in range(max(0, x0 - 3), W):
            yl = y0 + (y1 - y0) * (x - x0) / (x1 - x0)
            if not (yl - 48 <= y <= yl + 4):
                continue
            r, g, b, a = P[y, x]
            if a >= 30 and ((r > g + 18 and r > b + 35) or max(r, g, b) < 95):
                keep[y, x] = True
    # i pezzi attaccati (8 vicini)
    seen = np.zeros_like(keep)
    for y in range(H):
        for x in range(W):
            if not keep[y, x] or seen[y, x]:
                continue
            comp, st = [], [(y, x)]
            seen[y, x] = True
            while st:
                cy, cx = st.pop()
                comp.append((cy, cx))
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < H and 0 <= nx < W and keep[ny, nx] and not seen[ny, nx]:
                            seen[ny, nx] = True
                            st.append((ny, nx))
            if len(comp) < 40:
                for cy, cx in comp:
                    keep[cy, cx] = False
    out = np.zeros_like(P)
    out[keep] = P[keep]
    rail = Image.fromarray(out.astype(np.uint8), "RGBA")
    bb = rail.getbbox()
    return rail.crop(bb), (bb[0], bb[1])


def hull(im, origin):
    """L'involucro convesso dei pixel con alpha > 40, dall'origine."""
    a = np.asarray(im.convert("RGBA"))[:, :, 3] > 40
    ys, xs = np.nonzero(a)
    pts = sorted(set(zip(xs.tolist(), ys.tolist())))
    def cross(o, p, q):
        return (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0])
    lower, upper = [], []
    for p in pts:
        while len(lower) >= 2 and cross(lower[-2], lower[-1], p) <= 0:
            lower.pop()
        lower.append(p)
    for p in reversed(pts):
        while len(upper) >= 2 and cross(upper[-2], upper[-1], p) <= 0:
            upper.pop()
        upper.append(p)
    H = lower[:-1] + upper[:-1]
    # meno punti (Douglas-Peucker sul giro chiuso, entro 2 px)
    def dp(P, tol=2.0):
        if len(P) < 3:
            return P
        a_, b_ = P[0], P[-1]
        L = ((b_[0] - a_[0]) ** 2 + (b_[1] - a_[1]) ** 2) ** 0.5 or 1
        d = [abs(cross(a_, b_, q)) / L for q in P[1:-1]]
        k = max(range(len(d)), key=lambda i: d[i]) + 1
        if d[k - 1] <= tol:
            return [a_, b_]
        return dp(P[:k + 1], tol)[:-1] + dp(P[k:], tol)
    far = max(range(len(H)), key=lambda i: (H[i][0] - H[0][0]) ** 2 + (H[i][1] - H[0][1]) ** 2)
    out = dp(H[:far + 1])[:-1] + dp(H[far:] + [H[0]])[:-1]
    return [[x - origin[0], y - origin[1]] for x, y in out]


CELL = 8


def cells(im, origin):
    """[§9.245] La sagoma del disegno a celle di CELL px (piena se almeno un
    terzo dei pixel e' visibile): per riga, dall'origine, [dy, dx0, dx1, ...]
    (le corse piene: da dx0 a dx1 escluso, in celle). Per l'ostacolo: l'involucro
    convesso sporgeva oltre le estremita' a terra e chiudeva le rampe."""
    a = np.asarray(im.convert("RGBA"))[:, :, 3] > 40
    H, W = a.shape
    ox, oy = origin
    # celle allineate all'origine: la cella k va da ox + k*CELL
    kx0, kx1 = -((ox + CELL - 1) // CELL), (W - ox + CELL - 1) // CELL
    ky0, ky1 = -((oy + CELL - 1) // CELL), (H - oy + CELL - 1) // CELL
    rows = []
    for ky in range(ky0, ky1):
        runs, cur = [], None
        for kx in range(kx0, kx1):
            x0, y0 = ox + kx * CELL, oy + ky * CELL
            sub = a[max(0, y0):max(0, y0 + CELL), max(0, x0):max(0, x0 + CELL)]
            full = sub.size and sub.mean() >= 1 / 3
            if full and cur is None:
                cur = kx
            if not full and cur is not None:
                runs += [cur, kx]
                cur = None
        if cur is not None:
            runs += [cur, kx1]
        if runs:
            rows.append([ky] + runs)
    return rows


def split_sheet(path, out_dir, gap=6, min_px=200):
    """[§9.246, richiesta dell'autore: "se ti giro tutto lo spritesheet [...]
    riesci anche a separare le immagini una dall'altra?"] I disegni di un
    foglio a sfondo trasparente, uno per file: le zone visibili attaccate,
    contando attaccate anche quelle a meno di 2*gap px (l'ombra, un paletto
    staccato restano col loro disegno); ognuna ritagliata col suo
    riquadro, coi soli pixel suoi (un disegno vicino non ci entra). Scarta le
    zone sotto min_px pixel (macchioline). I file: <nome>_<n>.png, in ordine
    di lettura (dall'alto, poi da sinistra); stampa nome, riquadro e misure."""
    from PIL import ImageFilter
    im = Image.open(path).convert("RGBA")
    W, H = im.size
    vis = im.getchannel("A").point(lambda v: 255 if v > 10 else 0)
    grown = np.asarray(vis.filter(ImageFilter.MaxFilter(2 * gap + 1))) > 0
    a = np.asarray(vis) > 0
    label = np.zeros((H, W), np.int32)
    n = 0
    for y0 in range(H):
        for x0 in np.nonzero(grown[y0] & (label[y0] == 0))[0]:
            if label[y0, x0]:
                continue
            n += 1
            st = [(y0, x0)]
            label[y0, x0] = n
            while st:
                y, x = st.pop()
                for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                    if 0 <= ny < H and 0 <= nx < W and grown[ny, nx] and not label[ny, nx]:
                        label[ny, nx] = n
                        st.append((ny, nx))
    src = np.asarray(im)
    parts = []
    for k in range(1, n + 1):
        own = (label == k) & a
        if own.sum() < min_px:
            continue
        ys, xs = np.nonzero(own)
        x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        crop = np.zeros((y1 - y0, x1 - x0, 4), np.uint8)
        m = own[y0:y1, x0:x1]
        crop[m] = src[y0:y1, x0:x1][m]
        parts.append(((y0 + y1) / 2, (x0 + x1) / 2, (int(x0), int(y0), int(x1), int(y1)), crop))
    # in ordine di lettura: righe (centri a meno di 120 px), poi da sinistra
    parts.sort(key=lambda q: (q[0], q[1]))
    rows = []
    for q in parts:
        if rows and abs(rows[-1][0][0] - q[0]) < 120:
            rows[-1].append(q)
        else:
            rows.append([q])
    ordered = [q for r in rows for q in sorted(r, key=lambda q: q[1])]
    os.makedirs(out_dir, exist_ok=True)
    base = os.path.splitext(os.path.basename(path))[0]
    for i, (_, _, box, crop) in enumerate(ordered, 1):
        name = "%s_%d.png" % (base, i)
        Image.fromarray(crop, "RGBA").save(os.path.join(out_dir, name))
        print(name, "riquadro", box, "misure", crop.shape[1], "x", crop.shape[0])


def main():
    if len(sys.argv) >= 2 and sys.argv[1] == "--dividi":
        # python3 tools/23_ponti.py --dividi foglio.png cartella/
        split_sheet(sys.argv[2], sys.argv[3])
        return
    data = {}
    for style, pieces in STYLES.items():
        for k, (fn, B, rail) in pieces.items():
            im = Image.open(os.path.join(SRC, DIRS[style], fn)).convert("RGBA")
            name = "ponte_%s_%s" % (style, k)
            im.save(os.path.join(DST, name + ".png"))
            if rail[0] == "ritaglia":
                r, off = cut_rail(im, rail[1])
            else:
                r, off = Image.open(os.path.join(SRC, DIRS[style], rail[0])).convert("RGBA"), rail[1]
            r.save(os.path.join(DST, name + "_bala.png"))
            data[name] = {"size": list(im.size), "origin": list(B), "bala_origin": [B[0] - off[0], B[1] - off[1]],
                          "hull": hull(im, B), "cells": cells(im, B)}
    json.dump(data, sys.stdout, indent=1)
    print()


if __name__ == "__main__":
    main()
