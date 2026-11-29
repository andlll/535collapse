// [§9.245, richiesta dell'autore] I ponti modulari: "i ponti sarebbe bello
// farli modulari in base alla larghezza del fiume [...] in modo che si
// aggiungano piu' moduli centrali (oltre alle due rampe perimetrali
// mandatorie) all'aumentare della larghezza del fiume".
//
// Un ponte e' una fila di pezzi (istanze della mappa): la rampa d'ingresso
// (s, in basso a sinistra: sale), n moduli centrali (c) e la rampa d'uscita
// (e, in alto a destra: scende). Come i ponti dipinti (§9.100) i pezzi sono
// cotti nel suolo sopra i fiumi (ground.js: chi ci passa sopra ci sta sopra)
// e ognuno crea la sua ringhiera di destra (rivers.js BRIDGE_RAILS: <pezzo>_bala,
// a fette, con la depth del suo piede colonna per colonna): ringhiera >
// personaggio > pezzo. La ringhiera di sinistra e' nel pezzo.
//
// Le collisioni: si cammina solo sulla parte centrale del piano (walk: il
// piano senza le fasce delle due ringhiere; li' l'acqua non c'e',
// rivers.js riverCells); il resto del disegno del pezzo (cells: le ringhiere,
// le facce di lato, gli archi) e' ostacolo (modCells, come l'acqua).
//
// I numeri dei pezzi: px dall'origine dello sprite, l'angolo davanti a
// sinistra del piano (B); L, T, R gli altri angoli (L dietro a sinistra, T
// dietro a destra, R davanti a destra: la ringhiera di dietro va da L a T,
// quella davanti da B a R). Gli angoli misurati a mano sui disegni (per la
// parte percorribile; [§9.248] gli attacchi fra i pezzi, joins, dalle linee
// nere e dalle ringhiere: tools/23_ponti.py); cells
// (la sagoma del disegno a celle di 8 px, per riga: [riga, da, a, ...]) da
// tools/23_ponti.py.
import { dhypot } from "./dmath.js"; // §9.152
import { PAINTED_BRIDGES, BRIDGE_RAILS, ISO } from "./rivers.js";

