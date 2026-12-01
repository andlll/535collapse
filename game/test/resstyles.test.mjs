// [§9.270, richiesta dell'autore] Gli stili della miniera d'oro e delle due
// rovine di pietra: nell'editor (caselle, S sulle voci gia' messe, la
// convalida dei file), nella partita (lo stile della voce, lo sprite con poca
// pietra sotto meta', quello della risorsa che sparisce).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CATALOG, paletteItems, stylesOf, allowedObjects } from "../src/editmap.js";
import { newMap, validateMap, scenarioToRoom, RES_STYLES, RES_LOW } from "../src/mapfile.js";
import { World } from "../src/world.js";
import { Pathing } from "../src/pathing.js";
import { resource, dying } from "../src/civilians.js";

const objects = JSON.parse(readFileSync(new URL("../assets/objects.json", import.meta.url), "utf8"));
const atlas = JSON.parse(readFileSync(new URL("../assets/atlas.json", import.meta.url), "utf8"));
const I = (object, x, y, more = {}) => ({ object, x, y, scale_x: 1, scale_y: 1, rotation: 0, ...more });

test("§9.270 gli stili delle risorse nell'editor", () => {
  // il primo stile e' lo sprite dell'oggetto; tutti (e quelli con poca pietra) nell'atlas
  for (const [n, S] of Object.entries(RES_STYLES)) {
    assert.equal(S[0], objects[n].sprite, n);
    for (const s of [...S, ...S.map((q) => RES_LOW[q]).filter(Boolean)]) assert.ok(atlas.sprites[s], s);
  }
  assert.equal(RES_STYLES.miniera_oro.length, 5);
  // le caselle della scheda Risorse: una per oggetto, coi suoi stili
  const items = paletteItems(CATALOG.find((k) => k.key === "resources"), objects);
  assert.deepEqual(items.map((q) => q.key), ["miniera_oro", "pietra_grande", "pietr_piccolo", "castelloruin", "torreruin", "chiesaruin"]);
  assert.deepEqual(items[0].styles, RES_STYLES.miniera_oro.map((sprite) => ({ object: "miniera_oro", sprite })));
  assert.deepEqual(items[2].styles.map((q) => q.sprite), ["pietra_piccolo", "pietra_piccolo_b1"]);
  assert.equal(items[3].styles.length, 1);
  // "Sposta": S sulle voci gia' messe (senza sprite: la prima)
  assert.equal(stylesOf(I("miniera_oro", 0, 0), objects).at, 0);
  assert.equal(stylesOf(I("miniera_oro", 0, 0, { sprite: "miniera_b3" }), objects).at, 3);
  assert.equal(stylesOf(I("pietra_grande", 0, 0, { sprite: "pietra_grande_b1" }), objects).styles.length, 2);
  // la convalida: gli stili si', gli sprite con poca pietra o di altri no
  const allowed = allowedObjects();
  const map = (e) => ({ ...newMap(), instances: [e] });
  assert.equal(validateMap(map(I("miniera_oro", 900, 900, { sprite: "miniera_b4" })), allowed, objects).map.instances[0].sprite, "miniera_b4");
  assert.equal(validateMap(map(I("pietr_piccolo", 900, 900, { sprite: "pietra_piccolo_b1" })), allowed, objects).map.instances[0].sprite, "pietra_piccolo_b1");
  for (const [o, s] of [["pietra_grande", "pietra_grande_b2"], ["pietra_grande", "miniera_b1"], ["miniera_oro", "pietra_grande_b1"]]) {
    assert.ok(validateMap(map(I(o, 900, 900, { sprite: s })), allowed, objects).errors, o + " " + s);
  }
  // nella room lo sprite arriva dopo il gruppo (world.js loadRoom)
  const room = scenarioToRoom(map(I("miniera_oro", 900, 900, { sprite: "miniera_b2" })));
  assert.equal(room.instances.find((q) => q[0] === "miniera_oro")[8], "miniera_b2");
});

test("§9.270 gli stili delle risorse nella partita: poca pietra e la fine", () => {
  const box = { kind: 1, bbox: [0, 0, 155, 97], origin: [74, 45] };
  const O = {};
  for (const n of ["miniera_oro", "pietra_grande", "pietr_piccolo"]) O[n] = { sprite: objects[n].sprite, mask: "m", parents: [...(objects[n].parents || [])], depth: 0, solid: true };
  for (const n of ["miniera_morente", "pietra_grande_morente", "pietr_piccolo_morente"]) O[n] = { sprite: objects[n].sprite, mask: null, parents: [], depth: 0 };
  const w = new World({ objects: O, masks: { m: box }, assets: { sprites: {} }, g: {}, roomW: 4000, roomH: 4000 });
  const p = new Pathing(w, 4000, 4000);
  for (const n of ["miniera_oro", "pietra_grande", "pietr_piccolo"]) w.register(n, resource(p, n));
  for (const n of ["miniera_morente", "pietra_grande_morente", "pietr_piccolo_morente"]) w.register(n, dying());
  w.loadRoom([["miniera_oro", 500, 500, 1, 1, 0, -1, null, "miniera_b3"], ["pietra_grande", 1000, 1000, 1, 1, 0, -1],
              ["pietra_grande", 1500, 1500, 1, 1, 0, -1, null, "pietra_grande_b1"], ["pietr_piccolo", 2000, 2000, 1, 1, 0, -1],
              ["pietr_piccolo", 2500, 2500, 1, 1, 0, -1, null, "pietra_piccolo_b1"], ["miniera_oro", 3000, 3000, 1, 1, 0, -1, null, "alb3"]]);
  const [mine, g1, g2, p1, p2, odd] = w.instances.filter((i) => O[i.object] && !i.object.endsWith("morente"));
  assert.deepEqual([mine, g1, g2, p1, p2, odd].map((i) => i.sprite_index), ["miniera_b3", "pietra_grande1", "pietra_grande_b1", "pietra_piccolo", "pietra_piccolo_b1", "miniera"]);
  assert.equal(p1.fase, undefined); // la rovina piccola dell'originale: com'era
  // sotto meta' della pietra: lo sprite con poca pietra del suo stile
  for (const i of [g1, g2, p1, p2]) { i.stone = Math.floor(i.stone / 2) - 1; w.fire(i, "step"); }
  assert.deepEqual([g1, g2, p1, p2].map((i) => i.sprite_index), ["pietra_grande2", "pietra_grande_b2", "pietra_piccolo", "pietra_piccolo_b2"]);
  // finita: la risorsa che sbiadisce ha lo stesso aspetto
  const dead = (i) => { const n = w.instances.length; w.destroy(i); return w.instances.slice(n).find((q) => q.object.endsWith("morente")); };
  assert.deepEqual([mine, g1, g2, p1, p2].map((i) => dead(i).sprite_index), ["miniera_b3", "pietra_grande2", "pietra_grande_b2", "pietra_piccolo", "pietra_piccolo_b2"]);
});
