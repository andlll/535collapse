// [§9.297, richiesta dell'autore] Gli effetti della fine della partita,
// sopra la scena sfocata (endgame.js, overlay): "una cosa abbastanza
// concettuale alla Age of Empires con una sorta di glifo ... con
// effettistica applicata da te, va bene un glow o una cosa del genere. per
// la sconfitta ... fiamme rosse o molto scure, cerchiamo di sincronizzare gli
// effetti grafici con gli strumenti degli sfx". La sconfitta: il glifo
// animato dell'autore (la bandiera strappata col corvo, glifo_sconfitta, 32
// fotogrammi da 60 ms) compare con la scritta, rovente, e si raffredda fino
// a una sagoma scura, davanti a un alone rosso; dietro, un fuoco rosso cupo
// che sale dal fondo dello schermo e da sotto il glifo, col fumo scuro, e
// le faville.
// [§9.298, richiesta dell'autore] La vittoria, col glifo dell'autore (la
// spada nella corona d'alloro, glifo_vittoria, 36 fotogrammi da 80 ms):
// "tieni tonalità sul giallo/bianco per gli effetti particellari, tipo
// irradiamento luminoso". Tre bagliori sui tre squilli dove comparira' il
// glifo; il glifo sull'accordo, col lampo, un'onda di luce e le scintille;
// dietro, raggi d'oro e di luce bianca che girano piano e granelli di luce
// che salgono; dal bianco caldo all'oro. VICTORY_FX, light, drawLight.
//
// A tempo col suono: tools/18_audio.py scrive nel manifest l'inviluppo del
// suono ("envelope": il volume per banda, 30 valori al secondo, e i colpi);
// qui il fuoco segue il volume (tutto), l'alone pulsa coi bassi, le faville
// scoppiano sui colpi degli acuti e il glifo compare sul primo colpo dopo
// FX.appearFrom s. Il tempo e' quello del suono (audio.js endingTime); senza
// audio (le prove, i browser muti) quello dei passi della partita.
//
// Solo disegno: lo stato (particelle, numeri a caso) non e' della partita
// (niente vrand, niente variabili dell'istanza: l'impronta non cambia).

import { audio } from "./audio.js";
import { dsin, dcos } from "./dmath.js";

// i colori si scrivono come si leggono (0xRRGGBB); il motore li vuole come
// GameMaker, blu in alto (0xBBGGRR)
const rgb = (h) => ((h & 255) << 16) | (h & 0xff00) | ((h >> 16) & 255);

export const DEFEAT_FX = {
  glyph: "glifo_sconfitta", halo: "glifo_sconfitta_alone",
  frameMs: 60,            // un fotogramma del glifo (la GIF: 60 ms)
  size: 300,              // px (CSS) del glifo, al piu' (e al piu' 0,34 dell'altezza)
  appearFrom: 0.6,        // s: il glifo compare sul primo colpo da qui (0,77 s: un colpo degli acuti)
  appearIn: 0.45,         // s della sua dissolvenza in entrata (e del suo assestarsi da 1,12 a 1)
  coolUntil: 3.1,         // s: fin qui si raffredda, da rovente a scuro (il suono cala a 3,1 s)
  hot: rgb(0xff6a2a), cold: rgb(0x170707),
  haloColour: rgb(0xc8181a),
  rest: 0.32,             // quanto resta acceso il fuoco a suono finito (la schermata resta)
  flames: 45,             // fiamme al secondo, al pieno (§9.315: erano 120)
  bed: 40,                // fiamme al secondo del fuoco in fondo allo schermo, al pieno (erano 110)
  embers: 6,              // faville a ogni colpo degli acuti (erano 16)
  // [§9.315, richiesta dell'autore: "troppo tamarre, lasciamole molto molto
  // leggere"] quanto si vedono gli effetti attorno al glifo (fiamme, fumo,
  // calore, alone, lampo, faville): una frazione di prima. Il glifo no
  power: 0.35,
};

