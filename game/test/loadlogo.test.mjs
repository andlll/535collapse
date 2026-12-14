// [§9.305] Il logo della schermata di caricamento: i pezzi ricalcati
// (logodata.js, tools/26_logo.py), i cinque effetti e la fermata nella posa.
import test from "node:test";
import assert from "node:assert/strict";
import { LOGO } from "../src/logodata.js";
import { EFFECTS, settlePlan, L, OUT } from "../src/loadlogo.js";

test("i 17 pezzi: tre facce, mtFUJI, SOFTWARE", () => {
  const by = (g) => LOGO.pieces.filter((p) => p.g === g).map((p) => p.n).join("");
  assert.equal(by("cubo"), "sxaltodx");
  assert.equal(by("mtfuji"), "mtFUJI");
  assert.equal(by("software"), "SOFTWARE");
  for (const p of LOGO.pieces) {
    assert.match(p.d, /^M[\d. ]+[CL]/);
    const [x, y, w, h] = p.b;
    assert.ok(x >= LOGO.X0 && y >= LOGO.Y0 && x + w <= LOGO.X0 + LOGO.W && y + h <= LOGO.Y0 + LOGO.H, p.n);
  }
});

test("cinque effetti: ogni pezzo ha la sua traccia, la posa prima dell'uscita", () => {
  assert.equal(EFFECTS.length, 5);
  const fake = (p) => ({ el: { style: {} }, p, cx: p.b[0] + p.b[2] / 2 - LOGO.X0, cy: p.b[1] + p.b[3] / 2 - LOGO.Y0 });
  const all = LOGO.pieces.map(fake);
  const by = (n, g) => all.find((e) => e.p.n === n && e.p.g === g);
  const P = { alto: by("alto", "cubo"), sx: by("sx", "cubo"), dx: by("dx", "cubo"),
              word: all.filter((e) => e.p.g === "mtfuji"), soft: all.filter((e) => e.p.g === "software"), all, jx: 400, jy: 400 };
  for (const fx of EFFECTS) {
    const T = fx.tracks(P, (v) => v.toFixed(1) + "px");
    assert.equal(new Set(T.map((t) => t.el)).size, 17, fx.name);
    for (const t of T) {
      const off = t.kf.map((k) => k.offset);
      assert.deepEqual(off, [...off].sort((a, b) => a - b), fx.name);
      assert.equal(off[0], 0); assert.equal(off[off.length - 1], 1);
      assert.ok(t.end < OUT, fx.name);
    }
  }
});

test("la fermata: avanti fino alla posa, ferma in posa, indietro dall'uscita", () => {
  const pose = 2400;
  assert.deepEqual(settlePlan(1000, pose), { target: pose, wait: 1400, rate: 1 });
  assert.deepEqual(settlePlan(3000, pose), { target: 3000, wait: 0, rate: 1 });
  const back = settlePlan(L - 100, pose);
  assert.equal(back.target, pose); assert.ok(back.rate < 0); assert.ok(back.wait < 1000);
});

// [§9.306] il logo di vetro del menu principale in alto a destra: il logo
// (la tela meno il margine della distanza) a STUDIO_LOGO.margin px dal
// bordo destro e da quello in alto, alto fra min e max px
import { studioLogoBox, STUDIO_LOGO } from "../src/menu.js";
test("§9.306 il logo di vetro in alto a destra", () => {
  const sprite = { width: 302, height: 384 }, L = STUDIO_LOGO;
  for (const [W, H, h] of [[1280, 720, 115], [1920, 1080, 140], [1024, 600, 96], [800, 400, 80]]) {
    const b = studioLogoBox(W, H, sprite), sc = b.h / sprite.height;
    assert.ok(Math.abs(b.h - L.pad * 2 * sc - h) < 0.5, `${W}x${H}`);
    assert.ok(Math.abs(b.x + b.w - L.pad * sc - (W - L.margin)) < 1e-6);
    assert.ok(Math.abs(b.y + L.pad * sc - L.margin) < 1e-6);
  }
});
