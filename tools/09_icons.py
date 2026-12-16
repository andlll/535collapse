"""Icone della PWA e del browser dal logo DV (nuovi/logo/dv.png, §9.321) ->
game/icons/ (versionate: sono piccole e servono anche senza la pipeline).

  favicon-16.png, favicon-32.png  scheda del browser: il logo su una tessera
                               arrotondata color carta, angoli trasparenti
                               (il bordeaux da solo sparisce sulle schede
                               scure)
  icon-192.png, icon-512.png   manifest (logo all'82% della larghezza)
  icon-512-maskable.png        manifest, "maskable": logo nella zona
                               sicura (cerchio dell'80%), sfondo pieno
  apple-touch-icon.png         180x180, sfondo pieno (iOS non gestisce la
                               trasparenza sulle icone della home)

Sfondo: il colore della carta della mappa della campagna (#e8e2d0). Il
disegno e' scontornato con un alone quasi invisibile (alpha < 8): si toglie
prima di ritagliarlo.
"""
import os
from PIL import Image, ImageDraw
from _paths import REPO_DIR, need

BG = (232, 226, 208, 255)
OUT = os.path.join(REPO_DIR, "game", "icons")
SRC = os.path.join(REPO_DIR, "nuovi", "logo", "dv.png")


def load_logo():
    logo = Image.open(need(SRC, "il logo DV")).convert("RGBA")
    logo.putalpha(logo.getchannel("A").point(lambda v: 0 if v < 8 else v))
    return logo.crop(logo.getbbox())


def place(canvas, logo, frac):
    size = canvas.width
    w = round(size * frac)
    h = round(logo.height * w / logo.width)
    canvas.alpha_composite(logo.resize((w, h), Image.LANCZOS), ((size - w) // 2, (size - h) // 2))
    return canvas


def full(logo, size, frac):
    return place(Image.new("RGBA", (size, size), BG), logo, frac).convert("RGB")


def tile(logo, size, frac, radius=0.22):
    k = 8  # maschera disegnata 8 volte piu' grande: angoli morbidi
    mask = Image.new("L", (size * k, size * k), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size * k - 1, size * k - 1), round(size * k * radius), fill=255)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.paste(Image.new("RGBA", (size, size), BG), (0, 0), mask.resize((size, size), Image.LANCZOS))
    return place(canvas, logo, frac)


def main():
    logo = load_logo()
    os.makedirs(OUT, exist_ok=True)
    for name, img in [("icon-192.png", full(logo, 192, 0.82)), ("icon-512.png", full(logo, 512, 0.82)),
                      ("icon-512-maskable.png", full(logo, 512, 0.62)),
                      ("apple-touch-icon.png", full(logo, 180, 0.82)),
                      ("favicon-32.png", tile(logo, 32, 0.9)), ("favicon-16.png", tile(logo, 16, 0.92))]:
        img.save(os.path.join(OUT, name), optimize=True)
        print(name, img.size)


if __name__ == "__main__":
    main()