const P = (L, T, R, cells, ends) => ({ L, T, R, B: [0, 0], cells, ends });
export const MOD_STYLES = {
  m1: {
    item: "ponte_m1",
    joins: { sc: [136.8, -135.0], cc: [171.2, -100.2], ce: [174.4, -97.0] }, // §9.248
    s: { obj: "ponte_m1_s", ...P([-163, -96], [-32, -226], [131, -130],
      [[-32,-5,-3],[-31,-6,-4],[-30,-7,-3],[-29,-8,-3],[-28,-9,-1],[-27,-10,0],[-26,-11,2],[-25,-12,4],[-24,-13,6],[-23,-14,7],[-22,-15,9],[-21,-16,11],[-20,-17,13,16,18],[-19,-18,14,15,17],[-18,-19,17],[-17,-20,18],[-16,-22,18],[-15,-22,18],[-14,-21,17],[-13,-21,17],[-12,-21,17],[-11,-19,17],[-10,-17,18],[-9,-16,17],[-8,-14,15],[-7,-12,13],[-6,-10,11],[-5,-9,10],[-4,-7,7],[-3,-6,6],[-2,-4,4],[-1,-2,2],[0,-1,1]], "LB") },
    c: { obj: "ponte_m1_c", ...P([-163, -95], [-2, -197], [161, -102],
      [[-28,-1,1],[-27,-2,1],[-26,-4,-1],[-25,-6,-2,-1,1],[-24,-7,3],[-23,-9,-5,-4,4],[-22,-11,-8,-7,6],[-21,-12,-9,-8,8],[-20,-14,9],[-19,-16,-12,-11,11],[-18,-18,13],[-17,-19,-16,-15,14],[-16,-22,16,20,22],[-15,-22,-19,-18,18,19,22],[-14,-22,20],[-13,-22,22],[-12,-22,22],[-11,-22,22],[-10,-22,22],[-9,-22,22],[-8,-22,22],[-7,-22,22],[-6,-22,22],[-5,-21,21],[-4,-20,20],[-3,-18,18],[-2,-16,16],[-1,-15,15],[0,-13,13],[1,-11,11],[2,-9,10],[3,-8,8],[4,-6,6],[5,-4,5],[6,-3,3],[7,-1,1]], null) },
    e: { obj: "ponte_m1_e", ...P([-166, -95], [-31, -111], [135, -16],
      [[-18,-8,-4],[-17,-16,-4],[-16,-22,-7,-6,-3],[-15,-22,-14,-13,-12,-10,-8,-7,-3],[-14,-22,-19,-17,-16,-14,-2],[-13,-22,-1],[-12,-22,1],[-11,-22,3],[-10,-22,5],[-9,-22,7],[-8,-22,8],[-7,-22,10],[-6,-22,12,14,17],[-5,-21,17],[-4,-19,18],[-3,-18,18],[-2,-16,16],[-1,-14,15],[0,-13,13],[1,-11,11],[2,-9,10],[3,-8,8],[4,-6,6],[5,-4,5],[6,-2,3],[7,-1,2]], "TR") },
  },
  // [§9.247] il secondo angolo, 30 gradi piu' ripido (disegni da un foglio
  // diviso, §9.246): stessi pezzi, stesse regole
  m1b: {
    item: "ponte_m1",
    joins: { sc: [51.1, -160.7], cc: [61.6, -136.3], ce: [58.3, -134.3] }, // §9.248
    s: { obj: "ponte_m1b_s", ...P([-225, -30], [-175, -192], [34, -160],
      [[-28,-23,-22],[-27,-23,-22],[-26,-24,-22],[-25,-24,-22],[-24,-24,-16],[-23,-25,-10,5,7],[-22,-25,-3,5,7],[-21,-25,4,5,7],[-20,-25,7],[-19,-26,7],[-18,-26,7],[-17,-26,7],[-16,-27,7],[-15,-27,10],[-14,-27,9],[-13,-27,9],[-12,-28,8],[-11,-28,8],[-10,-28,7],[-9,-29,6],[-8,-29,6],[-7,-30,5],[-6,-29,5],[-5,-29,4],[-4,-28,3],[-3,-22,3],[-2,-16,2],[-1,-10,2],[0,-4,1]], "LB") },
    c: { obj: "ponte_m1b_c", ...P([-228, -33], [-173, -168], [44, -135],
      [[-25,-22,-20],[-24,-22,-20],[-23,-23,-21],[-22,-23,-21],[-21,-23,-15],[-20,-24,-8,7,8],[-19,-24,-2,6,8],[-18,-25,4,6,7],[-17,-25,8],[-16,-26,8],[-15,-26,8],[-14,-27,8],[-13,-27,8],[-12,-27,12],[-11,-28,11],[-10,-28,11],[-9,-29,10],[-8,-29,10],[-7,-30,10],[-6,-30,9],[-5,-30,9],[-4,-30,8],[-3,-30,8],[-2,-30,7],[-1,-30,7],[0,-30,6],[1,-30,6],[2,-30,5],[3,-28,5],[4,-22,4],[5,-16,3],[6,-10,2],[7,-4,0]], null) },
    e: { obj: "ponte_m1b_e", ...P([-226, -33], [-173, -80], [24, -48],
      [[-14,-23,-21],[-13,-24,-21],[-12,-25,-21],[-11,-26,-21],[-10,-27,-16],[-9,-28,-10,5,7],[-8,-30,-2,4,7],[-7,-29,8],[-6,-29,8],[-5,-29,7],[-4,-29,7],[-3,-29,7],[-2,-29,7],[-1,-29,6],[0,-29,6],[1,-29,6],[2,-29,5],[3,-27,5],[4,-20,5],[5,-14,3],[6,-8,2],[7,-2,1]], "TR") },
  },
};
// i pezzi di tutti gli stili: oggetto -> pezzo
export const MOD_PIECES = new Map();
for (const S of Object.values(MOD_STYLES)) for (const k of ["s", "c", "e"]) MOD_PIECES.set(S[k].obj, S[k]);
export const MOD_ITEMS = [...new Set(Object.values(MOD_STYLES).map((S) => S.item))]; // (§9.247: piu' angoli per casella)
// la ringhiera di destra di ogni pezzo (rivers.js BRIDGE_RAILS)
export const MOD_RAILS = Object.fromEntries([...MOD_PIECES.keys()].map((o) => [o, o + "_bala"]));
// tutti i ponti con la balaustra a parte, e tutti quelli cotti nel suolo sopra i fiumi
export const ALL_RAILS = { ...BRIDGE_RAILS, ...MOD_RAILS };
export const BAKED_BRIDGES = [...PAINTED_BRIDGES, ...MOD_PIECES.keys()];

