// [§9.317] Le mura in partita oltre il bordo della mappa: il tratto mezzo
// fuori si costruisce (nessun controllo lo ferma), ma non diventa porta; e
// il prolungamento dritto a destra (0 gradi esatti) ha la sua anteprima.
// node --test, nessuna dipendenza.
import { test } from "node:test";
import assert from "node:assert/strict";
import { wallOffMap, wallExtender, gateAction, EDGE_TOL } from "../src/walls.js";

test("§9.317 un tratto mezzo fuori non diventa porta", () => {
  const box = { a: [100, 100, 500, 140], out: [4800, 100, 5200, 140], top: [100, -150, 140, 200], flush: [-EDGE_TOL, 100, 400, 140] };
  const w = { roomW: 5000, roomH: 5000, bbox: (m) => box[m.k] };
  assert.equal(wallOffMap(w, { k: "a" }), false);
  assert.equal(wallOffMap(w, { k: "out" }), true);
  assert.equal(wallOffMap(w, { k: "top" }), true);
  assert.equal(wallOffMap(w, { k: "flush" }), false, "a filo del bordo: dentro");
  // il comando "porta": solo il tratto tutto dentro, e solo lui paga
  const made = [], gone = [];
  const walls = { mura_ori: [{ id: 1, k: "a", x: 300, y: 120, selected: 1 }, { id: 2, k: "out", x: 5000, y: 120, selected: 1 }], mura_vert: [{ id: 3, k: "top", x: 120, y: 20, selected: 1 }] };
  const W2 = { ...w, g: { gold: 1000 }, byIds: (ids, n) => (walls[n] || []).filter((m) => ids.includes(m.id)),
    create: (n, x, y) => made.push([n, x, y]), destroy: (m) => gone.push(m.id) };
  gateAction(W2, { ids: [1, 2, 3] });
  assert.deepEqual(made, [["porta_ori", 300, 120]]);
  assert.deepEqual(gone, [1]);
  assert.equal(W2.g.gold, 900);
});

test("§9.317 il prolungamento dritto a destra (0 gradi)", () => {
  for (const [name, dx, dy] of [["muraplacer_od", 217, 0], ["muraplacer_va", 218, 54], ["muraplacer_vb", 218, 0]]) {
    const made = [];
    const w = { mouse: { x: 1500, y: 1000 }, number: () => 0, all: () => [], create: (n, x, y) => made.push([n, x, y]), destroy() {} };
    const b = wallExtender(name), i = { x: 1000, y: 1000 };
    b.create(i); b.step(i, w);
    assert.deepEqual(made, [["oosl", 1000 + dx, 1000 + dy]], name);
  }
});
