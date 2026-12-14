// [§9.305, richiesta dell'autore] La schermata di caricamento: il logo di
// Mount Fuji Software (logodata.js, tools/26_logo.py) che si compone con
// uno di cinque effetti, scelto a caso a ogni caricamento, e la barra a
// rombi (come la faccia in alto del cubo) al posto della barra piena e
// della scritta "Loading".
//
// E' un punto d'ingresso a parte del bundle (dist/loadlogo.js, pochi KB):
// parte subito, mentre si scarica app.js (~500 KB). Ogni pezzo (tre facce,
// quattordici lettere) e' un <svg> a se', animato solo con transform e
// opacita' (Web Animations): il browser lo muove fuori dal thread
// principale, fluido anche mentre il gioco carica e decodifica le texture.
// Un ciclo di L ms: entrata, posa, uscita, vuoto; si ripete finche' il
// caricamento non finisce. app.js lo guida con window.dvLoad:
//   progress(f)  la barra (f da 0 a 1)
//   gate()       caricamento finito ("Clicca per iniziare"): il logo arriva
//                alla posa (finisce l'entrata, o torna indietro dall'uscita)
//                e si ferma li'
//   hide()       nascosto (si ferma tutto); show() di nuovo visibile (la
//                perdita del contesto WebGL ricarica le texture): riparte
// Con "riduci movimento" nel sistema il logo e' fermo.

import { LOGO } from "./logodata.js";
import { vrand } from "./rng.js";
import { dsin, dcos } from "./dmath.js";

const NS = "http://www.w3.org/2000/svg";
export const L = 4400;                          // ms, un ciclo
export const OUT = 0.84, GONE = 0.95;           // inizio dell'uscita, fine (frazioni del ciclo)
const RHOMBS = 9;
const OVER = "cubic-bezier(.2,.9,.3,1.25)", SMOOTH = "cubic-bezier(.22,.8,.3,1)";
const FALL = "cubic-bezier(.55,0,1,.45)", RISE = "cubic-bezier(0,.45,.45,1)";

// Un pezzo: dallo stato `from` all'identita' fra a e b (frazioni del
// ciclo), fermo fino a OUT (+stag), poi verso `out`. Stati: {t: transform,
// o: opacita', f: filtro}
function track(el, from, a, b, easing, stag = 0, out = { t: "translateY(-6px)", o: 0 }) {
  const st = (s) => ({ transform: s.t ?? "none", opacity: s.o ?? 1, filter: s.f ?? "blur(0px)" });
  const id = { t: "none", o: 1 };
  const o1 = Math.min(OUT + stag, GONE - 0.04);
  return {
    end: b,
    kf: [
      { offset: 0, ...st(from) },
      { offset: a, ...st(from), easing },
      { offset: b, ...st(id) },
      { offset: o1, ...st(id), easing: "ease-in" },
      { offset: Math.min(o1 + 0.06, GONE), ...st(out) },
      { offset: 1, ...st(out) },
    ],
    el,
  };
}

