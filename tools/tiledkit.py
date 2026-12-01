"""Kit per Tiled: cio' che servono sia a tools/11_tiled_kit.py (genera il
kit e converte le room in mappe di Tiled) sia a tools/12_tiled_import.py
(mappa di Tiled -> scenario). STUDIO.md §9.

Categorie
  Ogni oggetto piazzabile sta in un tileset ("collezione di immagini" di
  Tiled) per categoria. La tile ha come classe ("type" nel file) il nome
  dell'oggetto GameMaker e la proprieta' "sprite"; per gli oggetti che nel
  Create scelgono lo sprite a caso (albero: alb1..alb8, casa, case nemiche)
  c'e' una tile per variante, tutte con la stessa classe: in partita lo
  sprite lo sceglie ancora il gioco.

Origini
  In GameMaker l'istanza sta nell'origine dello sprite, e la depth -y
  ordina per la y dell'origine; Tiled ancora gli oggetti a un punto del
  riquadro dell'immagine (objectalignment del tileset) e, con l'ordine
  "dall'alto in basso", ordina per la y di quel punto. Le immagini del kit
  sono quindi ritagliate sull'alpha e allargate con bordo trasparente
  finche' l'origine dello sprite cade nel centro esatto dell'immagine, e i
  tileset sono allineati al centro: la posizione dell'oggetto in Tiled e'
  la x, y dell'istanza, l'ordine di disegno e' quello del gioco, e
  rotazione, scala e ribaltamento di Tiled girano attorno all'origine come
  in GameMaker. Eccezione: gli sprite con l'origine nell'angolo in alto a
  sinistra (montagne, fiumi, chiazze, 0,0 [C]) stanno in tileset allineati
  in alto a sinistra, senza bordo (al centro raddoppierebbero larghezza e
  altezza: montagna10 occuperebbe 55 MB nella memoria di Tiled).

  La conversione e' comunque generale (from_tiled / to_tiled): vale per
  qualunque allineamento, ribaltamento e rotazione.
"""
import json
import math
import os
import re
import xml.etree.ElementTree as ET

from _paths import DATA_DIR, REPO_DIR

KIT_DIR = os.path.join(REPO_DIR, "build", "535-tiled-kit")
KIT_VERSION = 1
TILE = 50                     # griglia della mappa (solo per l'editor)
FLIP_H, FLIP_V, FLIP_D = 0x80000000, 0x40000000, 0x20000000
GID_MASK = 0x0FFFFFFF

# Livelli delle mappe, dal basso. "boschi" contiene forme (rettangoli,
# ellissi, poligoni) che tools/12_tiled_import.py riempie di alberi.
LAYERS = ["macchie", "suolo", "erba e spighe", "strade", "fiumi", "terreno", "oggetti", "boschi", "regia"]
FOREST_LAYER = "boschi"
# [§9.97] i fiumi disegnati come linee: polilinee con le proprieta'
# larghezza (px, RIVER_WIDTH se manca) e larghezza_fine (all'ultimo punto)
RIVER_LAYER = "fiumi"
RIVER_WIDTH = 150
# le strade come linee: polilinee nel livello strade, classe strada1 (la
# marcata) o strada2 (la secondaria), con larghezza e densita'; i ponti:
# rettangoli di classe ponte nel livello fiumi
ROAD_LAYER = "strade"
ROAD_KINDS = {"strada1": 1, "strada2": 2}
ROAD_WIDTH = 110

# [§9.131, §9.150] le macchie a particelle: semiassi dell'ellisse in cui il
# gioco sparge i fili d'erba e i fiori (game/src/effects.js DECOR_SIZE,
# [500, 300] se non c'e')
PATCH_SIZE = {"burst_erba1": (500, 300), "burst_grano1": (500, 300), "chiazzaparticellare": (500, 300),
              "fiori_papaveri": (200, 125), "fiori_papaveri_erba": (200, 125), "fiori_gialli_erba": (200, 125),
              "fiori_prato": (200, 125)}


def patch_wet(x, y, rx, ry, rivers, margin=0):
    """[§9.150] L'ellisse (x, y, rx, ry) di una macchia a particelle tocca
    l'acqua di uno dei fiumi [(punti, larghezza)]? Il centro e 16 punti del
    bordo, a meno di meta' larghezza + margin px dalla linea, sul terreno
    "steso" (y / 0,62) come le rive del gioco (game/src/rivers.js)."""
    iso = 0.62
    pts = [(x, y)] + [(x + rx * math.cos(a * math.pi / 8), y + ry * math.sin(a * math.pi / 8)) for a in range(16)]
    for line, wdt in rivers:
        half = wdt / 2 + margin
        for (x0, y0), (x1, y1) in zip(line, line[1:]):
            y0, y1 = y0 / iso, y1 / iso
            vx, vy = x1 - x0, y1 - y0
            L2 = vx * vx + vy * vy or 1
            for px, py in pts:
                qy = py / iso
                t = max(0, min(1, ((px - x0) * vx + (qy - y0) * vy) / L2))
                if math.hypot(px - (x0 + t * vx), qy - (y0 + t * vy)) < half:
                    return True
    return False