// la parte percorribile: il piano fra le due ringhiere (da BACK a FRONT
// della larghezza, dalla ringhiera di dietro a quella davanti); alle due
// estremita' a terra (ends: il lato L-B della rampa d'ingresso, T-R di
// quella d'uscita) un po' oltre, perche' tocchi il terreno
const BACK = 0.12, FRONT = 0.82, REACH = 20, JOIN = 12;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const unit = (v) => { const l = dhypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
function walkLocal(p) {
  const w = sub(p.B, p.L), go = unit(sub(p.T, p.L));
  let a = add(p.L, w, BACK), b = add(p.T, w, BACK), c = add(p.T, w, FRONT), d = add(p.L, w, FRONT);
  // (e alle giunture coi pezzi accanto JOIN px oltre: i disegni a mano non
  // combaciano al pixel, e fra i due piani restava una fessura con un pezzo
  // della parete del pezzo dietro, che chiudeva il passaggio)
  const back = p.ends === "LB" ? REACH : JOIN, front = p.ends === "TR" ? REACH : JOIN;
  a = add(a, go, -back); d = add(d, go, -back);
  b = add(b, go, front); c = add(c, go, front);
  return [a, b, c, d];
}
for (const p of MOD_PIECES.values()) p.walk = walkLocal(p);

const at = (i, q) => q.map(([x, y]) => [i.x + x, i.y + y]);
export const modWalk = (i) => at(i, MOD_PIECES.get(i.object).walk);
// le celle (8 px) della sagoma del pezzo i, nel mondo: f(x, y) col centro di ognuna
export function modShape(i, f) {
  for (const [ky, ...runs] of MOD_PIECES.get(i.object).cells) {
    for (let r = 0; r < runs.length; r += 2) for (let kx = runs[r]; kx < runs[r + 1]; kx++) f(i.x + (kx + 0.5) * 8, i.y + (ky + 0.5) * 8);
  }
}
export function modPieces(w) {
  const out = [];
  for (const o of MOD_PIECES.keys()) for (const i of w.all(o)) out.push(i);
  return out;
}

function inside(px, py, q) {
  let ins = false;
  for (let a = 0, b = q.length - 1; a < q.length; b = a++) {
    const [xa, ya] = q[a], [xb, yb] = q[b];
    if ((ya > py) !== (yb > py) && px < ((xb - xa) * (py - ya)) / (yb - ya) + xa) ins = !ins;
  }
  return ins;
}
// le celle (C px) dentro il poligono q: f(indice)
function cells(q, C, gw, gh, f) {
  const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
  for (let cy = Math.max(0, Math.floor(Math.min(...ys) / C)); cy <= Math.min(gh - 1, Math.floor(Math.max(...ys) / C)); cy++) {
    for (let cx = Math.max(0, Math.floor(Math.min(...xs) / C)); cx <= Math.min(gw - 1, Math.floor(Math.max(...xs) / C)); cx++) {
      if (inside((cx + 0.5) * C, (cy + 0.5) * C, q)) f(cy * gw + cx);
    }
  }
}
// rivers.js riverCells (w.clearWalk): niente acqua dove si cammina sui pezzi
export function clearWalk(w, grid, C, gw, gh) {
  for (const i of modPieces(w)) cells(modWalk(i), C, gw, gh, (k) => { grid[k] = 0; });
}
// L'ostacolo dei ponti modulari: le celle (8 px, come l'acqua) del disegno
// dei pezzi (la sagoma, non l'involucro convesso: quello sporgeva oltre le
// estremita' a terra e chiudeva le rampe) fuori dalla parte percorribile (di
// tutti i pezzi: dove un pezzo copre l'altro si cammina). Una volta, poi da
// w._modCells; null senza ponti.
export const MOD_CELL = 8;
export function modCells(w) {
  if (w._modCells !== undefined) return w._modCells;
  const list = modPieces(w);
  if (!list.length) return (w._modCells = null);
  const C = MOD_CELL, gw = Math.ceil(w.roomW / C), gh = Math.ceil(w.roomH / C), grid = new Uint8Array(gw * gh);
  for (const i of list) {
    modShape(i, (x, y) => {
      const cx = Math.floor(x / C), cy = Math.floor(y / C);
      if (cx >= 0 && cy >= 0 && cx < gw && cy < gh) grid[cy * gw + cx] = 1;
    });
  }
  for (const i of list) cells(modWalk(i), C, gw, gh, (k) => { grid[k] = 0; });
  return (w._modCells = { C, gw, gh, grid });
}

// ---------------------------------------------------------- l'editor

// [§9.245] Il ponte sul fiume dove si clicca: lungo la direzione del ponte
// (quella dei moduli), dal punto (x, y) avanti e indietro finche' c'e'
// acqua (wet(x, y), su tre righe parallele lungo la larghezza), poi la
// rampa d'ingresso con il piede a terra MARGIN px prima dell'acqua, quanti
// moduli servono perche' il piede della rampa d'uscita cada MARGIN px dopo,
// il tutto centrato sull'acqua. Senza acqua: un modulo, centrato sul punto.
// Restituisce le voci dei pezzi, da dietro in avanti (l'ordine in cui si
// disegnano nel suolo): uscita, moduli dall'ultimo al primo, ingresso.
const MARGIN = 30, MAX_MODULES = 14, STEP = 6, SPAN = 2400;
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
export function modLayout(style, x, y, wet) {
  const S = MOD_STYLES[style], s = S.s, c = S.c, e = S.e;
  // [§9.248, segnalazione dell'autore: "ci sono dei gap tra un modulo e
  // l'altro"] di quanto si sposta l'origine da un pezzo al seguente: non dai
  // punti di mezzo dei bordi del piano (gli angoli presi a mano: le ringhiere
  // facevano uno scalino), ma da tools/23_ponti.py, coi due vincoli insieme:
  // il bordo d'attacco del piano (L-B, la linea nera) sul bordo d'uscita (T-R)
  // del pezzo prima, la ringhiera di destra sulla stessa retta di quella del
  // pezzo prima (le ringhiere sono piu' lunghe del piano: si sovrappongono)
  const jSC = S.joins.sc, jCC = S.joins.cc, jCE = S.joins.ce;
  const sLow = mid(s.L, s.B), eLow = mid(e.T, e.R);
  const tv = unit(jCC), wv = sub(c.B, c.L);
  // da piede a piede, con n moduli
  const span = (n) => { const v = add(add(add(jSC, jCC, n - 1), jCE), sub(eLow, sLow)); return v[0] * tv[0] + v[1] * tv[1]; };
  const wetAt = (t) => [-0.25, 0, 0.25].some((f) => wet(x + t * tv[0] + f * wv[0], y + t * tv[1] + f * wv[1]));
  // l'acqua piu' vicina al punto, poi fin dove arriva (buchi di un passo si saltano)
  let t0 = null;
  for (let d = 0; d <= SPAN && t0 === null; d += STEP) { if (wetAt(d)) t0 = d; else if (wetAt(-d)) t0 = -d; }
  // i pezzi con n moduli e il piede della rampa d'ingresso a `start`
  const place = (n, start) => {
    const foot = [x + start * tv[0], y + start * tv[1]], os = sub(foot, sLow), cs = [];
    let o = add(os, jSC);
    for (let k = 0; k < n; k++) { cs.push(o); o = add(o, jCC); }
    return { os, cs, oe: add(cs[cs.length - 1], jCE) };
  };
  // i bordi a terra delle due rampe (L-B dell'ingresso, T-R dell'uscita),
  // un po' fuori: asciutti?
  const dry = (L) => {
    const edge = (o, a, b, out) => [0, 0.25, 0.5, 0.75, 1].every((f) => {
      const p = add(add(o, add(a, sub(b, a), f)), tv, out);
      return !wet(p[0], p[1]);
    });
    return edge(L.os, s.L, s.B, -12) && edge(L.oe, e.T, e.R, 12);
  };
  let n = 1, start, cross = Infinity;
  if (t0 === null) start = -span(1) / 2;
  else {
    let ta = t0, tb = t0;
    while (ta - STEP > -SPAN && (wetAt(ta - STEP) || wetAt(ta - 2 * STEP))) ta -= STEP;
    while (tb + STEP < SPAN && (wetAt(tb + STEP) || wetAt(tb + 2 * STEP))) tb += STEP;
    const need = tb - ta + 2 * MARGIN;
    cross = (tb - ta) * dhypot(tv[0], tv[1] / ISO); // (§9.247: sul terreno, per confrontare gli angoli)
    while (n < MAX_MODULES && span(n) < need) n++;
    start = (ta + tb) / 2 - span(n) / 2;
    // (le rampe sono storte rispetto alla riva: finche' un'estremita' e'
    // nell'acqua, un modulo in piu')
    while (n < MAX_MODULES && !dry(place(n, start))) { n++; start = (ta + tb) / 2 - span(n) / 2; }
  }
  const { os, cs, oe } = place(n, start), out = [];
  const entry = (obj, p) => ({ object: obj, x: Math.round(p[0]), y: Math.round(p[1]), scale_x: 1, scale_y: 1, rotation: 0 });
  out.push(entry(e.obj, oe));
  for (let k = cs.length - 1; k >= 0; k--) out.push(entry(c.obj, cs[k]));
  out.push(entry(s.obj, os));
  out.cross = cross; out.n = n;
  return out;
}

// [§9.247] La casella `item` (piu' angoli dello stesso stile): l'angolo che
// passa il fiume nel tratto d'acqua piu' corto (misurato sul terreno),
// cioe' il piu' di traverso alla corrente; a pari tratto, meno moduli
export function modLayoutBest(item, x, y, wet) {
  let best = null;
  for (const [k, S] of Object.entries(MOD_STYLES)) {
    if (S.item !== item) continue;
    const L = modLayout(k, x, y, wet);
    if (!best || L.cross < best.cross - 1 || (Math.abs(L.cross - best.cross) <= 1 && L.n < best.n)) best = L;
  }
  return best || [];
}
