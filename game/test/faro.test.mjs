// [§9.293] Il faro delle campagne: edificio speciale senza punti vita
// (natural_parent, solido), a fette come il corpo del monastero; il cappello
// (cupola e colonnine davanti della lanterna) davanti a tutte le fette e il
// fuoco della lanterna fra i due; ostacolo, ferma le frecce, illumina la
// notte; nella scheda Speciali dell'editor (il cappello no: lo crea il faro).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { World } from "../src/world.js";
import { Pathing, GRID } from "../src/pathing.js";
import { Particles } from "../src/particles.js";
import { lighthouse, LANTERN } from "../src/props.js";
import { nightLights } from "../src/fog.js";
import { fireStarterCreate } from "../src/effects.js";
import { SPECIAL_OBJECTS, catalogObjects } from "../src/editmap.js";

const OBJECTS = new URL("../assets/objects.json", import.meta.url);
const MASKS = new URL("../assets/masks.json", import.meta.url);
const ATLAS = new URL("../assets/atlas.json", import.meta.url);
const skip = !existsSync(OBJECTS) || !existsSync(MASKS);

function mk() {
  const objects = JSON.parse(readFileSync(OBJECTS, "utf8")), masks = JSON.parse(readFileSync(MASKS, "utf8"));
  const w = new World({ objects, masks: masks.sprites, assets: { sprites: {} }, g: { frame: 0, night: 1 }, roomW: 4000, roomH: 4000 });
  w.particles = new Particles();
  const p = new Pathing(w, 4000, 4000);
  w.path = p;
  w.register("faro", lighthouse(objects.faro));
  return { w, p, objects };
}

test("§9.293 gli oggetti: faro speciale senza punti vita, a fette; il cappello sulla stessa tela", { skip }, () => {
  const objects = JSON.parse(readFileSync(OBJECTS, "utf8"));
  const f = objects.faro, c = objects.faro_cappello;
  assert.deepEqual(f.parents, ["natural_parent"]);
  assert.equal(f.solid, true);
  assert.equal(f.slices.length, 10); // 632 px in fette da 64
  assert.deepEqual(c.parents, []);
  assert.equal(c.solid, false);
  assert.ok(SPECIAL_OBJECTS.includes("faro") && catalogObjects().includes("faro"));
  assert.ok(!catalogObjects().includes("faro_cappello"));
  if (existsSync(ATLAS)) {
    const a = JSON.parse(readFileSync(ATLAS, "utf8")).sprites;
    assert.deepEqual(a.faro_cappello.origin, a.faro.origin); // sovrapposto al cappello del faro
    assert.deepEqual([a.faro.width, a.faro.height], [a.faro_cappello.width, a.faro_cappello.height]);
    // la lanterna sotto la cupola del cappello, fra le sue colonnine
    const [tx, ty, tw, th] = a.faro_cappello.frames[0].trim, [ox, oy] = a.faro.origin;
    const lx = ox + LANTERN[0], ly = oy + LANTERN[1];
    assert.ok(lx > tx && lx < tx + tw && ly > ty && ly < ty + th, `lanterna ${lx},${ly} nel cappello ${tx},${ty},${tw},${th}`);
  }
});

test("§9.293 nel mondo: fette, cappello davanti, fuoco in mezzo; ostacolo e frecce", { skip }, () => {
  const { w, p } = mk();
  const i = w.create("faro", 2000, 2000);
  assert.equal(i.fette.length, 10);
  const back = Math.min(...i.fette.map((f) => f.depth));
  const cap = [...w.all("faro_cappello")];
  assert.equal(cap.length, 1);
  assert.ok(cap[0].depth < back, "il cappello davanti a tutte le fette");
  assert.ok(i.fire_ps.depth < back && i.fire_ps.depth > cap[0].depth, "il fuoco fra le fette e il cappello");
  assert.equal(i.life, undefined); // niente punti vita
  // ostacolo (la maschera della base) e ferma le frecce
  p.initCost();
  assert.equal(p.costAt(Math.floor(2000 / GRID), Math.floor(2000 / GRID)), 1000); // la base
  assert.equal(p.costAt(Math.floor(2000 / GRID), Math.floor(1500 / GRID)), 0);     // sopra la base: la torre non e' ostacolo
  assert.equal(w.blocksShots(i), true);
  assert.equal(w.shotClear(2000, 2200, 2000, 1800), false);
  // il fuoco: acceso con la lanterna nella view, spento fuori
  const [lx, ly] = i.lantern;
  assert.deepEqual([lx, ly], [2000 + LANTERN[0], 2000 + LANTERN[1]]);
  w.cam = { x: lx - 500, y: ly - 300, w: 1000, h: 600 };
  for (let k = 0; k < 30; k++) { w.fire(i, "step"); w.particles.step(); }
  assert.ok(i.fire_ps.parts.length > 10, "fiamme nella lanterna: " + i.fire_ps.parts.length);
  for (const q of i.fire_ps.parts) assert.ok(Math.abs(q.x - lx) < 70 && q.y < ly + 10 && q.y > ly - 80, "vicino alla lanterna");
  // la fiamma e' quella delle fiaccole delle case (la torcia del palo), piu'
  // grande: stessi colori, alpha, direzione, additiva
  const torch = { x: 0, y: 0 };
  fireStarterCreate(torch, w, true);
  const T = torch.fire_part, F = i.fire_part;
  for (const k of ["shape", "colour", "alpha", "direction", "additive"]) assert.deepEqual(F[k], T[k], k);
  assert.ok(F.size[0] > T.size[0] && F.size[1] > T.size[1]);
  w.particles.systemDestroy(torch.fire_ps);
  w.cam = { x: 0, y: 0, w: 800, h: 600 };
  for (let k = 0; k < 80; k++) { w.fire(i, "step"); w.particles.step(); }
  assert.equal(i.fire_ps.parts.length, 0, "fuori dalla view si spegne");
  // la luce della notte alla lanterna
  // la luce: come le fiaccole, con la notte che scende (di giorno niente)
  assert.ok(nightLights(w).some(([x, y, s]) => x === lx && y === ly && s > 8)); // ampia: oltre la base
  w.g.night = 0;
  assert.ok(!nightLights(w).some(([x, y]) => x === lx && y === ly));
  w.g.night = 0.55; // a meta' della salita delle fiaccole (0,3 - 0,8)
  const half = nightLights(w).find(([x, y]) => x === lx && y === ly);
  assert.ok(half && half[2] > 4 && half[2] < 5, "a meta': " + (half && half[2]));
  w.g.night = 1;
  // specchiato: la lanterna dall'altra parte
  const m = w.create("faro", 3000, 3000, { sx: -1 });
  assert.equal(m.lantern[0], 3000 - LANTERN[0]);
  // distrutto: via fette, cappello e fuoco
  w.destroy(i);
  assert.ok(i.fette === null && !cap[0].alive && !i.fire_ps.alive);
});