// [§9.298] La vittoria: luce gialla e bianca che irradia dal glifo (la spada
// nella corona d'alloro). Il suono: tre squilli (colpi dei medi a 0,2, 0,4
// e 0,57 s), l'accordo pieno dal colpo degli acuti di 0,77 s, tre colpi dei
// bassi (1,2, 1,47, 1,83 s), poi cala fino a ~5,5 s.
export const VICTORY_FX = {
  glyph: "glifo_vittoria", halo: "glifo_vittoria_alone",
  frameMs: 80,            // un fotogramma del glifo (la GIF: 80 ms)
  size: 300,
  frac: 0.3,              // al piu' 0,3 dell'altezza (§9.299: sotto ci sono anche i pulsanti)
  appearFrom: 0.6,        // il glifo compare sul colpo di 0,77 s (l'accordo)
  appearIn: 0.45,
  coolUntil: 2.2,         // s: fin qui passa dal bianco caldo all'oro
  hot: rgb(0xffe7a6), cold: rgb(0xd29a1e),
  haloColour: rgb(0xffcf4a),
  rest: 0.4,              // quanto restano accesi i raggi a suono finito
  rays: 12,               // raggi attorno al glifo (§9.315: erano 20)
  motes: 12,              // granelli di luce al secondo, al pieno (erano 34)
  sparks: 10,             // scintille quando compare il glifo (meta' sui bassi; erano 30)
  // [§9.315] come DEFEAT_FX.power: raggi, alone, bagliori, onde, scintille,
  // granelli e lampo una frazione di prima, raggi e onde piu' corti
  power: 0.3,
  reach: 0.7,
};
const FX = { sconfitta: DEFEAT_FX, vittoria: VICTORY_FX };

const ease = (x) => { const k = Math.max(0, Math.min(1, x)); return 1 - (1 - k) * (1 - k) * (1 - k); };
const lerp = (a, b, t) => a + (b - a) * t;
function mix(c0, c1, t) {
  const k = Math.max(0, Math.min(1, t));
  const ch = (s) => Math.round(lerp((c0 >> s) & 255, (c1 >> s) & 255, k)) << s;
  return ch(16) | ch(8) | ch(0);
}
// numeri a caso dell'effetto (mulberry32): non quelli della partita
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Il valore 0-1 della banda `band` dell'inviluppo al secondo t (fra due
// valori, lineare); 0 senza inviluppo o dopo la fine
export function envAt(env, band, t) {
  const v = env && env[band];
  if (!v || !(t >= 0)) return 0;
  const x = t * env.fps, k = Math.floor(x);
  if (k >= v.length - 1) return k === v.length - 1 ? v[k] / 100 : 0;
  return lerp(v[k], v[k + 1], x - k) / 100;
}

// Il momento in cui compare il glifo: il primo colpo (di qualunque banda)
// da `from` s, entro un secondo; se no `from`
export function appearAt(env, from) {
  const hits = env && env.colpi ? Object.values(env.colpi).flat().filter((t) => t >= from && t <= from + 1) : [];
  return hits.length ? Math.min(...hits) : from;
}

// I colpi di `band` in (t0, t1]
function hitsIn(env, band, t0, t1) {
  const h = env && env.colpi && env.colpi[band];
  return h ? h.filter((t) => t > t0 && t <= t1) : [];
}

export class EndFx {
  constructor(kind, seed = 535) {
    this.kind = kind;
    this.fx = FX[kind] || DEFEAT_FX;
    this.env = audio.envelope(kind) || null;
    this.appear = appearAt(this.env, this.fx.appearFrom);
    this.rand = rng(seed);
    this.parts = [];       // { x, y, vx, vy, age, life, size, kind }
    this.t = null;         // l'ultimo istante (s) a cui si e' arrivati
    this.acc = { flames: 0, bed: 0 };
  }

