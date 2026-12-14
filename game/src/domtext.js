// Testo dei messaggi HTML (caricamento, avvisi del motore, conferme dei
// salvataggi) col font del gioco. [Correzione decisa dall'autore, §6.1
// n.86] Il font (Seagram tfb) c'e' solo come bitmap nell'atlas `gui`
// (tools/05_atlas.py), non come TTF: qui si disegnano i suoi glifi in un
// canvas 2D, senza WebGL, cosi' anche l'avviso "WebGL2 assente" lo usa.
// Finche' l'immagine non e' pronta l'elemento resta invisibile (prima si
// vedeva il testo nel font di sistema che a meta' caricamento cambiava);
// se il font non arriva (errore, o piu' di FONT_WAIT ms) si mostra il
// testo semplice.

import { fontSheet, plain } from "./draw.js";

let font = null;      // { atlas, imgs: pagina -> immagine } quando pronto
let loading = null;
let gaveUp = false;   // il font non arriva: testo semplice
const pending = new Map(); // elemento -> [testo, opzioni]
const FONT_WAIT = 4000;

function flush() {
  for (const [el, [text, opts]] of pending) {
    if (font) setDomText(el, text, opts);
    el.style.visibility = "";
  }
  pending.clear();
}

export function loadDomFont(base = "assets/") {
  if (loading) return loading;
  const timer = setTimeout(() => { if (!font) { gaveUp = true; flush(); } }, FONT_WAIT);
  loading = (async () => {
    const atlas = await (await fetch(base + "atlas.json")).json();
    // [§9.304] le pagine dei fogli a 1x e di quelli per la densita' dello
    // schermo (fontSheet)
    const need = new Set();
    for (const f of Object.values(atlas.fonts)) {
      for (const sp of [f.sprite, fontSheet(f, density()).sprite]) {
        const fr = atlas.sprites[sp] && atlas.sprites[sp].frames[0];
        if (fr) need.add(fr.page || 0);
      }
    }
    const imgs = new Map();
    await Promise.all([...need].map(async (p) => {
      const img = new Image();
      img.src = base + atlas.groups.gui.pages[p].file;
      await img.decode();
      imgs.set(p, img);
    }));
    font = { atlas, imgs };
  })().catch(() => { gaveUp = true; }).finally(() => { clearTimeout(timer); flush(); });
  return loading;
}

const density = () => Math.min(window.devicePixelRatio || 1, 2);

// Scrive `text` in `el` col font `opts.font` (GUI_1, overdue, gui_sblocco),
// colore CSS `opts.colour`, a capo entro `opts.width` pixel CSS.
export function setDomText(el, text, opts = {}) {
  el.setAttribute("aria-label", text);
  if (!font) {
    el.textContent = text;
    // in attesa del font: invisibile (se il font sta arrivando)
    if (loading && !gaveUp) {
      el.style.visibility = "hidden";
      pending.set(el, [text, opts]);
    } else el.style.visibility = "";
    return;
  }
  el.style.visibility = "";
  const f = font.atlas.fonts[opts.font || "overdue"];
  const width = opts.width || 600;
  const adv = (ch) => (f.glyphs[ch.charCodeAt(0)] || [0, 0, 0, 0, 0])[4];
  const measure = (s) => [...s].reduce((a, ch) => a + adv(ch), 0);
  const lines = [];
  for (const para of plain(String(text)).split("\n")) {
    let cur = "";
    for (const word of para.split(" ")) {
      const next = cur ? cur + " " + word : word;
      if (cur && measure(next) > width) { lines.push(cur); cur = word; } else cur = next;
    }
    lines.push(cur);
  }
  const lh = f.height;
  const W = Math.max(1, Math.ceil(Math.max(...lines.map(measure))));
  const H = lines.length * lh;
  const k = density();
  // [§9.304] il foglio per la densita' dello schermo, se la sua pagina c'e'
  const frameOf = (sp) => font.atlas.sprites[sp] && font.atlas.sprites[sp].frames[0];
  let sh = fontSheet(f, k), fr = sh.k !== 1 ? frameOf(sh.sprite) : null;
  if (!fr || !font.imgs.has(fr.page || 0)) { sh = null; fr = frameOf(f.sprite); }
  const img = font.imgs.get(fr.page || 0), spr = fr.rect;
  const cv = document.createElement("canvas");
  cv.width = Math.ceil(W * k);
  cv.height = Math.ceil(H * k);
  cv.style.width = W + "px";
  cv.style.height = H + "px";
  cv.style.display = "block";
  cv.style.margin = opts.center === false ? "0" : "0 auto";
  const ctx = cv.getContext("2d");
  ctx.scale(k, k);
  lines.forEach((line, n) => {
    let x = Math.round((opts.center === false ? 0 : (W - measure(line)) / 2) * k) / k; // §9.304: sui pixel veri
    for (const ch of line) {
      const g = f.glyphs[ch.charCodeAt(0)];
      if (!g) continue;
      const h = sh ? sh.glyphs[ch.charCodeAt(0)] : null;
      if (h) {
        const [gx, gy, gw, gh, off, yoff] = h, q = 1 / sh.k;
        ctx.drawImage(img, spr[0] + gx, spr[1] + gy, gw, gh, x + off * q, n * lh + yoff * q, gw * q, gh * q);
      } else if (!sh) {
        const [gx, gy, gw, gh, , off, yoff = 0] = g;
        if (gw && gh) ctx.drawImage(img, spr[0] + gx, spr[1] + gy, gw, gh, x + off, n * lh + yoff, gw, gh);
      }
      x += g[4];
    }
  });
  // i glifi sono bianchi: si colorano tenendo solo la loro forma
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = opts.colour || "#fff";
  ctx.fillRect(0, 0, W, H);
  el.replaceChildren(cv);
}
