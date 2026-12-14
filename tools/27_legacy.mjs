// [STUDIO.md §9.310, richiesta dell'autore: "in tutte le mappe di campagna +
// tutorial sostituiamo fiumi e montagne legacy con quelle nuove procedurali
// in modo da eliminare gli sprite vecchi dal set", e "anche la room nel menu
// principale"] Le montagne e i fiumi dipinti dell'originale (gli oggetti
// montagna_1-10 e fiume_1-4, fiume_21-23) rifatti col generatore: montagne
// (mountains.js) e fiumi a linee (rivers.js), nelle mappe dell'editor.
//
// Dalle maschere a celle di tools/27_legacy.py (build/legacy_masks.json):
// - una montagna per ogni pezzo di roccia di uno sprite: la BASE e' il
//   contorno del pezzo (l'ostacolo resta dov'era il disegno), la CRESTA le
//   sue cime (i punti piu' alti della linea del cielo, a non meno di
//   CREST_GAP px), ogni cima alta come meta' del disegno sotto di lei;
// - un fiume per ogni pezzo d'acqua: la linea di mezzo (il cammino fra i due
//   capi piu' lontani che sta piu' lontano dalle rive), larghezza scelta
//   perche' l'acqua copra quanto quella dipinta; i pezzi di sprite diversi
//   che si toccano diventano un fiume solo, e i capi vicini al bordo della
//   mappa escono dalla mappa (niente punta).
// Ogni montagna passa i controlli dell'editor (cleanMountain). Il rapporto
// dice, mappa per mappa, quanto ostacolo si aggiunge o si toglie rispetto a
// prima (le maschere del gioco: per pixel, o l'ellisse del riquadro) e
// quali oggetti finiscono sull'ostacolo nuovo.
//
//   python3 tools/27_legacy.py
//   node tools/27_legacy.mjs [room...] [--write] [--json out.json]
//
// Senza --write solo il rapporto; con --write riscrive mappe/<room>.dvmap
// (poi node tools/24_dvmap.mjs --all).

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { traceGrid, simplifyLine, mountainGeometry, rasterize, cleanMountain, MOUNTAIN_LIMITS } from "../game/src/mountains.js";
import { riverGeometry, riverJoin, riverCells } from "../game/src/rivers.js";
import { BLUE_OF, UNITS, BUILDINGS } from "../game/src/mapfile.js";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const write = args.includes("--write");
const jsonOut = args.includes("--json") ? args[args.indexOf("--json") + 1] : null;
const ROOMS = args.filter((a) => !a.startsWith("--") && a !== jsonOut);
const rooms = ROOMS.length ? ROOMS : ["menu", "match", "lvl01", "lvl02", "lvl03", "lvl04", "lvl05", "lvl06", "lvl07"];

const SPRITE = { fiume_1: "fiume1", fiume_2: "fiume2", fiume_3: "fiume3", fiume_4: "fiume4",
                 fiume_21: "fiume_2_1", fiume_22: "fiume2_2", fiume_23: "fiume2_3" };
for (let k = 1; k <= 10; k++) SPRITE["montagna_" + k] = "montagna" + k;
export const LEGACY = Object.keys(SPRITE);

const MIN_ROCK = 240;     // celle: un pezzo di roccia piu' piccolo (bordi, ritagli) non fa montagna
const MIN_WATER = 40;     // celle: idem per l'acqua
const CREST_GAP = 140;    // px fra due cime
const PEAK_WIN = 12;      // colonne (8 px): una cima e' la piu' alta entro +-PEAK_WIN
const FOOT = 0.5;         // la cima e' alta questa parte del disegno sotto di lei
const JOIN = 130;         // px: due capi di fiume cosi' vicini si uniscono
const OUT_EDGE = 200;     // px: un capo cosi' vicino al bordo esce dalla mappa

const masks = JSON.parse(readFileSync(join(REPO, "build", "legacy_masks.json"), "utf8"));
const C = masks.cell;
const unpack = (m) => { const g = new Uint8Array(m.w * m.h); m.rows.forEach((r, j) => { for (let i = 0; i < m.w; i++) if (r[i] === "1") g[j * m.w + i] = 1; }); return { w: m.w, h: m.h, g }; };

// i pezzi (4 vicini) di una griglia, dal piu' grande
function components(G) {
  const lab = new Int32Array(G.w * G.h).fill(-1), out = [];
  for (let s = 0; s < G.g.length; s++) {
    if (!G.g[s] || lab[s] >= 0) continue;
    const cells = [s], id = out.length;
    lab[s] = id;
    for (let q = 0; q < cells.length; q++) {
      const c = cells[q], i = c % G.w, j = (c - i) / G.w;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ni = i + di, nj = j + dj, n = nj * G.w + ni;
        if (ni >= 0 && nj >= 0 && ni < G.w && nj < G.h && G.g[n] && lab[n] < 0) { lab[n] = id; cells.push(n); }
      }
    }
    out.push(cells);
  }
  return out.sort((a, b) => b.length - a.length);
}

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// ---------------------------------------------------------- le montagne