BRIDGE_TYPE = "ponte"
# [§9.269] le montagne del generatore (game/src/mountains.js): polilinee
# della cresta (dove si vede la linea del cielo, una cima per punto) nel
# livello montagne o di classe montagna, con le proprieta' altezza,
# larghezza, asperita, dettaglio (0..1), seme (intero), pelle (roccia,
# prato, sabbia: rock, grass, sand) e gemella (la simmetria della mappa:
# diagonal, horizontal, vertical: tools/12 aggiunge la gemella specchiata,
# come la simmetria dell'editor). Il livello non e' fra LAYERS (le mappe
# di prima restano uguali): lo crea chi ne ha bisogno (tools/16)
MOUNTAIN_LAYER, MOUNTAIN_TYPE = "montagne", "montagna"
MOUNTAIN_PROPS = {"altezza": "height", "larghezza": "width", "asperita": "rough", "dettaglio": "detail"}
MOUNTAIN_SKINS = {"roccia": "rock", "prato": "grass", "sabbia": "sand", "rock": "rock", "grass": "grass", "sand": "sand"}
MOUNTAIN_SYMS = ("diagonal", "horizontal", "vertical")
# [§9.99] macchie di un altro sfondo (aree di classe macchia nel livello
# macchie): sfondo, sfumatura (px), opacita'
PATCH_LAYER, PATCH_TYPE = "macchie", "macchia"
PATCH_BG, PATCH_FEATHER = "city2", 40
# [§9.100] i ponti dipinti dall'autore: un punto (Inserisci punto) col nome
# dello sprite senza trattino (pontedx, pontedx2), al centro del piano;
# "specchiato" nel nome lo specchia sull'asse verticale
PAINTED_BRIDGES = {"pontedx": "ponte_dx", "pontedx2": "ponte_dx2"}
# [§9.253] i ponti modulari (game/src/modbridge.js): un punto pontem1 (legno),
# pontem2 (pietra) o pontem3 (legno a croci) in mezzo al fiume; il gioco
# all'apertura sceglie l'angolo piu' di traverso e mette rampa, moduli e rampa
MOD_BRIDGES = {"pontem1": "ponte_m1", "pontem2": "ponte_m2", "pontem3": "ponte_m3"}
# [§9.101] i percorsi della regia dei livelli (livello regia): la colonna
# del livello 6, i giri delle pattuglie; [§9.178] i banchi di nebbia del
# livello 7 (una polilinea orizzontale: i due capi fra cui il banco va e
# viene; proprieta' "velocita" in px a passo, col segno del verso di
# partenza, e "nuvole")
PATHS = ("colonna", "pattuglia", "nebbia")
VIEW_TYPE = "vista"
FOREST_SPACING = 90          # distanza fra gli alberi del pennello bosco (px)           # rettangolo della vista iniziale, nel livello regia

# (nome del tileset, titolo, allineamento)
TILESETS = [
    ("terreno", "Terreno: strade, sentieri, prati, erba", "center"),
    ("montagne_fiumi", "Montagne, fiumi, chiazze (ancorati in alto a sinistra)", "topleft"),
    ("natura", "Alberi, erba alta, macchie d'erba e di spighe", "center"),
    ("risorse", "Oro, pietra, rovine", "center"),
    ("edifici", "Edifici del giocatore, mura, cantieri", "center"),
    ("unita", "Unita' del giocatore", "center"),
    ("nemici", "Edifici e unita' nemiche", "center"),
    ("citta", "Citta' romana, statue, fontane", "center"),
    ("regia", "Regia: manager, suggerimenti, dialoghi, segnali", "center"),
    # [§9.10] gli sprite nuovi dell'autore (nuovi/nuovi.json). I tileset nuovi
    # si aggiungono in fondo e le tile nuove in fondo al loro tileset: le
    # mappe gia' disegnate restano valide
    ("nuovi", "Nuovi: il monastero e gli altri sprite dell'autore", "center"),
]
ALIGN = {"center": (0.5, 0.5), "topleft": (0.0, 0.0)}
# [§9.40] Tile aggiunte dopo la prima versione del kit, per tileset, in
# ordine di arrivo: vanno in fondo al tileset (le altre restano in ordine
# alfabetico), cosi' gli id delle tile gia' esistenti non cambiano e le mappe
# gia' disegnate le ritrovano. Le macchie fiorite (§9.37) erano finite in
# mezzo a "natura", prima di graa11..graa15; i sprite nuovi dopo il
# monastero vanno in fondo a "nuovi" (oggetti di nuovi/nuovi.json non qui:
# in fondo, nell'ordine del file).
APPENDED = {"natura": ["fiori_papaveri", "fiori_papaveri_erba", "fiori_gialli_erba", "fiori_prato"],
            "nemici": ["enemy_centro", "enemy_chiesa", "enemy_castello", "enemy_magazzino", "enemy_mulino",
                       # [§9.75] mura, porte e campo nemici
                       "enemy_mura_ori", "enemy_mura_vert", "enemy_porta_ori", "enemy_porta_vert", "enemy_campo"],
            "nuovi": ["monastero_casetta", "monastero_corpo", "monastero_muro", "monastero_piazza"]}


