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
  flames: 120,            // fiamme al secondo, al pieno
  bed: 110,               // fiamme al secondo del fuoco in fondo allo schermo, al pieno
  embers: 16,             // faville a ogni colpo degli acuti
};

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
    this.fx = DEFEAT_FX;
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
    for (const p of this.parts) {
      p.age += dt;
      if (p.kind === "ember") { p.vy += 40 * dt; p.vx *= 1 - 0.8 * dt; p.vy *= 1 - 0.8 * dt; p.vy -= 60 * dt; p.x += dsin(p.age * 5 + p.spin) * 12 * dt; }
      else p.x += dsin(p.age * 3 + p.spin) * 10 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    this.parts = this.parts.filter((p) => p.age < p.life);
    this.t = t;
  }

  // La disposizione: il glifo (centro, misura) nello schermo vw x vh, con
  // la sua parte alta a `top`
  static layout(vw, vh, top, fx = DEFEAT_FX) {
    const size = Math.min(fx.size, vh * 0.34), k = size / 300;
    return { vw, vh, k, size, gx: vw / 2, gy: top + size / 2, gw: size * 0.84, gh: size * 0.84, gBase: top + size * 0.9 };
  }

  // Dietro i testi: fumo, fiamme, alone, glifo
  draw(d, t, L) {
    const f = this.fx, g = this.glyphAt(t), lv = this.level(t);
    // il fumo scuro (sopra il velo, sotto le fiamme)
    d.setBlend("normal");
    for (const p of this.parts) {
      if (p.kind !== "smoke") continue;
      const u = p.age / p.life, a = dsin(Math.PI * u) * 0.32;
      d.spriteExt("fx_morbida", 0, p.x, p.y, p.size * (0.8 + u), p.size * (0.8 + u), 0, rgb(0x120404), a);
    }
    // il calore: bagliori rossi larghi in fondo allo schermo e sotto il
    // glifo, che legano le fiamme fra loro
    d.setBlend("add");
    for (let k = 0; k < 9; k++) {
      const fl = 0.75 + 0.25 * dsin(t * 5 + k * 1.7);
      d.spriteExt("fx_morbida", 0, (k + 0.5) * L.vw / 9, L.vh + 10 * L.k, L.vw / 9 / 64 * 2.8, 4.5 * L.k, 0, rgb(0x7a0c06), lv * 0.55 * fl);
    }
    d.spriteExt("fx_morbida", 0, L.gx, L.gBase - L.size * 0.1, L.gw / 64 * 1.7, L.size / 64 * 1.1, 0, rgb(0x8a1008), lv * 0.5 * (0.25 + 0.75 * g.k));
    // le fiamme: rosso arancio che si spegne nel rosso cupo, additive
    for (const p of this.parts) {
      if (p.kind !== "flame") continue;
      const u = p.age / p.life, a = Math.min(1, u * 6) * (1 - u) * 0.55;
      const col = u < 0.35 ? mix(rgb(0xff5420), rgb(0xc0180c), u / 0.35) : mix(rgb(0xc0180c), rgb(0x3a0000), (u - 0.35) / 0.65);
      const s = p.size * (1 - 0.45 * u);
      d.spriteExt("fx_lingua", 0, p.x, p.y, s * 1.1, s * (0.8 + 0.5 * u), dsin(p.age * 7 + p.spin) * 9, col, a);
    }
    // l'alone dietro il glifo: pulsa coi bassi
    if (g.k > 0) {
      const bass = envAt(this.env, "basso", t), flash = Math.max(0, 1 - (t - this.appear) / 0.5);
      const a = g.k * (0.28 + 0.5 * bass * lv + 0.6 * flash);
      const sc = (L.size / 512) * 2; // l'alone e' a meta' risoluzione
      d.spriteExt(f.halo, 0, L.gx, L.gy, sc * 1.05, sc * 1.05, 0, f.haloColour, Math.min(1, a));
      d.spriteExt(f.halo, 0, L.gx, L.gy, sc * 1.5, sc * 1.5, 0, rgb(0x7a0a0a), Math.min(1, a * 0.6));
      if (flash > 0) d.spriteExt("fx_morbida", 0, L.gx, L.gy, L.size / 26, L.size / 26, 0, rgb(0xff7a3a), flash * 0.55);
    }
    // le faville
    for (const p of this.parts) {
      if (p.kind !== "ember") continue;
      const u = p.age / p.life, a = (1 - u) * (0.6 + 0.4 * dsin(p.age * 22 + p.spin * 9));
      d.spriteExt("fx_morbida", 0, p.x, p.y, p.size, p.size, 0, mix(rgb(0xffc060), rgb(0xff3010), u), Math.max(0, a));
    }
    d.setBlend("normal");
    // il glifo, rovente che si raffredda; la bandiera sventola (la GIF)
    if (g.k > 0) {
      const n = Math.floor(Math.max(0, t) * 1000 / f.frameMs);
      const sc = (L.size / 512) * g.scale;
      d.spriteExt(f.glyph, n, L.gx, L.gy, sc, sc, 0, g.colour, g.k);
      // il riflesso caldo sul glifo appena comparso
      const hot = Math.max(0, 1 - (t - this.appear) / 1.2) * g.k;
      if (hot > 0) { d.setBlend("add"); d.spriteExt(f.glyph, n, L.gx, L.gy, sc, sc, 0, rgb(0xff4a10), hot * 0.6); d.setBlend("normal"); }
    }
  }
}