  // quanto e' acceso il fuoco al secondo t: il volume del suono, poi `rest`
  level(t) {
    const v = envAt(this.env, "tutto", t);
    const end = this.env ? this.env.tutto.length / this.env.fps : 0;
    // senza inviluppo (o a suono finito) il fuoco resta a `rest`; all'inizio sale con la sfocatura
    return Math.max(this.fx.rest * ease(t / 1.2), t < end ? v : 0);
  }

  // il glifo: { k (0-1, quanto e' comparso), scale, colour }
  glyphAt(t) {
    const f = this.fx, k = ease((t - this.appear) / f.appearIn);
    const cool = (t - this.appear) / Math.max(0.1, f.coolUntil - this.appear);
    return { k, scale: lerp(1.12, 1, k), colour: mix(f.hot, f.cold, ease(cool)) };
  }

  // Avanza le particelle fino al secondo t; L: la disposizione (draw)
  update(t, L) {
    if (this.t === null) this.t = Math.max(0, t - 1 / 60);
    let dt = t - this.t;
    if (dt <= 0) return;
    if (dt > 0.1) { this.t = t - 0.1; dt = 0.1; } // (dopo una pausa: niente valanga di particelle)
    if (this.fx === VICTORY_FX) this.light(t, dt, L);
    else this.fire(t, dt, L);
    for (const p of this.parts) {
      p.age += dt;
      if (p.kind === "ember") { p.vy += 40 * dt; p.vx *= 1 - 0.8 * dt; p.vy *= 1 - 0.8 * dt; p.vy -= 60 * dt; p.x += dsin(p.age * 5 + p.spin) * 12 * dt; }
      else if (p.kind === "spark") { p.vx *= 1 - 2.2 * dt; p.vy *= 1 - 2.2 * dt; p.vy += 25 * dt; }
      else if (p.kind === "mote") p.x += dsin(p.age * 1.3 + p.spin) * 8 * dt;
      else if (p.kind !== "ring" && p.kind !== "glint") p.x += dsin(p.age * 3 + p.spin) * 10 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    this.parts = this.parts.filter((p) => p.age < p.life);
    this.t = t;
  }

  // la sconfitta: fiamme, fumo, faville (§9.297)
  fire(t, dt, L) {
    const R = this.rand, f = this.fx, lv = this.level(t), g = this.glyphAt(t);
    // le fiamme dietro il glifo (dalla sua base, larghe quanto lui) e il
    // fuoco in fondo allo schermo
    this.acc.flames += f.flames * lv * dt * (0.25 + 0.75 * g.k);
    this.acc.bed += f.bed * lv * dt;
    while (this.acc.flames >= 1) {
      this.acc.flames--;
      const u = (R() + R() + R()) / 3 - 0.5;
      this.parts.push({ kind: "flame", x: L.gx + u * L.gw * 1.1, y: L.gBase + R() * 14, vx: (R() - 0.5) * 18, vy: -(70 + R() * 90) * L.k,
                        age: 0, life: 0.7 + R() * 0.8, size: (0.5 + R() * 0.6) * L.k, spin: R() * 360 });
      if (R() < 0.35) this.parts.push({ kind: "smoke", x: L.gx + u * L.gw, y: L.gBase - R() * 30, vx: (R() - 0.5) * 14, vy: -(40 + R() * 40) * L.k,
                                         age: 0, life: 1.6 + R() * 1.2, size: (1.6 + R() * 1.4) * L.k, spin: R() * 360 });
    }
    while (this.acc.bed >= 1) {
      this.acc.bed--;
      this.parts.push({ kind: "flame", x: R() * L.vw, y: L.vh + 10 + R() * 20, vx: (R() - 0.5) * 20, vy: -(80 + R() * 120) * L.k,
                        age: 0, life: 0.9 + R() * 1.0, size: (0.8 + R() * 0.9) * L.k, spin: R() * 360 });
    }
    // le faville: sui colpi degli acuti (dopo la fine del suono, ogni tanto)
    let bursts = hitsIn(this.env, "alto", this.t, t).length;
    const end = this.env ? this.env.tutto.length / this.env.fps : 0;
    if (t > end && R() < dt * 0.6) bursts++;
    for (let b = 0; b < bursts; b++) {
      for (let k = 0; k < f.embers; k++) {
        const a = -Math.PI / 2 + (R() - 0.5) * 1.6, sp = (120 + R() * 220) * L.k;
        this.parts.push({ kind: "ember", x: L.gx + (R() - 0.5) * L.gw * 0.9, y: L.gBase - R() * L.gh * 0.3, vx: dcos(a) * sp, vy: dsin(a) * sp,
                          age: 0, life: 1.2 + R() * 1.6, size: (0.1 + R() * 0.12) * L.k, spin: R() * 6.28 });
      }
    }
  }

  // [§9.298] la vittoria: i bagliori dei tre squilli dove comparira' il
  // glifo, l'onda di luce e le scintille quando compare e sui colpi dei
  // bassi, i granelli di luce che salgono
  light(t, dt, L) {
    const R = this.rand, f = this.fx, t0 = t - dt, lv = this.level(t);
    for (const h of hitsIn(this.env, "medio", t0, t)) {
      if (h >= this.appear) continue;
      const n = (this.glints = (this.glints || 0) + 1); // ogni squillo un po' piu' grande
      this.parts.push({ kind: "glint", x: L.gx, y: L.gy, vx: 0, vy: 0, age: 0, life: 0.5, size: (0.6 + 0.35 * n) * L.k, spin: n });
    }
    const burst = (n, ring) => {
      this.parts.push({ kind: "ring", x: L.gx, y: L.gy, vx: 0, vy: 0, age: 0, life: 1.1, size: ring * L.k, spin: 0 });
      for (let k = 0; k < n; k++) {
        const a = R() * Math.PI * 2, sp = (180 + R() * 320) * L.k, r0 = L.size * 0.25 * R();
        this.parts.push({ kind: "spark", x: L.gx + dcos(a) * r0, y: L.gy + dsin(a) * r0, vx: dcos(a) * sp, vy: dsin(a) * sp,
                          age: 0, life: 0.8 + R() * 0.9, size: (0.12 + R() * 0.12) * L.k, spin: -a * 180 / Math.PI });
      }
    };
    if (t0 < this.appear && t >= this.appear) burst(f.sparks, 1);
    for (const h of hitsIn(this.env, "basso", t0, t)) if (h > this.appear) burst(f.sparks >> 1, 0.7);
    // i granelli: da tutto lo schermo e attorno al glifo, salgono piano
    this.acc.motes = (this.acc.motes || 0) + f.motes * (0.35 + 0.65 * lv) * dt;
    while (this.acc.motes >= 1) {
      this.acc.motes--;
      const near = R() < 0.4, a = R() * Math.PI * 2, r = L.size * (0.3 + 0.5 * R());
      this.parts.push({ kind: "mote", x: near ? L.gx + dcos(a) * r : R() * L.vw, y: near ? L.gy + dsin(a) * r : L.vh * (0.35 + 0.7 * R()),
                        vx: (R() - 0.5) * 10, vy: -(18 + R() * 34) * L.k, age: 0, life: 2.5 + R() * 2.5,
                        size: (0.07 + R() * 0.12) * L.k, spin: R() * 6.28 });
    }
  }

  // La disposizione: il glifo (centro, misura) nello schermo vw x vh, con
  // la sua parte alta a `top`
  static layout(vw, vh, top, fx = DEFEAT_FX) {
    if (typeof fx === "string") fx = FX[fx] || DEFEAT_FX;
    const size = Math.min(fx.size, vh * (fx.frac || 0.34)), k = size / 300;
    return { vw, vh, k, size, gx: vw / 2, gy: top + size / 2, gw: size * 0.84, gh: size * 0.84, gBase: top + size * 0.9 };
  }

  // Dietro i testi: fumo, fiamme, alone, glifo
  draw(d, t, L) {
    if (this.fx === VICTORY_FX) return this.drawLight(d, t, L);
    const f = this.fx, g = this.glyphAt(t), lv = this.level(t), pw = f.power ?? 1;
    // il fumo scuro (sopra il velo, sotto le fiamme)
    d.setBlend("normal");
    for (const p of this.parts) {
      if (p.kind !== "smoke") continue;
      const u = p.age / p.life, a = dsin(Math.PI * u) * 0.32 * pw;
      d.spriteExt("fx_morbida", 0, p.x, p.y, p.size * (0.8 + u), p.size * (0.8 + u), 0, rgb(0x120404), a);
    }
    // il calore: bagliori rossi larghi in fondo allo schermo e sotto il
    // glifo, che legano le fiamme fra loro
    d.setBlend("add");
    for (let k = 0; k < 9; k++) {
      const fl = 0.75 + 0.25 * dsin(t * 5 + k * 1.7);
      d.spriteExt("fx_morbida", 0, (k + 0.5) * L.vw / 9, L.vh + 10 * L.k, L.vw / 9 / 64 * 2.8, 4.5 * L.k, 0, rgb(0x7a0c06), lv * 0.55 * fl * pw);
    }
    d.spriteExt("fx_morbida", 0, L.gx, L.gBase - L.size * 0.1, L.gw / 64 * 1.7, L.size / 64 * 1.1, 0, rgb(0x8a1008), lv * 0.5 * (0.25 + 0.75 * g.k) * pw);
    // le fiamme: rosso arancio che si spegne nel rosso cupo, additive
    for (const p of this.parts) {
      if (p.kind !== "flame") continue;
      const u = p.age / p.life, a = Math.min(1, u * 6) * (1 - u) * 0.55 * pw;
      const col = u < 0.35 ? mix(rgb(0xff5420), rgb(0xc0180c), u / 0.35) : mix(rgb(0xc0180c), rgb(0x3a0000), (u - 0.35) / 0.65);
      const s = p.size * (1 - 0.45 * u);
      d.spriteExt("fx_lingua", 0, p.x, p.y, s * 1.1, s * (0.8 + 0.5 * u), dsin(p.age * 7 + p.spin) * 9, col, a);
    }
    // l'alone dietro il glifo: pulsa coi bassi
    if (g.k > 0) {
      const bass = envAt(this.env, "basso", t), flash = Math.max(0, 1 - (t - this.appear) / 0.5);
      const a = g.k * (0.28 + 0.5 * bass * lv + 0.6 * flash) * pw;
      const sc = (L.size / 512) * 2; // l'alone e' a meta' risoluzione
      d.spriteExt(f.halo, 0, L.gx, L.gy, sc * 1.05, sc * 1.05, 0, f.haloColour, Math.min(1, a));
      d.spriteExt(f.halo, 0, L.gx, L.gy, sc * 1.5, sc * 1.5, 0, rgb(0x7a0a0a), Math.min(1, a * 0.6));
      if (flash > 0) d.spriteExt("fx_morbida", 0, L.gx, L.gy, L.size / 26, L.size / 26, 0, rgb(0xff7a3a), flash * 0.55 * pw);
    }
    // le faville
    for (const p of this.parts) {
      if (p.kind !== "ember") continue;
      const u = p.age / p.life, a = (1 - u) * (0.6 + 0.4 * dsin(p.age * 22 + p.spin * 9));
      d.spriteExt("fx_morbida", 0, p.x, p.y, p.size, p.size, 0, mix(rgb(0xffc060), rgb(0xff3010), u), Math.max(0, a) * pw);
    }
    d.setBlend("normal");
    // il glifo, rovente che si raffredda; la bandiera sventola (la GIF)
    if (g.k > 0) {
      const n = Math.floor(Math.max(0, t) * 1000 / f.frameMs);
      const sc = (L.size / 512) * g.scale;
      d.spriteExt(f.glyph, n, L.gx, L.gy, sc, sc, 0, g.colour, g.k);
      // il riflesso caldo sul glifo appena comparso
      const hot = Math.max(0, 1 - (t - this.appear) / 1.2) * g.k;
      if (hot > 0) { d.setBlend("add"); d.spriteExt(f.glyph, n, L.gx, L.gy, sc, sc, 0, rgb(0xff4a10), hot * 0.6 * pw); d.setBlend("normal"); }
    }
  }

  // [§9.298] La vittoria, sopra il velo bianco: i raggi che girano piano
  // dietro il glifo (oro, e un filo bianco al centro), l'alone che pulsa
  // coi bassi, il lampo e l'onda di luce, le scintille, i granelli; il
  // glifo dal bianco caldo all'oro, con un'ombra leggera che lo stacca dal
  // fondo chiaro
  drawLight(d, t, L) {
    const f = this.fx, g = this.glyphAt(t), lv = this.level(t), pw = f.power ?? 1, reach = f.reach ?? 1;
    const since = t - this.appear;
    // i colpi dei bassi: un guizzo che si spegne in 0,3 s
    let kick = 0;
    for (const h of (this.env && this.env.colpi && this.env.colpi.basso) || []) {
      if (h > this.appear && t >= h) kick = Math.max(kick, 1 - (t - h) / 0.3);
    }
    const flash = since >= 0 ? Math.max(0, 1 - since / 0.6) : 0;
    // la luce calda dietro il glifo
    const glow = g.k * (0.45 + 0.35 * lv) + 0.3 * flash;
    d.setBlend("normal");
    d.spriteExt("fx_morbida", 0, L.gx, L.gy, L.size / 22, L.size / 22, 0, rgb(0xffd257), Math.min(1, glow * 0.55) * pw);
    // i raggi
    if (g.k > 0) {
      const n = f.rays, inten = g.k * (0.55 + 0.45 * lv + 0.5 * kick + 0.8 * flash);
      for (let i = 0; i < n; i++) {
        const h = ((i * 7919) % 101) / 101; // un numero fisso per raggio
        const ang = i * 360 / n + t * 5 + h * 6;
        const len = L.size * reach * (0.75 + 0.55 * h + 0.18 * dsin(t * 1.4 + i * 2.1)) * (0.8 + 0.2 * g.k + 0.25 * flash);
        const wide = (i % 2 ? 1.3 : 2.1) * L.k;
        d.spriteExt("fx_raggio", 0, L.gx, L.gy, wide, len / 256, ang, rgb(0xf3b52c), Math.min(1, inten * 0.42) * pw);
      }
      d.setBlend("add");
      for (let i = 0; i < n; i++) {
        const h = ((i * 7919) % 101) / 101;
        const ang = i * 360 / n + t * 5 + h * 6;
        const len = L.size * reach * (0.6 + 0.45 * h + 0.15 * dsin(t * 1.4 + i * 2.1)) * (0.8 + 0.2 * g.k + 0.25 * flash);
        d.spriteExt("fx_raggio", 0, L.gx, L.gy, 0.7 * L.k, len / 256, ang, rgb(0xfff2c8), Math.min(1, inten * 0.5) * pw);
      }
    }
    d.setBlend("add");
    // i bagliori dei tre squilli
    for (const p of this.parts) {
      if (p.kind !== "glint") continue;
      const u = p.age / p.life, a = (1 - u) * (1 - u) * pw;
      d.spriteExt("fx_morbida", 0, p.x, p.y, p.size * 2.4, p.size * 2.4, 0, rgb(0xffd77a), a * 0.8);
      d.spriteExt("fx_raggio", 0, p.x, p.y, 0.8 * p.size, p.size * 0.9 * (1 + u), 0, rgb(0xffffff), a);
      d.spriteExt("fx_raggio", 0, p.x, p.y, 0.8 * p.size, p.size * 0.9 * (1 + u), 180, rgb(0xffffff), a);
      d.spriteExt("fx_raggio", 0, p.x, p.y, 0.8 * p.size, p.size * 0.6 * (1 + u), 90, rgb(0xffffff), a);
      d.spriteExt("fx_raggio", 0, p.x, p.y, 0.8 * p.size, p.size * 0.6 * (1 + u), 270, rgb(0xffffff), a);
    }
    // l'alone: pulsa coi bassi
    if (g.k > 0) {
      const bass = envAt(this.env, "basso", t);
      const a = g.k * (0.35 + 0.35 * bass * lv + 0.5 * kick + 0.4 * flash) * pw;
      const sc = (L.size / 512) * 2;
      d.spriteExt(f.halo, 0, L.gx, L.gy, sc * 1.06, sc * 1.06, 0, f.haloColour, Math.min(1, a));
      d.spriteExt(f.halo, 0, L.gx, L.gy, sc * 1.4, sc * 1.4, 0, rgb(0xb8820e), Math.min(1, a * 0.5));
    }
    // le onde di luce
    for (const p of this.parts) {
      if (p.kind !== "ring") continue;
      const u = p.age / p.life, r = L.size * (0.35 + 1.4 * reach * ease(u)) * p.size;
      d.spriteExt("fx_anello", 0, p.x, p.y, r / 54, r / 54, 0, rgb(0xffe08a), (1 - u) * 0.9 * pw);
    }
    // le scintille (allungate nella direzione in cui vanno) e i granelli
    for (const p of this.parts) {
      if (p.kind === "spark") {
        const u = p.age / p.life, a = (1 - u) * (0.7 + 0.3 * dsin(p.age * 30 + p.spin));
        d.spriteExt("fx_morbida", 0, p.x, p.y, p.size * (2.6 - 1.6 * u), p.size * 0.7, p.spin, mix(rgb(0xffffff), rgb(0xffb52a), u), Math.max(0, a) * pw);
      } else if (p.kind === "mote") {
        const u = p.age / p.life, a = dsin(Math.PI * u) * (0.55 + 0.45 * dsin(p.age * 4 + p.spin * 7));
        d.spriteExt("fx_morbida", 0, p.x, p.y, p.size, p.size, 0, mix(rgb(0xfff6d6), rgb(0xffc23a), p.spin / 6.28), Math.max(0, a) * 0.9 * pw);
      }
    }
    // il lampo quando compare
    if (flash > 0) d.spriteExt("fx_morbida", 0, L.gx, L.gy, L.size / 24, L.size / 24, 0, rgb(0xfff4d8), flash * flash * 0.6 * pw);
    d.setBlend("normal");
    // il glifo: un'ombra leggera, poi il glifo dal bianco caldo all'oro, e
    // il suo riflesso (quando compare e sui bassi)
    if (g.k > 0) {
      const n = Math.floor(Math.max(0, t) * 1000 / f.frameMs);
      const sc = (L.size / 512) * g.scale;
      d.spriteExt(f.glyph, n, L.gx, L.gy + 3 * L.k, sc * 1.01, sc * 1.01, 0, rgb(0x4a3005), g.k * 0.45);
      d.spriteExt(f.glyph, n, L.gx, L.gy, sc, sc, 0, g.colour, g.k);
      const shine = Math.max(0, 1 - since / 0.8) * 0.5 + kick * 0.35;
      if (shine > 0) { d.setBlend("add"); d.spriteExt(f.glyph, n, L.gx, L.gy, sc, sc, 0, rgb(0xfff0c0), Math.min(1, shine) * g.k * pw); d.setBlend("normal"); }
    }
  }
}