// la base: il contorno del pezzo, semplificato fino a stare nei limiti
// (al piu' 60 punti, non piu' vicini di 16 px fra loro, senza incroci)
function baseOf(G, cells) {
  const grid = new Uint8Array(G.w * G.h);
  for (const c of cells) grid[c] = 1;
  const ring = traceGrid(grid, G.w, G.h, C, 0, 0, cells[0]);
  for (let tol = 5; tol < 80; tol += 3) {
    const open = simplifyLine(ring.concat([ring[0]]), tol);
    let P = open.slice(0, -1);
    const Q = [];
    for (const p of P) if (!Q.length || dist(Q[Q.length - 1], p) >= 18) Q.push(p);
    while (Q.length > 3 && dist(Q[0], Q[Q.length - 1]) < 18) Q.pop();
    P = Q;
    if (P.length <= 60) return P;
  }
  return null;
}

// la cresta: le cime della linea del cielo del pezzo, e per ognuna
// l'altezza (FOOT del disegno sotto)
function crestOf(G, cells, solid = false, most = MOUNTAIN_LIMITS.crest) {
  const top = new Map(), bot = new Map(), cnt = new Map();
  for (const c of cells) {
    const i = c % G.w, j = (c - i) / G.w;
    top.set(i, Math.min(top.get(i) ?? Infinity, j));
    bot.set(i, Math.max(bot.get(i) ?? -Infinity, j));
    cnt.set(i, (cnt.get(i) || 0) + 1);
  }
  // (solid: solo le colonne piene dalla cima al piede: sopra un'insenatura
  // la linea del cielo e' il bordo dell'insenatura, non una cresta)
  const full = (i) => !solid || cnt.get(i) >= 0.85 * (bot.get(i) - top.get(i) + 1);
  const cols = [...top.keys()].sort((a, b) => a - b);
  const i0 = cols[0], i1 = cols[cols.length - 1];
  // la linea del cielo ammorbidita (media su +-3 colonne), in px
  const sky = (i) => {
    let s = 0, n = 0;
    for (let d = -3; d <= 3; d++) if (top.has(i + d)) { s += top.get(i + d); n++; }
    return (s / n) * C;
  };
  const cand = [];
  for (const i of cols) {
    let best = true;
    for (let d = -PEAK_WIN; d <= PEAK_WIN && best; d++) if (d && top.has(i + d) && sky(i + d) < sky(i)) best = false;
    if (!best || !full(i)) continue;
    // quanto si alza sui fianchi: le cime su un tratto piatto no
    const lo = Math.max(...[-PEAK_WIN * 2, PEAK_WIN * 2].map((d) => (top.has(i + d) ? sky(i + d) : sky(i))));
    cand.push({ i, y: sky(i), prom: lo - sky(i) });
  }
  // dalla piu' alta: una cima ogni CREST_GAP px, al piu' MOUNTAIN_LIMITS.crest
  cand.sort((a, b) => a.y - b.y);
  let peaks = [];
  for (const c of cand) {
    if (peaks.length >= most) break;
    if (peaks.some((p) => Math.abs(p.i - c.i) * C < CREST_GAP)) continue;
    if (peaks.length && c.prom < 24) continue;
    peaks.push(c);
  }
  peaks.sort((a, b) => a.i - b.i);
  // un tratto troppo lungo (oltre seg): una cima in mezzo, sulla linea del cielo
  for (let k = 0; k < peaks.length - 1; k++) {
    const a = peaks[k], b = peaks[k + 1];
    if (dist([a.i * C, a.y], [b.i * C, b.y]) > MOUNTAIN_LIMITS.seg * 0.9 && peaks.length < MOUNTAIN_LIMITS.crest) {
      const i = Math.round((a.i + b.i) / 2);
      peaks.splice(k + 1, 0, { i, y: sky(i) });
    }
  }
  return peaks.map((p) => ({ x: (p.i + 0.5) * C, y: Math.round(p.y), h: (bot.get(p.i) + 1) * C - p.y, span: [(i0) * C, (i1 + 1) * C] }));
}

// una cresta che non va (angoli stretti, punti troppo vicini): via i punti
// che la rompono, dal piu' basso
function fixCrest(peaks) {
  const bad = (P) => {
    for (let k = 1; k < P.length; k++) { const d = dist([P[k - 1].x, P[k - 1].y], [P[k].x, P[k].y]); if (d < MOUNTAIN_LIMITS.gap || d > MOUNTAIN_LIMITS.seg) return k; }
    for (let k = 1; k < P.length - 1; k++) {
      const a = P[k - 1], b = P[k], c = P[k + 1], u = [a.x - b.x, a.y - b.y], v = [c.x - b.x, c.y - b.y];
      const cos = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1);
      if (cos > Math.cos((MOUNTAIN_LIMITS.turn * Math.PI) / 180)) return k;
    }
    return 0;
  };
  let P = peaks.slice();
  for (let k; P.length > 1 && (k = bad(P));) P.splice(P[k].y > P[k - 1].y ? k : k - 1, 1);
  return P;
}