// I cinque effetti: ognuno da' le tracce dei pezzi. P: i pezzi per nome e
// gruppo; px(v): unita' del logo -> pixel; LOGO.H l'altezza.
export const EFFECTS = [
  { name: "assemblaggio", tracks(P, px) {
    // le facce arrivano dalla loro direzione e si incastrano; mtFUJI sale
    // lettera per lettera; SOFTWARE si apre dal centro
    const d = LOGO.H * 0.45, T = [];
    [[P.alto, 0, -1], [P.sx, -0.87, 0.5], [P.dx, 0.87, 0.5]].forEach(([e, dx, dy], i) =>
      T.push(track(e, { t: `translate(${px(dx * d)},${px(dy * d)})`, o: 0 }, 0.02 + i * 0.05, 0.22 + i * 0.05, OVER, i * 0.01)));
    P.word.forEach((e, i) => T.push(track(e, { t: `translateY(${px(60)})`, o: 0 }, 0.22 + i * 0.03, 0.36 + i * 0.03, OVER, 0.02 + i * 0.005)));
    const mid = (P.soft[0].cx + P.soft[P.soft.length - 1].cx) / 2;
    P.soft.forEach((e) => T.push(track(e, { t: `translateX(${px((mid - e.cx) * 0.85)})`, o: 0 }, 0.34, 0.5, SMOOTH, 0.03)));
    return T;
  } },
  { name: "carte", tracks(P) {
    // facce e lettere girano come carte, una dopo l'altra
    const Q = "perspective(900px) ", T = [];
    T.push(track(P.alto, { t: Q + "rotateX(90deg)", o: 0 }, 0.02, 0.2, OVER));
    T.push(track(P.sx, { t: Q + "rotateY(-90deg)", o: 0 }, 0.08, 0.26, OVER, 0.01));
    T.push(track(P.dx, { t: Q + "rotateY(90deg)", o: 0 }, 0.14, 0.32, OVER, 0.02));
    P.word.forEach((e, i) => T.push(track(e, { t: Q + "rotateX(-95deg)", o: 0 }, 0.22 + i * 0.035, 0.34 + i * 0.035, OVER,
      0.02 + i * 0.006, { t: Q + "rotateX(95deg)", o: 0 })));
    P.soft.forEach((e, i) => T.push(track(e, { t: Q + "rotateY(90deg)", o: 0 }, 0.34 + i * 0.02, 0.44 + i * 0.02, SMOOTH,
      0.04 + i * 0.004, { t: Q + "rotateY(-90deg)", o: 0 })));
    return T;
  } },
  { name: "caduta", tracks(P, px) {
    // dal basso in su: SOFTWARE, mtFUJI, poi il cubo; un rimbalzo
    const T = [];
    const drop = (e, a, dur, stag) => {
      const h = `translateY(${px(-(e.cy + LOGO.H * 0.5))})`, gone = `translateY(${px(LOGO.H * 0.3)})`;
      T.push({ el: e, end: a + dur, kf: [
        { offset: 0, transform: h, opacity: 0 },
        { offset: a, transform: h, opacity: 0, easing: FALL },
        { offset: a + dur * 0.6, transform: "translateY(0px)", opacity: 1, easing: RISE },
        { offset: a + dur * 0.8, transform: `translateY(${px(-14)})`, opacity: 1, easing: FALL },
        { offset: a + dur, transform: "translateY(0px)", opacity: 1 },
        { offset: OUT + stag, transform: "translateY(0px)", opacity: 1, easing: FALL },
        { offset: Math.min(OUT + stag + 0.08, GONE), transform: gone, opacity: 0 },
        { offset: 1, transform: gone, opacity: 0 },
      ] });
    };
    P.soft.forEach((e, i) => drop(e, i * 0.012, 0.13, 0.03));
    P.word.forEach((e, i) => drop(e, 0.1 + i * 0.02, 0.14, 0.015));
    [P.sx, P.dx, P.alto].forEach((e, i) => drop(e, 0.24 + i * 0.05, 0.16, 0));
    return T;
  } },
  { name: "polvere", tracks(P, px) {
    // i pezzi arrivano sparsi, ruotati e sfocati, e si ricompongono
    return P.all.map((e) => {
      const ang = vrand() * 6.2832, r = LOGO.H * (0.35 + vrand() * 0.4), rot = Math.round((vrand() - 0.5) * 220);
      const a = 0.02 + vrand() * 0.16;
      return track(e, { t: `translate(${px(dcos(ang) * r)},${px(dsin(ang) * r)}) rotate(${rot}deg) scale(.35)`, o: 0, f: "blur(10px)" },
        a, a + 0.24, SMOOTH, vrand() * 0.04, { t: `translateY(${px(-30)}) scale(1.08)`, o: 0 });
    });
  } },
  { name: "centro", shine: true, tracks(P) {
    // le facce crescono dalla "Y" fra di loro, le lettere come a macchina,
    // poi una luce passa sul logo
    const T = [];
    [P.alto, P.sx, P.dx].forEach((e, i) => {
      const [x, y, w, h] = e.p.b;
      e.el.style.transformOrigin = `${((P.jx + LOGO.X0 - x) / w * 100).toFixed(1)}% ${((P.jy + LOGO.Y0 - y) / h * 100).toFixed(1)}%`;
      T.push(track(e, { t: "scale(0)", o: 0 }, 0.02 + i * 0.06, 0.2 + i * 0.06, OVER, 0, { t: "scale(0)", o: 0 }));
    });
    [...P.word, ...P.soft].forEach((e, i) => T.push(track(e, { t: "scale(1.6)", o: 0 }, 0.24 + i * 0.012, 0.27 + i * 0.012, "ease-out", 0.01, { o: 0 })));
    return T;
  } },
];

// Il tempo (nel ciclo) a cui fermarsi dato il tempo `t`: la posa e' `pose`;
// prima si va avanti fino li', dopo l'uscita si torna indietro, in posa ci
// si ferma subito. {target, wait, rate}
export function settlePlan(t, pose) {
  if (t <= pose) return { target: pose, wait: pose - t, rate: 1 };
  if (t <= OUT * L) return { target: t, wait: 0, rate: 1 };
  return { target: pose, wait: (t - pose) / 2.5, rate: -2.5 };
}

