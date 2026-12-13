#!/usr/bin/env python3
"""[STUDIO.md §9.297] I glifi animati della fine della partita (la bandiera
strappata della sconfitta, ...) da una GIF dell'autore.

La GIF: sagoma nera su fondo trasparente, N fotogrammi della stessa misura.
Scrive in nuovi/sprites/<nome>/:
  originale.gif  la GIF dell'autore (copiata, per rifare tutto da qui)
  fNN.png        i fotogrammi, bianchi (si colorano in gioco), ridotti a
                 `lato` px (LANCZOS sull'alpha: i bordi a un bit della GIF
                 diventano morbidi)
e nuovi/sprites/<nome>_alone.png: l'unione delle sagome di tutti i
fotogrammi (bianca, stessa misura), da cui nuovi.json ("sfuma", "riduci")
ricava l'alone sfocato dietro il glifo. Stampa i fotogrammi per nuovi.json
e la durata di un fotogramma (ms).

  python3 tools/25_glifo.py <gif> <nome> [lato]

Con --forme scrive invece le due forme delle particelle degli effetti
(game/src/endfx.js), bianche: nuovi/sprites/fx_morbida.png (64 px, una
macchia tonda che sfuma, gaussiana), fx_lingua.png (64 x 128, una lingua di
fiamma: larga e piena in basso, stretta e sfumata in alto), fx_raggio.png
(32 x 256, un raggio di luce: pieno in basso, si allarga un poco e svanisce
verso l'alto; §9.298) e fx_anello.png (128 px, un anello sottile che sfuma
ai due lati; §9.298).

  python3 tools/25_glifo.py --forme
"""
import os
import shutil
import sys

from PIL import Image, ImageChops, ImageSequence

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _paths import REPO_DIR  # noqa: E402

SPRITES = os.path.join(REPO_DIR, "nuovi", "sprites")


def shapes():
    """Le forme delle particelle (vedi sopra)."""
    import math
    soft = Image.new("L", (64, 64))
    soft.putdata([round(255 * math.exp(-((x - 31.5) ** 2 + (y - 31.5) ** 2) / (2 * 11 ** 2)))
                  for y in range(64) for x in range(64)])
    tongue = Image.new("L", (64, 128))
    px = []
    for y in range(128):
        v = 1 - y / 127               # 0 in basso, 1 in alto
        width = 13 * (1 - v) ** 0.7 + 2.5  # stretta in alto
        # piena poco sopra il fondo (tondeggiante), poi cala fino alla punta
        body = math.sin(math.pi / 2 * v / 0.2) if v < 0.2 else (1 - (v - 0.2) / 0.8) ** 1.3
        for x in range(64):
            px.append(round(255 * body * math.exp(-((x - 31.5) ** 2) / (2 * width ** 2))))
    tongue.putdata(px)
    ray = Image.new("L", (32, 256))
    px = []
    for y in range(256):
        v = 1 - y / 255               # 0 alla base (il centro), 1 in punta
        width = 2.2 + 5 * v
        body = min(1, v / 0.06) * (1 - v) ** 1.6
        for x in range(32):
            px.append(round(255 * body * math.exp(-((x - 15.5) ** 2) / (2 * width ** 2))))
    ray.putdata(px)
    ring = Image.new("L", (128, 128))
    ring.putdata([round(255 * math.exp(-((math.hypot(x - 63.5, y - 63.5) - 54) ** 2) / (2 * 3.2 ** 2)))
                  for y in range(128) for x in range(128)])
    for name, a in (("fx_morbida", soft), ("fx_lingua", tongue), ("fx_raggio", ray), ("fx_anello", ring)):
        im = Image.new("RGBA", a.size, (255, 255, 255, 0))
        im.putalpha(a)
        im.save(os.path.join(SPRITES, name + ".png"), optimize=True)
        print("nuovi/sprites/%s.png %dx%d" % (name, *a.size))


def main():
    if sys.argv[1:2] == ["--forme"]:
        shapes()
        return
    if len(sys.argv) < 3:
        raise SystemExit(__doc__)
    src, name = sys.argv[1], sys.argv[2]
    side = int(sys.argv[3]) if len(sys.argv) > 3 else 512
    out = os.path.join(SPRITES, name)
    os.makedirs(out, exist_ok=True)
    gif = os.path.join(out, "originale.gif")
    if os.path.abspath(src) != os.path.abspath(gif):
        shutil.copyfile(src, gif)
    for f in os.listdir(out):
        if f.startswith("f") and f.endswith(".png"):
            os.remove(os.path.join(out, f))
    im = Image.open(gif)
    names, union, ms = [], None, []
    for k, fr in enumerate(ImageSequence.Iterator(im)):
        ms.append(fr.info.get("duration", 100))
        a = fr.convert("RGBA").getchannel("A")
        a = a.resize((side, round(a.height * side / a.width)), Image.LANCZOS)
        union = a if union is None else ImageChops.lighter(union, a)
        white = Image.new("RGBA", a.size, (255, 255, 255, 0))
        white.putalpha(a)
        fn = "f%02d.png" % k
        white.save(os.path.join(out, fn), optimize=True)
        names.append("%s/%s" % (name, fn[:-4]))
    alone = Image.new("RGBA", union.size, (255, 255, 255, 0))
    alone.putalpha(union)
    alone.save(os.path.join(SPRITES, name + "_alone.png"), optimize=True)
    print("%d fotogrammi %dx%d, %d ms l'uno" % (len(names), union.width, union.height, ms[0]))
    print('"fotogrammi": [%s]' % ", ".join('"%s"' % n for n in names))


if __name__ == "__main__":
    main()