// le montagne di uno sprite, nelle sue coordinate (cima a sinistra in alto)
const spriteMountains = new Map();
function mountainsOfSprite(name) {
  if (spriteMountains.has(name)) return spriteMountains.get(name);
  const G = unpack(masks.sprites[name].rock), out = [];
  for (const cells of components(G)) {
    if (cells.length < MIN_ROCK) break;
    const base = baseOf(G, cells);
    // le creste da provare: tutte le cime, solo quelle sulle colonne piene,
    // le tre piu' alte di queste, la piu' alta
    const variants = [crestOf(G, cells), crestOf(G, cells, true), crestOf(G, cells, true, 3), crestOf(G, cells, false, 1)]
      .map(fixCrest).filter((P) => P.length);
    if (!base || !variants.length) { console.warn(`${name}: un pezzo di roccia senza base o cresta (${cells.length} celle)`); continue; }
    out.push({ base, variants, cells, w: G.w });
  }
  spriteMountains.set(name, out);
  return out;
}

function hashStr(s) { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) & 0x7fffffff; }

function placeMountain(spec, peaks, foot, rough, e, seed, W, H) {
  const sx = e.scale_x ?? 1, sy = e.scale_y ?? 1, at = (px, py) => [e.x + px * sx, e.y + py * sy];
  const hs = peaks.map((p) => p.h * foot * Math.abs(sy));
  const sorted = hs.slice().sort((a, b) => a - b);
  const height = Math.round(Math.max(80, Math.min(480, sorted[Math.floor(sorted.length / 2)])));
  const m = {
    crest: (sx < 0 ? peaks.slice().reverse() : peaks).map((p) => at(p.x, p.y).map(Math.round)),
    base: spec.base.map(([bx, by]) => at(bx, by).map(Math.round)),
    height, width: 520, rough, detail: 0.5, seed,
    peaks: (sx < 0 ? hs.slice().reverse() : hs).map((h) => Math.round(Math.max(0.3, Math.min(2, h / height)) * 100) / 100),
  };
  if (m.peaks.every((v) => v === 1)) delete m.peaks;
  const ok = cleanMountain(m, W, H, 4000);
  return ok ? m : null;
}

// la variante che ricalca meglio il disegno: fra le creste, i piedi (FEET)
// e la frastagliatura, quella con meno roccia fuori dal disegno (pesata
// SPILL volte) e meno disegno scoperto (celle, con la geometria del gioco)
const FEET = [0.35, 0.5, 0.65], ROUGH = [0.5, 0.25], SPILL = 3;
const grid1 = new Map();
function bestMountain(spec, e, seed, W, H, allowed) {
  const gw = Math.ceil(W / C), gh = Math.ceil(H / C);
  let g = grid1.get(gw * gh);
  if (!g) grid1.set(gw * gh, (g = new Uint8Array(gw * gh)));
  // il pezzo di disegno di questa montagna, nella mappa
  const mine = new Set(), sx = e.scale_x ?? 1, sy = e.scale_y ?? 1;
  for (const c of spec.cells) {
    const i = c % spec.w, j = (c - i) / spec.w;
    const x = Math.floor((e.x + (i + 0.5) * C * sx) / C), y = Math.floor((e.y + (j + 0.5) * C * sy) / C);
    if (x >= 0 && y >= 0 && x < gw && y < gh) mine.add(y * gw + x);
  }
  let best = null;
  for (const peaks of spec.variants) for (const foot of FEET) for (const rough of ROUGH) {
    const m = placeMountain(spec, peaks, foot, rough, e, seed, W, H);
    if (!m) continue;
    const geo = mountainGeometry(m);
    const [bx0, by0, bx1, by1] = geo.bbox;
    const cx0 = Math.max(0, Math.floor(bx0 / C) - 1), cx1 = Math.min(gw - 1, Math.ceil(bx1 / C) + 1);
    const cy0 = Math.max(0, Math.floor(by0 / C) - 1), cy1 = Math.min(gh - 1, Math.ceil(by1 / C) + 1);
    rasterize(geo, g, gw, gh, C);
    let spill = 0, covered = 0;
    for (let y = cy0; y <= cy1; y++) for (let x = cx0; x <= cx1; x++) {
      const c = y * gw + x;
      if (!g[c]) continue;
      g[c] = 0;
      if (!allowed[c]) spill++;
      if (mine.has(c)) covered++;
    }
    const score = SPILL * spill + (mine.size - covered);
    if (!best || score < best.score) best = { m, score, spill, missing: mine.size - covered };
  }
  if (best) best.m._fit = { spill: best.spill, missing: best.missing, cells: mine.size };
  return best && best.m;
}
function grow(g, gw, gh) {
  const src = g.slice();
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    if (src[y * gw + x]) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < gw && ny < gh && src[ny * gw + nx]) { g[y * gw + x] = 1; break; }
    }
  }
}

