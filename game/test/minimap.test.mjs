// Minimappa (minimap.js, §9.109-§9.110): icone per oggetto, angoli del
// riquadro della view che negli angoli della minimappa ne seguono la curva.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mmIcon, isWall, viewRadii } from "../src/minimap.js";

test("icone per oggetto, mura e porte linee", () => {
  assert.equal(mmIcon("casa"), "mm_casa");
  assert.equal(mmIcon("enemy_house"), "mm_casa");
  assert.equal(mmIcon("enemy_mulino"), "mm_barn");
  assert.equal(mmIcon("monastero"), "mm_chiesa");
  assert.equal(mmIcon("castello_fond"), "mm_castello");
  assert.equal(mmIcon("oodl"), null);
  // [§9.110] le risorse; le rovine non sono castelli, torri, chiese
  assert.equal(mmIcon("miniera_oro"), "mm_miniera");
  assert.equal(mmIcon("pietr_piccolo"), "mm_stone");
  assert.equal(mmIcon("castelloruin"), "mm_ruin");
  assert.equal(mmIcon("torreruin"), "mm_ruin");
  assert.ok(isWall("mura_ori_fond") && isWall("enemy_porta_vert") && !isWall("casa"));
});

test("riquadro della view: raggio 5, e negli angoli quello della minimappa", () => {
  const P = [20, 500, 253, 700], R = 40;
  // in mezzo: tutti 5
  assert.deepEqual(viewRadii(100, 550, 150, 600, ...P, R), [5, 5, 5, 5]);
  // nell'angolo in alto a sinistra (tocca i due lati): lo stesso raggio
  assert.deepEqual(viewRadii(20, 500, 80, 540, ...P, R), [R, 5, 5, 5]);
  // a 10 px dai due lati: concentrico (raggio 30)
  assert.equal(viewRadii(30, 510, 90, 550, ...P, R)[0], 30);
  // in basso a destra
  assert.deepEqual(viewRadii(200, 660, 253, 700, ...P, R), [5, 5, R, 5]);
});

// [§9.156, richiesta dell'autore] nella partita a due chi gioca il blu vede
// blu i suoi e marroni quelli del rosso; il rosso (e il gioco in singolo)
// come sempre: i suoi marroni, gli altri blu
test("§9.156 minimappa: i colori dalla parte di chi guarda", async () => {
  const { MM, sideColours } = await import("../src/minimap.js");
  assert.deepEqual(sideColours({}), [MM.ally, MM.enemy]);
  assert.deepEqual(sideColours({ mp: { local: 1 } }), [MM.ally, MM.enemy]);
  assert.deepEqual(sideColours({ mp: { local: 2 } }), [MM.enemy, MM.ally]);
});

// [§9.264] la montagna che sborda: il quad ritagliato al rettangolo della
// mappa, con gli uv della parte che resta
test("§9.264 le montagne ritagliate ai bordi della minimappa", async () => {
  const { clipQuad } = await import("../src/minimap.js");
  // dentro: com'e'
  assert.deepEqual(clipQuad(10, 10, 30, 20, 40, 20, 0, 0, 100, 100), [10, 10, 30, 20, 0, 0, 40, 20]);
  // fuori a sinistra e in alto per meta': resta la meta' in basso a destra
  assert.deepEqual(clipQuad(-10, -5, 10, 5, 40, 20, 0, 0, 100, 100), [0, 0, 10, 5, 20, 10, 40, 20]);
  // tutta fuori: niente
  assert.equal(clipQuad(-30, 10, -5, 20, 40, 20, 0, 0, 100, 100), null);
});

// [§9.266] le mura nella minimappa tagliate lungo il bordo arrotondato
test("§9.266 le mura tagliate al rettangolo arrotondato", async () => {
  const { clipWallRR } = await import("../src/minimap.js");
  const R = [0, 0, 200, 400]; // raggi 40
  assert.deepEqual(clipWallRR(100, 50, 100, 150, ...R), [100, 50, 100, 150]); // dentro: com'e'
  assert.deepEqual(clipWallRR(100, -20, 100, 30, ...R), [100, 0, 100, 30]); // sopra il bordo: dal bordo
  const c = clipWallRR(5, -20, 5, 100, ...R); // vicino all'angolo: comincia piu' giu', sulla curva
  const want = 40 * (1 - Math.sqrt(1 - (35 / 40) ** 2));
  assert.ok(Math.abs(c[1] - want) < 1e-9 && c[3] === 100);
  assert.equal(clipWallRR(-5, 10, -5, 100, ...R), null); // fuori a sinistra
  const h = clipWallRR(-30, 2, 60, 2, ...R); // in alto, quasi sul bordo: comincia dentro la curva
  assert.ok(h[0] > 20 && h[2] === 60);
  assert.equal(clipWallRR(-30, 0, 2, 0, ...R), null); // tutto nell'angolo tagliato
});