def tile_rank(tileset, obj, nuovi_order=()):
    """Chiave d'ordine delle tile di un tileset (vedi APPENDED); a parita'
    l'ordine alfabetico del catalogo."""
    if tileset == "nuovi":
        legacy = APPENDED["nuovi"]
        if obj in legacy:
            return (0, legacy.index(obj))
        return (1, list(nuovi_order).index(obj) if obj in nuovi_order else 0)
    lst = APPENDED.get(tileset, [])
    return (1, lst.index(obj)) if obj in lst else (0, 0)

ALLY_UNITS = ["ally_warrior", "ally_picchiere", "ally_arciere", "ally_cavaliere", "ally_omino",
              "ally_catapulta", "ally_ariete"]
ALLY_BUILDINGS = ["centro", "casa", "magazzino", "barn", "caserma", "stalla", "castello", "chiesa",
                  "torre", "campo", "mura_ori", "mura_vert", "porta_ori", "porta_vert",
                  "o_statua1_real", "palo_1", "flag_r", "flag_r2", "flag_b"]
ENEMY = ["enemy_house", "enemy_caserma", "enemy_stalla", "enemy_torre", "o_box1", "o_box2",
         "enemy_warrior", "enemy_picchiere", "enemy_arciere", "enemy_cavaliere", "enemy_ariete",
         "enemy_catapulta",
         # [§9.43] gli edifici nemici nuovi (nuovi.json, sprite *_b dell'originale)
         "enemy_centro", "enemy_chiesa", "enemy_castello", "enemy_magazzino", "enemy_mulino",
         # [§9.75] mura, porte e campo coltivato nemici
         "enemy_mura_ori", "enemy_mura_vert", "enemy_porta_ori", "enemy_porta_vert", "enemy_campo"]
NATURE = ["albero", "albero_fake", "graa11", "graa12", "graa13", "graa14", "graa15",
          "burst_erba1", "burst_grano1", "chiazzaparticellare", "aquila_01",
          "fiori_papaveri", "fiori_papaveri_erba", "fiori_gialli_erba", "fiori_prato"]
RESOURCES = ["miniera_oro", "pietra_grande", "pietr_piccolo"]
GROUND = ["strada_2", "strada_5", "strada_6", "strada_7", "strada_8",
          "traccia01", "traccia02", "traccia03", "traccia04", "erba_1", "prato1", "fiorame1"]
CITY_PROPS = ["o_colonna", "o_fontana", "o_statua1", "o_statua2", "o_statua3", "o_statua4"]
# le macchie d'erba, di spighe e di fili d'erba e le macchie fiorite
# (§9.37): oggetti senza sprite che spargono particelle (game/src/effects.js
# DECOR) in un'ellisse con questi semiassi; nel kit un'immagine
DECOR = {"burst_erba1": (500, 300), "burst_grano1": (500, 300), "chiazzaparticellare": (500, 300),
         "fiori_papaveri": (200, 125), "fiori_papaveri_erba": (200, 125), "fiori_gialli_erba": (200, 125),
         "fiori_prato": (200, 125)}