// ------------------------------------------------------------- i fiumi

// la linea di mezzo di un pezzo d'acqua: dal capo A (il piu' lontano da una
// cella qualsiasi) al capo B (il piu' lontano da A), il cammino piu'
// economico dove ogni cella costa di piu' vicino alla riva
function centerline(G, cells) {
  const inC = new Uint8Array(G.w * G.h);
  for (const c of cells) inC[c] = 1;
  const nb = (c) => { const i = c % G.w, j = (c - i) / G.w, o = []; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const ni = i + di, nj = j + dj; if (ni >= 0 && nj >= 0 && ni < G.w && nj < G.h && inC[nj * G.w + ni]) o.push([nj * G.w + ni, Math.hypot(di, dj)]); } return o; };
  // distanza dalla riva (in celle, BFS dai bordi)
  const dr = new Float64Array(G.w * G.h).fill(Infinity), q = [];
  for (const c of cells) if (nb(c).length < 8) { dr[c] = 1; q.push(c); }
  for (let k = 0; k < q.length; k++) for (const [n] of nb(q[k])) if (dr[n] > dr[q[k]] + 1) { dr[n] = dr[q[k]] + 1; q.push(n); }
  const dijkstra = (s, weighted) => {
    const d = new Float64Array(G.w * G.h).fill(Infinity), prev = new Int32Array(G.w * G.h).fill(-1);
    d[s] = 0;
    const heap = [[0, s]];
    const push = (e) => { heap.push(e); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
    while (heap.length) {
      const [dc, c] = pop();
      if (dc > d[c]) continue;
      for (const [n, l] of nb(c)) {
        const nd = dc + l * (weighted ? 1 + 6 / (dr[n] * dr[n]) : 1);
        if (nd < d[n]) { d[n] = nd; prev[n] = c; push([nd, n]); }
      }
    }
    return { d, prev };
  };
  const far = (s) => { const { d } = dijkstra(s, false); let b = s; for (const c of cells) if (d[c] > d[b]) b = c; return b; };
  const A = far(cells[0]), B = far(A);
  const { prev } = dijkstra(A, true);
  const path = [];
  for (let c = B; c >= 0; c = prev[c]) { const i = c % G.w; path.push([(i + 0.5) * C, ((c - i) / G.w + 0.5) * C]); }
  return path.reverse();
}

// le linee d'inchiostro e i riflessi spezzano l'acqua dipinta in pezzi
// bucati: chiusa (allargata e poi ristretta di WATER_CLOSE celle) torna un
// nastro solo, e la sua linea di mezzo non va a zig-zag fra i pezzi
const WATER_CLOSE = 3;
function closeGrid(G, r) {
  const g = G.g.slice();
  for (let k = 0; k < r; k++) grow(g, G.w, G.h);
  const inv = g.map((v) => 1 - v);
  for (let k = 0; k < r; k++) grow(inv, G.w, G.h);
  // fuori dal disegno non si chiude nulla: il bordo dello sprite resta com'era
  for (let c = 0; c < g.length; c++) g[c] = inv[c] ? 0 : 1;
  return { w: G.w, h: G.h, g };
}

const spriteRivers = new Map();
function riversOfSprite(name) {
  if (spriteRivers.has(name)) return spriteRivers.get(name);
  const G = closeGrid(unpack(masks.sprites[name].water), WATER_CLOSE), out = [];
  for (const cells of components(G)) {
    if (cells.length < MIN_WATER) break;
    out.push({ pts: simplifyLine(centerline(G, cells), 10), cells: cells.length });
  }
  spriteRivers.set(name, out);
  return out;
}

// la distanza di un punto da una spezzata
function segDist(p, pts) {
  let best = Infinity;
  for (let k = 0; k + 1 < pts.length; k++) {
    const [ax, ay] = pts[k], [bx, by] = pts[k + 1], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / l2));
    best = Math.min(best, Math.hypot(p[0] - ax - t * dx, p[1] - ay - t * dy));
  }
  return best;
}
const pathLen = (pts) => { let l = 0; for (let k = 1; k < pts.length; k++) l += dist(pts[k - 1], pts[k]); return l; };

