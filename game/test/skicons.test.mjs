// [§9.302] Le icone delle opzioni della schermaglia si rimpiccioliscono
// sugli schermi piccoli (menu.js skIconScale), ognuna quanto le serve: a
// 1280 x 720 e piu' come prima, a 1024 x 600 fra le scritte e le frecce
import { test } from "node:test";
import assert from "node:assert/strict";
import { skLayout, skIconScale } from "../src/menu.js";
import { SK_OPTIONS } from "../src/skirmish.js";

const all = () => Object.entries(SK_OPTIONS).flatMap(([key, o]) => o.values.map((v) => [key, v]));

test("§9.302 le icone della schermaglia in scala sugli schermi piccoli", () => {
  for (const [W, H] of [[1280, 720], [1366, 768], [1920, 1080]]) {
    const L = skLayout(W, H);
    for (const [key, v] of all()) assert.equal(skIconScale(L.cw, L.ch, key, v), 1, `${W}x${H} ${key} ${v}`);
  }
  const L = skLayout(1024, 600);
  const k = (key, v) => skIconScale(L.cw, L.ch, key, v);
  assert.ok(k("pop", 99) < 1);           // la piu' alta
  assert.ok(k("resources", "high") < 1); // la piu' larga
  for (const [key, v] of all()) assert.ok(k(key, v) >= 0.3 && k(key, v) <= 1, `${key} ${v}`);
  // stretto ma alto (1024 x 768): solo la larghezza conta
  const T = skLayout(1024, 768);
  assert.ok(skIconScale(T.cw, T.ch, "resources", "high") < 1);
  assert.equal(skIconScale(T.cw, T.ch, "victory", "conquest"), 1);
});

// [§9.303] le scritte dei parametri: in scala solo se non ci stanno
test("§9.303 le scritte della schermaglia in scala se non ci stanno", async () => {
  const { fitScale } = await import("../src/menu.js");
  assert.equal(fitScale(100, 150), 1);
  assert.equal(fitScale(150, 150), 1);
  assert.equal(fitScale(200, 150), 0.75);
  assert.equal(fitScale(200, 0), 1);
});