function setup() {
  const root = document.getElementById("loading");
  const logo = document.getElementById("logo"), bar = document.getElementById("bar");
  if (!root || !logo || !bar) return null;
  logo.style.aspectRatio = `${LOGO.W} / ${LOGO.H}`;
  const pieces = LOGO.pieces.map((p) => {
    const [x, y, w, h] = p.b;
    const s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", `${x} ${y} ${w} ${h}`);
    s.setAttribute("aria-hidden", "true");
    Object.assign(s.style, { left: (x - LOGO.X0) / LOGO.W * 100 + "%", top: (y - LOGO.Y0) / LOGO.H * 100 + "%",
                             width: w / LOGO.W * 100 + "%", height: h / LOGO.H * 100 + "%" });
    const path = document.createElementNS(NS, "path");
    path.setAttribute("d", p.d);
    path.setAttribute("fill", "currentColor");
    path.setAttribute("fill-rule", "evenodd");
    s.appendChild(path);
    logo.appendChild(s);
    return { el: s, p, cx: x + w / 2 - LOGO.X0, cy: y + h / 2 - LOGO.Y0 };
  });
  logo.setAttribute("role", "img");
  logo.setAttribute("aria-label", "Mount Fuji Software");
  // la luce dell'effetto "centro": una banda chiara ritagliata sul logo
  const shine = document.createElement("div");
  shine.className = "shine";
  const svg = `<svg xmlns="${NS}" viewBox="${LOGO.X0} ${LOGO.Y0} ${LOGO.W} ${LOGO.H}">` +
    LOGO.pieces.map((p) => `<path fill-rule="evenodd" d="${p.d}"/>`).join("") + "</svg>";
  const mask = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  shine.style.webkitMaskImage = shine.style.maskImage = mask;
  logo.appendChild(shine);
  const by = (n, g) => pieces.find((e) => e.p.n === n && e.p.g === g);
  const P = { alto: by("alto", "cubo"), sx: by("sx", "cubo"), dx: by("dx", "cubo"),
              word: pieces.filter((e) => e.p.g === "mtfuji"), soft: pieces.filter((e) => e.p.g === "software"), all: pieces };
  P.jx = (P.sx.cx + P.dx.cx) / 2;
  P.jy = P.alto.cy + (P.sx.cy - P.alto.cy) * 0.62;  // la "Y" fra le facce
  // la barra: rombi che si accendono
  bar.replaceChildren(...Array.from({ length: RHOMBS }, () => document.createElement("i")));
  const rhombs = [...bar.children];

  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let anims = [], pose = 0, timer = 0, fx = null;
  const stop = () => { clearTimeout(timer); for (const a of anims) a.cancel(); anims = []; };
  const start = () => {
    stop();
    if (reduce || !logo.animate) return;
    const k = logo.clientHeight / LOGO.H || 0.3;  // pixel per unita' del logo
    const px = (v) => (v * k).toFixed(1) + "px";
    fx = EFFECTS[Math.floor(vrand() * EFFECTS.length)];
    for (const e of pieces) e.el.style.transformOrigin = "";
    const T = fx.tracks(P, px);
    pose = (Math.max(...T.map((t) => t.end)) * L) + 60;
    anims = T.map((t) => t.el.el.animate(t.kf, { duration: L, iterations: Infinity, fill: "both" }));
    if (fx.shine) {
      anims.push(shine.animate([
        { offset: 0, opacity: 0, backgroundPosition: "100% 0" },
        { offset: 0.5, opacity: 0, backgroundPosition: "100% 0" },
        { offset: 0.52, opacity: 1, backgroundPosition: "100% 0", easing: "ease-in-out" },
        { offset: 0.74, opacity: 1, backgroundPosition: "0% 0" },
        { offset: 0.76, opacity: 0, backgroundPosition: "0% 0" },
        { offset: 1, opacity: 0, backgroundPosition: "0% 0" },
      ], { duration: L, iterations: Infinity, fill: "both" }));
    }
  };
  const api = {
    get effect() { return fx ? fx.name : null; },
    progress(f) {
      const n = f * RHOMBS;
      rhombs.forEach((e, i) => { e.classList.toggle("on", n >= i + 1); e.classList.toggle("now", n >= i && n < i + 1); });
    },
    gate() {
      return new Promise((done) => {
        if (!anims.length) return done();
        const ct = anims[0].currentTime, base = Math.floor(ct / L) * L;
        const plan = settlePlan(ct - base, pose);
        for (const a of anims) a.playbackRate = plan.rate;
        clearTimeout(timer);
        timer = setTimeout(() => {
          for (const a of anims) { a.pause(); a.playbackRate = 1; a.currentTime = base + plan.target; }
          done();
        }, plan.wait);
      });
    },
    // la posa e' raggiunta (per le prove)
    get settled() { return !anims.length || anims.every((a) => a.playState === "paused"); },
    hide: stop,
    show: start,
  };
  start();
  return api;
}

if (typeof document !== "undefined") window.dvLoad = setup();