// gli sprite dei fiumi si sovrapponevano (un pezzo d'acqua dipinto due
// volte, da due sprite vicini): il tratto di un pezzo che corre sopra un
// pezzo gia' preso (a meno di OVERLAP px) si toglie, e il capo che resta si
// unisce a quello (TRIM_JOIN px invece di JOIN)
const OVERLAP = 60, TRIM_JOIN = 220, MIN_PIECE = 120, WIDTH_RATIO = 2;
function dedupe(pieces) {
  const kept = [];
  for (const p of pieces.slice().sort((a, b) => b.cells - a.cells)) {
    const free = p.pts.map((q) => kept.every((k) => segDist(q, k.pts) > OVERLAP));
    let run = [], start = 0;
    const flush = (endTrim) => {
      if (run.length >= 2 && pathLen(run) >= MIN_PIECE) kept.push({ pts: run, trim: [start > 0, endTrim] });
      run = [];
    };
    p.pts.forEach((q, k) => { if (free[k]) { if (!run.length) start = k; run.push(q); } else flush(true); });
    flush(false);
  }
  return kept;
}

// il punto di una spezzata piu' vicino a p
function nearestOn(p, pts) {
  let best = null, bd = Infinity;
  for (let k = 0; k + 1 < pts.length; k++) {
    const [ax, ay] = pts[k], [bx, by] = pts[k + 1], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / l2)), q = [ax + t * dx, ay + t * dy], d = dist(p, q);
    if (d < bd) { bd = d; best = q; }
  }
  return best;
}

// i pezzi di fiume che si toccano (capi a meno di JOIN px): uno solo
function chain(rivers) {
  const list = rivers.map((r) => ({ ...r, pts: r.pts.slice() }));
  for (let changed = true; changed;) {
    changed = false;
    outer: for (let a = 0; a < list.length; a++) {
      for (let b = 0; b < list.length; b++) {
        if (a === b) continue;
        const A = list[a], B = list[b];
        const tA = A.trim || [false, false], tB = B.trim || [false, false];
        const ends = [[A.pts[A.pts.length - 1], B.pts[0], false, false, tA[1] || tB[0]], [A.pts[A.pts.length - 1], B.pts[B.pts.length - 1], false, true, tA[1] || tB[1]],
                      [A.pts[0], B.pts[0], true, false, tA[0] || tB[0]], [A.pts[0], B.pts[B.pts.length - 1], true, true, tA[0] || tB[1]]];
        for (const [pa, pb, ra, rb, trimmed] of ends) {
          if (dist(pa, pb) > (trimmed ? TRIM_JOIN : JOIN)) continue;
          const pA = ra ? A.pts.slice().reverse() : A.pts, pB = rb ? B.pts.slice().reverse() : B.pts;
          A.pts = pA.concat(pB.slice(dist(pA[pA.length - 1], pB[0]) < 30 ? 1 : 0));
          const ta = ra ? [tA[1], tA[0]] : tA, tb = rb ? [tB[1], tB[0]] : tB;
          A.trim = [ta[0], tb[1]];
          // la larghezza dipinta ai due capi: quella dei pezzi che ci sono
          const eA = ra ? [A.e1, A.e0] : [A.e0, A.e1], eB = rb ? [B.e1, B.e0] : [B.e0, B.e1];
          A.e0 = eA[0] ?? eA[1] ?? eB[0]; A.e1 = eB[1] ?? eB[0] ?? eA[1];
          A.parts = (A.parts || 1) + (B.parts || 1);
          list.splice(b, 1);
          changed = true;
          break outer;
        }
      }
    }
  }
  return list;
}

// [le giunture] dove due pezzi si uniscono la linea puo' tornare indietro
// o fare un piccolo cappio: via i punti dove gira di piu' di 100 gradi e i
// cappi lunghi meno di 500 px
function unkink(pts) {
  let P = pts.slice();
  const cross = (a, b, c, d) => {
    const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
    return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
  };
  for (let changed = true; changed;) {
    changed = false;
    for (let k = 1; k + 1 < P.length; k++) {
      const a = P[k - 1], b = P[k], c = P[k + 1];
      const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]];
      const cos = (u[0] * v[0] + u[1] * v[1]) / ((Math.hypot(...u) * Math.hypot(...v)) || 1);
      if (cos < Math.cos(100 * Math.PI / 180)) { P.splice(k, 1); changed = true; break; }
    }
    if (changed) continue;
    loop: for (let i = 0; i + 1 < P.length; i++) {
      let len = 0;
      for (let j = i + 2; j + 1 < P.length; j++) {
        len += dist(P[j - 1], P[j]);
        if (len > 500) break;
        if (cross(P[i], P[i + 1], P[j], P[j + 1])) { P.splice(i + 1, j - i); changed = true; break loop; }
      }
    }
  }
  return P;
}

