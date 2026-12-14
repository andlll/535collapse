// [§9.304] I fogli del font ad alta densita': scelta del foglio e testo
// disegnato a 1/k sui pixel veri, con l'impaginazione del foglio a 1x.
import test from "node:test";
import assert from "node:assert/strict";
import { Draw, fontSheet } from "../src/draw.js";

// "AB": A larga 10 (avanza 12), B senza foglio hi; spazio solo avanzamento
const FONT = {
  sprite: "__font_F", height: 20,
  glyphs: { 65: [0, 0, 10, 16, 12, -1, 0], 66: [10, 0, 9, 16, 11, 0, 0], 32: [0, 0, 0, 0, 5, 0, 0] },
  hi: [
    { k: 1.5, sprite: "__font_F@1.5", glyphs: { 65: [0, 0, 15, 22, -1, 2], 66: [20, 0, 14, 22, 0, 2] } },
    { k: 2, sprite: "__font_F@2", glyphs: { 65: [0, 0, 20, 30, -2, 3], 66: [30, 0, 18, 30, 0, 3] } },
  ],
};

function setup(dens, loaded = () => true) {
  const quads = [];
  const r = { pixelScale: () => dens, quad: (tex, x0, y0, x1, y1, x2, y2, x3, y3, u0, v0, u1, v1) => quads.push({ tex, x0, y0, x2, y2, u0, v0, u1, v1 }) };
  const a = { atlas: { fonts: { F: FONT } }, frame: (name) => (loaded(name) ? { f: { rect: [100, 200] }, tex: name } : null) };
  const d = new Draw(r, a);
  d.setFont("F");
  return { d, quads };
}

test("fontSheet: 1x fino a densita' 1, poi il foglio piu' piccolo che basta", () => {
  assert.equal(fontSheet(FONT, 1).k, 1);
  assert.equal(fontSheet(FONT, 0.7).k, 1);
  assert.equal(fontSheet(FONT, 1.25).k, 1.5);
  assert.equal(fontSheet(FONT, 1.5).k, 1.5);
  assert.equal(fontSheet(FONT, 1.75).k, 2);
  assert.equal(fontSheet(FONT, 3).k, 2);
  assert.equal(fontSheet({ sprite: "x", glyphs: {} }, 2).k, 1); // atlas vecchio, senza "hi"
});

test("densita' 1: il foglio a 1x come prima", () => {
  const { d, quads } = setup(1);
  d.text(10.4, 20.6, "AB");
  assert.deepEqual(quads.map((q) => [q.tex, q.x0, q.y0, q.x2, q.y2, q.u0, q.v0]),
    [["__font_F", 9, 21, 19, 37, 100, 200], ["__font_F", 22, 21, 31, 37, 110, 200]]);
});

test("densita' 2: il foglio a 2x disegnato a meta', l'avanzamento del foglio a 1x", () => {
  const { d, quads } = setup(2);
  d.text(10.4, 20.6, "A B");
  // 10.4 e 20.6 arrotondati ai mezzi pixel CSS (pixel veri): 10.5, 20.5
  assert.deepEqual(quads.map((q) => [q.tex, q.x0, q.y0, q.x2, q.y2, q.u0, q.u1]),
    [["__font_F@2", 9.5, 22, 19.5, 37, 100, 120], ["__font_F@2", 27.5, 22, 36.5, 37, 130, 148]]);
  assert.equal(d.stringWidth("A B"), 28); // impaginazione invariata
});

test("densita' 1,25 e testo in scala: il foglio a 1,5x; senza la sua pagina, quello a 1x", () => {
  let { d, quads } = setup(1.25);
  d.text(0, 0, "A");
  assert.equal(quads[0].tex, "__font_F@1.5");
  ({ d, quads } = setup(1));
  d.textTransformed(0, 0, "A", 2);
  assert.equal(quads[0].tex, "__font_F@2");
  ({ d, quads } = setup(2, (n) => !n.includes("@")));
  d.text(0, 0, "A");
  assert.deepEqual([quads[0].tex, quads[0].x2 - quads[0].x0], ["__font_F", 10]);
});