def category(name, info, nuovi_objects=()):
    """Tileset dell'oggetto, o None se non si piazza nelle room."""
    if name in ENEMY:  # [§9.43] anche gli edifici nemici di nuovi.json
        return "nemici"
    if name in nuovi_objects:
        return "nuovi"
    if name in ALLY_UNITS:
        return "unita"
    # ([§9.253] le fondamenta del giocatore: il campo nemico da seminare,
    # enemy_campo_fond (§9.237, kit: false), entrava fra gli edifici e
    # spostava di uno le tile dopo di lui nelle mappe gia' fatte)
    if name in ALLY_BUILDINGS or (re.fullmatch(r"\w+_fond", name) and not name.startswith("enemy_")):
        return "edifici"
    if name in ENEMY:
        return "nemici"
    if name in NATURE:
        return "natura"
    if name in RESOURCES or re.fullmatch(r"\w*ruin", name):
        return "risorse"
    if re.fullmatch(r"montagna_\d+|fiume_\d+|fiume_animazione|chiazza01", name):
        return "montagne_fiumi"
    if name in GROUND:
        return "terreno"
    if re.fullmatch(r"ocr_\w+", name) or name in CITY_PROPS:
        return "citta"
    return None


# Oggetti di regia piazzati nelle room dell'autore o utili da piazzare: i
# segnalini (sprite dell'editor nella cartella "segnalini") e i suggerimenti
# e dialoghi del tutorial. Il manager serve in ogni room.
# albero_debug (una istanza in match, senza comportamento nel porting) sta
# qui, con l'etichetta, e non fra gli alberi: la si sceglieva per sbaglio
# (§9.10)
REGIA = ["manager", "fog_controller", "aggr_assign", "def_assign", "directioner",
         "lvl1_surface_generato", "dialogo_statua", "hint_iniziale", "albero_debug"]


def regia_objects(objs):
    out = list(REGIA)
    out += sorted(n for n in objs if re.fullmatch(r"(hint_\w+|dialogo_\d+_\d+)", n))
    return [n for n in dict.fromkeys(out) if n in objs]


def layer_of(name, info, cat):
    """Livello in cui va l'oggetto quando si converte una room."""
    if cat == "regia":
        return "regia"
    if name in DECOR:
        return "erba e spighe"
    if cat == "montagne_fiumi" and name != "chiazza01":
        return "terreno"
    if name == "aquila_01":
        return "regia"
    d = info["depth"]
    unit = any(p in ("ally_unit", "enemy_unit") for p in info["parents"])
    if not unit and not isinstance(d, dict) and d > -100:  # (la piazza del monastero: -2)
        return "suolo"
    return "oggetti"


# ------------------------------------------------------------- geometria

def _rot(theta_deg, dx, dy):
    """La rotazione di GameMaker (image_angle, antioraria a schermo, y in
    basso): e' anche quella di Tiled con l'angolo cambiato di segno."""
    t = math.radians(theta_deg)
    c, s = math.cos(t), math.sin(t)
    return dx * c + dy * s, -dx * s + dy * c


def _offset(tile, w, h, fh, fv):
    """Vettore (locale, prima della rotazione) dall'origine dello sprite al
    punto di ancoraggio di Tiled, per un oggetto largo w e alto h."""
    W, H = tile["size"]
    ox, oy = tile["origin"]
    ax, ay = ALIGN[tile["align"]]
    dx = w * (ox / W + ax - 1) if fh else w * (ax - ox / W)
    dy = h * (oy / H + ay - 1) if fv else h * (ay - oy / H)
    return dx, dy


def to_tiled(tile, x, y, sx, sy, angle):
    """Istanza GameMaker -> (x, y, w, h, rotazione, flip_h, flip_v) di Tiled."""
    W, H = tile["size"]
    fh, fv = sx < 0, sy < 0
    w, h = abs(sx) * W, abs(sy) * H
    dx, dy = _offset(tile, w, h, fh, fv)
    rx, ry = _rot(angle, dx, dy)
    return x + rx, y + ry, w, h, -angle, fh, fv


def from_tiled(tile, x, y, w, h, rotation, fh, fv):
    """Oggetto di Tiled -> (x, y, xscale, yscale, image_angle) dell'istanza."""
    W, H = tile["size"]
    angle = -rotation
    dx, dy = _offset(tile, w, h, fh, fv)
    rx, ry = _rot(angle, dx, dy)
    return x - rx, y - ry, (-1 if fh else 1) * w / W, (-1 if fv else 1) * h / H, angle


# --------------------------------------------------------------- manifest

def load_manifest(kit_dir=KIT_DIR):
    p = os.path.join(kit_dir, "kit.json")
    if not os.path.exists(p):
        raise SystemExit("manca il kit:\n  %s\n\nGeneralo con:\n  python3 tools/11_tiled_kit.py\n" % p)
    return json.load(open(p, encoding="utf-8"))


def num(v):
    """Numero compatto per il file (niente 1.0000000001 di troppo)."""
    r = round(v, 4)
    return str(int(r)) if r == int(r) else repr(r)


def room_json(name):
    return json.load(open(os.path.join(DATA_DIR, "rooms", name + ".json"), encoding="utf-8"))


def indent(elem):
    ET.indent(elem, space=" ")
    return elem