// un capo vicino al bordo della mappa: prosegue fino a OUT_EDGE px fuori
function extendToEdge(pts, W, H) {
  const ext = (p, q) => {
    const dEdge = Math.min(p[0], p[1], W - p[0], H - p[1]);
    if (dEdge > OUT_EDGE || dEdge < -OUT_EDGE) return null;
    const l = dist(p, q) || 1, dx = (p[0] - q[0]) / l, dy = (p[1] - q[1]) / l;
    // fino a uscire: lungo la direzione del capo, o dritto verso il bordo piu' vicino
    const side = [[p[0], -1, 0], [p[1], 0, -1], [W - p[0], 1, 0], [H - p[1], 0, 1]].sort((a, b) => a[0] - b[0])[0];
    const [ux, uy] = dx * side[1] + dy * side[2] > 0.3 ? [dx, dy] : [side[1], side[2]];
    const t = (side[0] + OUT_EDGE) / Math.max(0.3, ux * side[1] + uy * side[2]);
    return [Math.round(p[0] + ux * t), Math.round(p[1] + uy * t)];
  };
  const s = ext(pts[0], pts[Math.min(pts.length - 1, 3)]), e = ext(pts[pts.length - 1], pts[Math.max(0, pts.length - 4)]);
  return [...(s ? [s] : []), ...pts, ...(e ? [e] : [])];
}

// la larghezza perche' l'acqua copra quanto quella dipinta (celle)
// (ratio: widthEnd / width)
function fitWidth(pts, cells, W, H, ratio = 1) {
  const area = (w) => {
    const g = riverGeometry({ pts, width: w, widthEnd: w * ratio, room: [W, H] });
    const fake = { rivers: [g], roomW: W, roomH: H, all: () => [] };
    const rc = riverCells(fake);
    let n = 0;
    for (const v of rc.grid) n += v ? 1 : 0;
    return n;
  };
  let lo = 30, hi = 700;
  for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; if (area(m) < cells) lo = m; else hi = m; }
  return Math.round((lo + hi) / 2);
}

// ------------------------------------------------------------- la mappa

function cellsOfOld(inst, W, H, grid, gw, gh, which = "old") {
  const m = unpack(masks.sprites[SPRITE[inst.object]][which]);
  const sx = inst.scale_x ?? 1, sy = inst.scale_y ?? 1;
  for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) {
    if (!m.g[j * m.w + i]) continue;
    const x = Math.floor((inst.x + (i + 0.5) * C * sx) / C), y = Math.floor((inst.y + (j + 0.5) * C * sy) / C);
    if (x >= 0 && y >= 0 && x < gw && y < gh) grid[y * gw + x] = 1;
  }
}

