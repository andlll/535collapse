"""[STUDIO.md §9.310] Le montagne e i fiumi dipinti dell'originale (montagna1-10,
fiume1-4, fiume_2_1, fiume2_2, fiume2_3) come maschere a celle, per
tools/27_legacy.mjs, che li rifa' col generatore (montagne e fiumi a linee)
nelle mappe della campagna, del tutorial e del menu.

Per ogni sprite, a celle di CELL px (come la griglia delle montagne del
gioco): la roccia e l'acqua (l'acqua come water_cells di tools/06_masks.py:
il verde-azzurro dei fiumi dipinti; la roccia: il resto del disegno). Senza i
tratti sottili d'inchiostro che sporgono dal disegno (un'apertura: le celle
piene con tutte le vicine entro OPEN celle piene, poi allargate di nuovo).
Anche la maschera che il gioco usava per l'ostacolo (per pixel o l'ellisse
del riquadro, data/sprites.json), per il confronto.

  python3 tools/27_legacy.py        -> build/legacy_masks.json
"""
import json
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _paths import DATA_DIR, GMX_DIR, REPO_DIR, need  # noqa: E402

CELL = 8
OPEN = 2
OUT = os.path.join(REPO_DIR, "build", "legacy_masks.json")
SPRITES = ["montagna%d" % k for k in range(1, 11)] + ["fiume1", "fiume2", "fiume3", "fiume4", "fiume_2_1", "fiume2_2", "fiume2_3"]
PRECISE = {"montagna1"}  # come tools/06_masks.py


def cells(mask):
    """La maschera di pixel (bool HxW) a celle: piena se piena per meta'."""
    H, W = mask.shape
    gh, gw = (H + CELL - 1) // CELL, (W + CELL - 1) // CELL
    pad = np.zeros((gh * CELL, gw * CELL), bool)
    pad[:H, :W] = mask
    return pad.reshape(gh, CELL, gw, CELL).mean(axis=(1, 3)) >= 0.5


def shift_all(g, r, op):
    out = g.copy()
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            if dx * dx + dy * dy > r * r:
                continue
            s = np.zeros_like(g)
            ys, yd = (slice(dy, None), slice(None, -dy or None)) if dy >= 0 else (slice(None, dy), slice(-dy, None))
            xs, xd = (slice(dx, None), slice(None, -dx or None)) if dx >= 0 else (slice(None, dx), slice(-dx, None))
            s[yd, xd] = g[ys, xs]
            out = op(out, s)
    return out


def opening(g, r=OPEN):
    return shift_all(shift_all(g, r, np.logical_and), r, np.logical_or) & g


def pack(g):
    return {"w": int(g.shape[1]), "h": int(g.shape[0]), "rows": ["".join("1" if v else "0" for v in row) for row in g]}


def main():
    need(os.path.join(DATA_DIR, "sprites.json"), "data/sprites.json (lancia 02_extract.py)")
    meta = json.load(open(os.path.join(DATA_DIR, "sprites.json"), encoding="utf-8"))
    meta = meta if isinstance(meta, dict) else {s["name"]: s for s in meta}
    out = {"cell": CELL, "sprites": {}}
    for name in SPRITES:
        s = meta[name]
        im = np.asarray(Image.open(os.path.join(GMX_DIR, "sprites", "images", name + "_0.png")).convert("RGBA")).astype(int)
        r, g, b, a = im[..., 0], im[..., 1], im[..., 2], im[..., 3]
        drawn = a > 128
        wet = drawn & ((g + b) / 2 - r > 8)
        water = opening(cells(wet)) if name.startswith("fiume") else np.zeros(cells(drawn).shape, bool)
        # la roccia: il disegno senza l'acqua (e senza la riva d'inchiostro
        # attorno all'acqua: l'acqua allargata di due celle)
        rock = opening(cells(drawn) & ~shift_all(water, 2, np.logical_or))
        # l'ostacolo di prima: per pixel (alpha > coltolerance) o l'ellisse del riquadro
        H, W = drawn.shape
        if s["colkind"] == 0 or name in PRECISE:
            old = a > s["coltolerance"]
        else:
            l, t, rr, bb = s["bbox"]
            yy, xx = np.mgrid[0:H, 0:W]
            cx, cy, rx, ry = (l + rr) / 2, (t + bb) / 2, max(1, (rr - l) / 2), max(1, (bb - t) / 2)
            old = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1
        out["sprites"][name] = {"size": [W, H], "rock": pack(rock), "water": pack(water), "old": pack(cells(old))}
        print("%-10s %4dx%-4d roccia %5d celle, acqua %5d, ostacolo di prima %5d"
              % (name, W, H, rock.sum(), water.sum(), cells(old).sum()))
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, separators=(",", ":"))


if __name__ == "__main__":
    main()
