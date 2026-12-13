// [§9.297] Gli effetti della sconfitta a tempo col suono (endfx.js): la
// lettura dell'inviluppo (tools/18_audio.py), il momento in cui compare il
// glifo, il glifo che si raffredda, il fuoco che resta acceso a suono finito.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { envAt, appearAt, EndFx, DEFEAT_FX } from "../src/endfx.js";
import { audio } from "../src/audio.js";

const env = {
  fps: 10,
  tutto: [0, 50, 100, 80, 40, 20],
  basso: [0, 0, 100, 0, 0, 0],
  medio: [0, 0, 0, 0, 0, 0],
  alto: [0, 0, 0, 0, 0, 0],
  colpi: { basso: [0.13], medio: [], alto: [0.17, 0.33, 0.77, 0.97, 1.5] },
};

test("§9.297 l'inviluppo: lineare fra due valori, 0 fuori", () => {
  assert.equal(envAt(env, "tutto", 0.1), 0.5);
  assert.equal(envAt(env, "tutto", 0.15), 0.75);
  assert.equal(envAt(env, "tutto", 0.5), 0.2); // l'ultimo valore
  assert.equal(envAt(env, "tutto", 0.7), 0);   // a suono finito
  assert.equal(envAt(env, "tutto", -1), 0);
  assert.equal(envAt(null, "tutto", 0.2), 0);
  assert.equal(envAt(env, "nessuna", 0.2), 0);
});

test("§9.297 il glifo compare sul primo colpo dopo appearFrom", () => {
  assert.equal(appearAt(env, 0.6), 0.77);
  assert.equal(appearAt(env, 2), 2);     // nessun colpo entro un secondo
  assert.equal(appearAt(null, 0.6), 0.6);
});

test("§9.297 il glifo: rovente quando compare, scuro a coolUntil", () => {
  const saved = audio.envelope;
  audio.envelope = () => env;
  try {
    const fx = new EndFx("sconfitta");
    assert.equal(fx.appear, 0.77);
    assert.equal(fx.glyphAt(0.5).k, 0);
    assert.equal(fx.glyphAt(fx.appear).colour, DEFEAT_FX.hot);
    assert.equal(fx.glyphAt(fx.appear + DEFEAT_FX.appearIn).k, 1);
    assert.equal(fx.glyphAt(DEFEAT_FX.coolUntil).colour, DEFEAT_FX.cold);
    assert.equal(fx.glyphAt(10).colour, DEFEAT_FX.cold);
    // il fuoco: il volume finche' c'e' il suono, poi resta a rest
    assert.equal(fx.level(0.2), 1);
    assert.equal(fx.level(10), DEFEAT_FX.rest);
  } finally {
    audio.envelope = saved;
  }
});

test("§9.297 senza inviluppo (audio spento) l'effetto va lo stesso", () => {
  const saved = audio.envelope;
  audio.envelope = () => null;
  try {
    const fx = new EndFx("sconfitta");
    assert.equal(fx.appear, DEFEAT_FX.appearFrom);
    const L = EndFx.layout(1280, 720, 20);
    for (let t = 0; t <= 4; t += 1 / 60) fx.update(t, L);
    assert.ok(fx.parts.length > 0);
    assert.equal(fx.level(10), DEFEAT_FX.rest);
  } finally {
    audio.envelope = saved;
  }
});

test("§9.297 il glifo non e' piu' alto di un terzo dello schermo", () => {
  assert.ok(EndFx.layout(1280, 720, 0).size <= 720 * 0.34 + 1e-9);
  assert.equal(EndFx.layout(1920, 1600, 0).size, DEFEAT_FX.size);
});

test("§9.297 audio.json chiede l'inviluppo dei suoni della fine, nuovi.json i disegni", () => {
  const a = readFileSync(new URL("../../nuovi/audio/audio.json", import.meta.url), "utf8");
  for (const n of ["vittoria", "sconfitta"]) assert.match(a, new RegExp(`"${n}": \\{[^}]*"inviluppo": true`));
  const nj = JSON.parse(readFileSync(new URL("../../nuovi/nuovi.json", import.meta.url), "utf8"));
  const sp = nj.sprites || nj;
  assert.equal(sp.glifo_sconfitta.fotogrammi.length, 32);
  for (const n of ["glifo_sconfitta_alone", "fx_morbida", "fx_lingua"]) assert.ok(sp[n], n);
});