export function convertMap(map, room) {
  const W = map.width, H = map.height, gw = Math.ceil(W / C), gh = Math.ceil(H / C);
  const legacy = map.instances.filter((e) => SPRITE[e.object]);
  const mountains = [], pieces = [], problems = [];
  // dove la roccia nuova puo' stare senza danno: la roccia dipinta di prima
  // allargata di una cella (non l'acqua: una cima alta sopra il fiume
  // dipinto finiva sugli edifici dietro)
  const allowed = new Uint8Array(gw * gh);
  for (const e of legacy) cellsOfOld(e, W, H, allowed, gw, gh, "rock");
  grow(allowed, gw, gh);
  let k = 0;
  for (const e of legacy) {
    if ((e.rotation ?? 0) !== 0 || (e.scale_y ?? 1) < 0) problems.push(`${e.object} ruotato o capovolto: non previsto`);
    for (const spec of mountainsOfSprite(SPRITE[e.object])) {
      const m = bestMountain(spec, e, hashStr(room + ":" + k++), W, H, allowed);
      if (m) mountains.push(m); else problems.push(`${e.object} a ${e.x},${e.y}: montagna rifiutata dai controlli`);
    }
    const sx = e.scale_x ?? 1, sy = e.scale_y ?? 1;
    for (const r of riversOfSprite(SPRITE[e.object])) pieces.push({ pts: r.pts.map(([x, y]) => [e.x + x * sx, e.y + y * sy]), cells: r.cells * Math.abs(sx * sy) });
  }
  // l'acqua dipinta dentro la mappa (tutti gli sprite insieme, chiusa come
  // quella degli sprite), ogni cella al fiume piu' vicino: quanta ne tocca a
  // ciascuno (riverCells conta anche lei solo dentro la mappa)
  const water = { w: gw, h: gh, g: new Uint8Array(gw * gh) };
  for (const e of legacy) cellsOfOld(e, W, H, water.g, gw, gh, "water");
  const wet = closeGrid(water, WATER_CLOSE).g;
  const shares = (list) => {
    const out = list.map(() => 0);
    for (let c = 0; c < wet.length; c++) {
      if (!wet[c]) continue;
      const i = c % gw, p = [(i + 0.5) * C, ((c - i) / gw + 0.5) * C];
      let best = -1, bd = 400;
      list.forEach((r, k) => { const d = segDist(p, r.pts); if (d < bd) { bd = d; best = k; } });
      if (best >= 0) out[best]++;
    }
    return out;
  };
  const inside = (p) => p[0] >= 0 && p[1] >= 0 && p[0] < W && p[1] < H;
  const inLen = (pts) => { let l = 0; for (let k = 1; k < pts.length; k++) if (inside([(pts[k - 1][0] + pts[k][0]) / 2, (pts[k - 1][1] + pts[k][1]) / 2])) l += dist(pts[k - 1], pts[k]); return l; };
  // la larghezza dipinta di un pezzo (fitWidth sulla sua acqua), se ne ha
  // abbastanza dentro la mappa
  let list = dedupe(pieces);
  const sh = shares(list);
  list.forEach((r, k) => { r.e0 = r.e1 = inLen(r.pts) > 150 ? fitWidth(r.pts, sh[k], W, H) : undefined; });
  list = chain(list);
  let rivers = list.map((r) => ({ pts: extendToEdge(unkink(simplifyLine(r.pts, 10)).map(([x, y]) => [Math.round(x), Math.round(y)]), W, H), e: [r.e0, r.e1], _parts: r.parts || 1 }));
  // un capo vicino a un altro fiume (non a un suo capo: quelli sono gia'
  // uniti) vi sbocca: prosegue fin sulla sua linea di mezzo, e riverJoin
  // apre la foce
  for (const R of rivers) {
    for (const end of [0, 1]) {
      const p = end ? R.pts[R.pts.length - 1] : R.pts[0];
      if (!inside(p)) continue;
      const Q = rivers.find((o) => o !== R && segDist(p, o.pts) < TRIM_JOIN);
      if (!Q) continue;
      const q = nearestOn(p, Q.pts).map(Math.round);
      if (end) R.pts.push(q); else R.pts.unshift(q);
    }
  }
  // la larghezza: l'acqua che tocca a ciascuno; se i pezzi ai due capi erano
  // dipinti di larghezza diversa, il fiume va dall'una all'altra (widthEnd,
  // al piu' WIDTH_RATIO volte)
  const share = shares(rivers);
  rivers = rivers.map((r, k) => {
    const [e0, e1] = r.e, ratio = e0 && e1 ? Math.max(1 / WIDTH_RATIO, Math.min(WIDTH_RATIO, e1 / e0)) : 1;
    const out = { pts: r.pts, width: fitWidth(r.pts, share[k], W, H, ratio), _parts: r._parts, _cells: share[k] };
    if (Math.abs(ratio - 1) > 0.2) out.widthEnd = Math.round(out.width * ratio);
    return out;
  }).filter((r) => r._cells >= MIN_WATER);
  // l'ostacolo: prima (le maschere dello sprite) e dopo (geometria del gioco)
  const old = new Uint8Array(gw * gh), now = new Uint8Array(gw * gh);
  for (const e of legacy) cellsOfOld(e, W, H, old, gw, gh);
  for (const m of mountains) rasterize(mountainGeometry(m), now, gw, gh, C);
  const allRivers = [...(map.rivers || []), ...rivers.map(({ _parts, _cells, ...r }) => r)];
  if (rivers.length) {
    const rc = riverCells({ rivers: riverJoin(allRivers, (rv) => riverGeometry({ ...rv, room: [W, H] })), roomW: W, roomH: H, all: () => [] });
    for (let c = 0; c < rc.grid.length; c++) if (rc.grid[c]) now[c] = 1;
  }
  let added = 0, removed = 0, both = 0;
  for (let c = 0; c < now.length; c++) { if (now[c] && !old[c]) added++; else if (!now[c] && old[c]) removed++; else if (now[c]) both++; }
  // gli oggetti sull'ostacolo nuovo: ne' sull'ostacolo di prima ne' sul
  // disegno di prima (la roccia e l'acqua dipinte)
  const drawn = new Uint8Array(gw * gh);
  for (const e of legacy) { cellsOfOld(e, W, H, drawn, gw, gh, "rock"); cellsOfOld(e, W, H, drawn, gw, gh, "water"); }
  const onRock = {};
  for (const e of map.instances) {
    if (SPRITE[e.object]) continue;
    const c = Math.floor(e.y / C) * gw + Math.floor(e.x / C);
    if (e.x >= 0 && e.y >= 0 && e.x < W && e.y < H && now[c] && !old[c] && !drawn[c]) (onRock[e.object] ||= []).push([e.x, e.y]);
  }
  const fit = mountains.map((m) => { const f = m._fit; delete m._fit; return f; });
  return { fit, mountains, rivers: rivers.map(({ _parts, _cells, ...r }) => r), parts: rivers.map((r) => r._parts), legacy: legacy.length, problems,
           cells: { before: both + removed, after: both + added, added, removed }, onRock, grids: { old, now, drawn, gw, gh } };
}

// [richiesta dell'autore: "anche la room nel menu principale"] Il menu era
// ancora la room di GameMaker (data/rooms/menu.json): la stessa room come
// mappa dell'editor (mappe/menu.dvmap), con gli stessi oggetti nello stesso
// ordine, la stessa vista e lo sfondo; come nelle altre mappe i nemici sono
// gli oggetti alleati della parte blu (mapfile.js BLUE_OF) e gli edifici e
// le unita' alleate della parte rossa. tools/07_scene.py la mette al posto
// della room di GameMaker.
const RED_OF = Object.fromEntries(Object.entries(BLUE_OF).map(([a, b]) => [b, a]));
const SIDED = new Set([...UNITS, ...BUILDINGS, ...Object.keys(BLUE_OF)]);
export function menuFromGameMaker() {
  const r = JSON.parse(readFileSync(join(REPO, "data", "rooms", "menu.json"), "utf8"));
  const v = r.views[0];
  const instances = r.instances.map((i) => {
    const e = { object: RED_OF[i.object] || i.object, x: i.x, y: i.y, scale_x: i.scale_x, scale_y: i.scale_y, rotation: i.rotation };
    if (RED_OF[i.object]) e.side = "blue";
    else if (SIDED.has(i.object)) e.side = "red";
    return e;
  });
  return { format: "535-scenario", version: 2, name: "menu", width: r.width, height: r.height, background: r.backgrounds[0].name,
           colour: r.colour, view: { x: v.xview, y: v.yview, w: v.wview, h: v.hview }, instances,
           roads: [], rivers: [], bridges: [], paths: [], patches: [], mountains: [], meadows: [], description: "", cpu: { difficulty: "choice", style: "choice" } };
}

const DECOR_ON_ROCK = /^(albero|albero_fake|fiori_.*)$/;

export function readMap(room) {
  if (room === "menu" && !existsSync(join(REPO, "mappe", "menu.dvmap"))) return menuFromGameMaker();
  const raw = readFileSync(join(REPO, "mappe", room + ".dvmap"));
  return JSON.parse((raw[0] === 0x1f && raw[1] === 0x8b ? gunzipSync(raw) : raw).toString("utf8"));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const report = {};
  for (const room of rooms) {
    if (room !== "menu" && !existsSync(join(REPO, "mappe", room + ".dvmap"))) { console.error(room + ": mappe/" + room + ".dvmap non c'e'"); process.exit(1); }
    const map = readMap(room);
    const r = convertMap(map, room);
    const kpx = (n) => Math.round((n * C * C) / 1000) + "k px2";
    console.log(`${room}: ${r.legacy} oggetti dipinti -> ${r.mountains.length} montagne, ${r.rivers.length} fiumi (pezzi ${r.parts.join("+") || "-"});`
      + ` ostacolo prima ${kpx(r.cells.before)}, dopo ${kpx(r.cells.after)} (+${kpx(r.cells.added)}, -${kpx(r.cells.removed)})`);
    for (const p of r.problems) console.log("   ! " + p);
    const sp = r.fit.reduce((a, f) => a + f.spill, 0), mi = r.fit.reduce((a, f) => a + f.missing, 0), ce = r.fit.reduce((a, f) => a + f.cells, 0);
    console.log(`   montagne: fuori dal disegno ${kpx(sp)}, disegno scoperto ${kpx(mi)} su ${kpx(ce)}`);
    for (const [o, l] of Object.entries(r.onRock)) console.log(`   sull'ostacolo nuovo: ${o} x${l.length} ${JSON.stringify(l.slice(0, 6))}`);
    report[room] = { mountains: r.mountains, rivers: r.rivers, onRock: r.onRock, cells: r.cells };
    if (write) {
      // gli alberi e i fiori finiti sulla roccia o nell'acqua nuova: via
      // (un albero li' non si raggiunge per il legno)
      const gone = new Set(Object.entries(r.onRock).filter(([o]) => DECOR_ON_ROCK.test(o)).flatMap(([o, l]) => l.map(([x, y]) => `${o}@${x},${y}`)));
      if (gone.size) console.log(`   tolti ${gone.size} alberi/fiori sull'ostacolo nuovo`);
      map.instances = map.instances.filter((e) => !SPRITE[e.object] && !gone.has(`${e.object}@${e.x},${e.y}`));
      map.mountains = [...(map.mountains || []), ...r.mountains];
      map.rivers = [...(map.rivers || []), ...r.rivers];
      writeFileSync(join(REPO, "mappe", room + ".dvmap"), gzipSync(JSON.stringify(map)));
    }
  }
  if (jsonOut) writeFileSync(jsonOut, JSON.stringify(report));
}
