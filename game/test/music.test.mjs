// [§9.143] Il mix della musica (music.js): il field secondo l'ora del giorno,
// il drone secondo la popolazione, gli archi costanti.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fieldLevel, musicLevels, MUSIC } from "../src/music.js";

const mgr = (a0, a1, dayLen = 4000) => ({ al: { get: (i) => (i === 0 ? a0 : a1) }, dayLen });
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test("field: pieno all'alba, scende col giorno, zitto di notte, risale all'alba", () => {
  near(fieldLevel(mgr(4000, -1), { night: -0.003 }), 1);            // appena dopo l'alba
  near(fieldLevel(mgr(2000, -1), { night: -0.003 }), 0.5);          // meta' giorno
  near(fieldLevel(mgr(1, -1), { night: -0.003 }), 1 / 4000);        // al tramonto
  near(fieldLevel(mgr(1, -1), { night: 0.5 }), MUSIC.fieldNight);   // tramonto in corso
  near(fieldLevel(mgr(-1, 1500), { night: 1 }), MUSIC.fieldNight);  // notte
  near(fieldLevel(mgr(-1, 1), { night: 0.25 }), 0.75);              // alba in corso: risale
  near(fieldLevel(mgr(6000, -1, 6000), { night: 0 }), 1);           // il primo giorno (6000 passi)
  near(fieldLevel(mgr(-1, -1), { night: 0 }), 1);                   // "sempre giorno": niente ciclo
  near(fieldLevel(mgr(5000, -1, 4000), { night: 0 }), 1);           // giorno piu' lungo del previsto (salvataggio)
});

test("drone con la popolazione, archi costanti", () => {
  near(musicLevels(mgr(4000, -1), { night: 0, pop: 0 }).musica_drone, 0);
  near(musicLevels(mgr(4000, -1), { night: 0, pop: MUSIC.droneFull / 2 }).musica_drone, 0.5);
  near(musicLevels(mgr(4000, -1), { night: 0, pop: 99 }).musica_drone, 1);
  near(musicLevels(mgr(4000, -1), { night: 1, pop: 10 }).musica_archi, 1);
});

// [§9.161] il brano 2 e la scaletta dei brani
import { musicPlan, combat, BRANI } from "../src/music.js";
import { planAt } from "../src/audio.js";

test("§9.161 la scaletta: lvl01 solo il brano 2, schermaglie a turno dal brano 1, lvl03 e lvl05 dal 2", () => {
  assert.deepEqual(musicPlan("lvl01").segs, [["loop2", Infinity]]);
  assert.deepEqual(musicPlan("match").segs, [["loop1", Infinity]]);
  assert.deepEqual(musicPlan("lvl02").segs, [["loop1", 294], ["loop2", 320]]); // (§9.281: era il solo brano 1)
  // turni di giri interi, il piu' vicino possibile a 5 minuti
  // ([§9.277] i tre brani a turno)
  // ([§9.328] e il 5, in un ordine a caso: con rnd ~1 l'ordine resta questo)
  const keep = { rnd: () => 0.999 };
  assert.deepEqual(musicPlan("sk_padus", null, keep).segs, [["loop1", 294], ["loop2", 320], ["loop3", 306], ["loop5", 300]]);
  assert.deepEqual(musicPlan("lvl03").segs, [["loop2", 320], ["loop1", 294]]);
  assert.equal(musicPlan("lvl05").full, true);
  assert.equal(musicPlan("lvl03").full, false);
  const p = musicPlan("sk_padus", null, keep);
  assert.deepEqual(planAt(p, 10), { brano: "loop1", start: 0, key: "0:0", full: false, played: 0 });
  assert.deepEqual(planAt(p, 300), { brano: "loop2", start: 294, key: "0:1", full: false, played: 0 });
  assert.deepEqual(planAt(p, 614 + 5), { brano: "loop3", start: 614, key: "0:2", full: false, played: 0 });
  // ([§9.278] played: quanto il brano ha gia' suonato nei giri prima)
  assert.deepEqual(planAt(p, 920 + 5), { brano: "loop5", start: 920, key: "0:3", full: false, played: 0 });
  assert.deepEqual(planAt(p, 1220 + 5), { brano: "loop1", start: 1220, key: "1:0", full: false, played: 294 });
  assert.equal(planAt(p, 1220 + 614 + 5).played, 306);
  assert.equal(planAt(musicPlan("lvl05"), 5).full, true);
  assert.equal(planAt(musicPlan("lvl05"), 614 + 5).full, false); // il secondo giro del brano 2 no
  assert.equal(planAt(musicPlan("lvl01"), 5000).brano, "loop2");
  assert.deepEqual(BRANI.loop2.parts, ["musica2_piano", "musica2_bass", "musica2_dr1", "musica2_dr2"]);
});

// [§9.277] il brano 3 dell'autore: tre parti, nel livello 9 e a turno nelle
// schermaglie; ?musica=loop3 lo fa suonare da solo in qualunque room; per
// ora le tre parti al pieno; le parti, i giri, il gain nel manifest della
// pipeline (nuovi/audio/audio.json)
test("§9.277 il brano 3", async () => {
  const { musicLevels } = await import("../src/music.js");
  const { readFileSync } = await import("node:fs");
  assert.deepEqual(BRANI.loop3, { parts: ["musica3_1", "musica3_2", "musica3_3"], cycle: 34 });
  assert.deepEqual(musicPlan("lvl09").segs, [["loop3", 306], ["loop1", 294], ["loop2", 320], ["loop5", 300]]); // §9.281, §9.328
  assert.deepEqual(musicPlan("lvl02", "loop3").segs, [["loop3", Infinity]]);
  assert.deepEqual(musicPlan("sk_urbs", "loop2").segs, [["loop2", Infinity]]);
  assert.deepEqual(musicPlan("match", "nessuno").segs, [["loop1", Infinity]]);
  const m = { al: { get: () => -1 }, dayLen: 4000 };
  // ([§9.278] la sequenza: all'inizio il piano da solo)
  const L = musicLevels(m, { night: 0, pop: 0 }, { brano: "loop3", elapsed: 3 }, null);
  assert.deepEqual([L.musica3_1, L.musica3_2, L.musica3_3], [0, 1, 0]);
  const A = JSON.parse(readFileSync(new URL("../../nuovi/audio/audio.json", import.meta.url), "utf8")).suoni;
  for (const [k, ms] of [["musica3_1", 34000], ["musica3_2", 4000], ["musica3_3", 34000]]) {
    assert.ok(A[k].musica && A[k].volume_originale && A[k].loop.incrocio_ms === 0, k);
    assert.deepEqual(A[k].tagli, [[0, ms]]);
    assert.equal(A[k].gain, k === "musica3_2" ? 0.23 : 0.32); // (§9.279: il piano -3 dB)
  }
});

// un mondo finto: nemici e alleati in fila
const fakeWorld = ({ enemies = [], allies = [], builds = [], zones = [], step = 1000 }) => {
  const L = { enemy_unit: enemies, ally_unit: allies, ally_build: builds };
  return {
    _stepNo: step, g: { alarms: { zones } },
    all: (n) => (L[n] || []).values(),
    nearest: (x, y, n) => (L[n] || []).reduce((b, i) => (!b || (i.x - x) ** 2 + (i.y - y) ** 2 < (b.x - x) ** 2 + (b.y - y) ** 2 ? i : b), null),
  };
};
const unit = (x, y, visible = true) => ({ x, y, alive: true, visible });

test("§9.161 il combattimento: nemici visti vicini, colpi recenti", () => {
  assert.deepEqual(combat(fakeWorld({ enemies: [unit(0, 0)], allies: [unit(300, 0)] })), { near: 1, hit: false });
  assert.deepEqual(combat(fakeWorld({ enemies: [unit(0, 0)], allies: [unit(900, 0)] })), { near: 0, hit: false });
  assert.deepEqual(combat(fakeWorld({ enemies: [unit(0, 0, false)], allies: [unit(100, 0)] })), { near: 0, hit: false }); // non visto
  assert.deepEqual(combat(fakeWorld({ enemies: [unit(0, 0)], builds: [unit(50, 50)] })), { near: 0, hit: false }); // gli edifici no (lvl01)
  assert.equal(combat(fakeWorld({ zones: [{ kind: "battle", last: 950, ending: 0 }] })).hit, true);
  assert.equal(combat(fakeWorld({ zones: [{ kind: "battle", last: 500, ending: 0 }] })).hit, false);
  assert.equal(combat(fakeWorld({ zones: [{ kind: "fire", last: 990, ending: 0 }] })).hit, false); // gli incendi no
});

test("§9.161 il brano 2: piano costante, basso in 10 s, percussioni col combattimento", () => {
  const m = mgr(4000, -1), g = { night: 0, pop: 0 };
  const L = (elapsed, w, full = false) => musicLevels(m, g, { brano: "loop2", elapsed, full }, w);
  const quiet = fakeWorld({ allies: [unit(0, 0)] });
  near(L(0, quiet).musica2_piano, 1);
  near(L(0, quiet).musica2_bass, 0);
  near(L(5, quiet).musica2_bass, 0.5);
  near(L(12, quiet).musica2_bass, 1);
  assert.equal(L(12, quiet).musica2_dr1, 0);
  // il brano 1 non ha le parti del 2
  assert.equal(musicLevels(m, g, { brano: "loop1", elapsed: 3 }, quiet).musica2_piano, undefined);
  // un nemico vicino: dr1; sei: anche dr2; poi restano per MUSIC.hold passi
  const m2 = mgr(4000, -1), L2 = (w) => musicLevels(m2, g, { brano: "loop2", elapsed: 30 }, w);
  const one = fakeWorld({ enemies: [unit(100, 0)], allies: [unit(0, 0)], step: 1000 });
  assert.deepEqual([L2(one).musica2_dr1, L2(one).musica2_dr2], [1, 0]);
  const six = fakeWorld({ enemies: Array.from({ length: 6 }, (_, k) => unit(50 + k * 10, 0)), allies: [unit(0, 0)], step: 1100 });
  assert.deepEqual([L2(six).musica2_dr1, L2(six).musica2_dr2], [1, 1]);
  const later = (step) => fakeWorld({ allies: [unit(0, 0)], step });
  assert.deepEqual([L2(later(1100 + MUSIC.hold)).musica2_dr1, L2(later(1100 + MUSIC.hold)).musica2_dr2], [1, 1]);
  assert.deepEqual([L2(later(1101 + MUSIC.hold)).musica2_dr1, L2(later(1101 + MUSIC.hold)).musica2_dr2], [0, 0]);
  // lvl05: al pieno subito (basso e percussioni), le percussioni per MUSIC.fullHold passi
  const m3 = mgr(4000, -1), L3 = (step) => musicLevels(m3, g, { brano: "loop2", elapsed: 0, full: true }, later(step));
  assert.deepEqual([L3(10).musica2_bass, L3(10).musica2_dr1, L3(10).musica2_dr2], [1, 1, 1]);
  assert.equal(L3(10 + MUSIC.fullHold).musica2_dr1, 1);
  assert.equal(L3(11 + MUSIC.fullHold).musica2_dr1, 0);
});

// [§9.278] la sequenza del brano 3: ogni passo cambia una parte sola; i
// volumi senza salti (al decimo di secondo); le combinazioni che attraversa;
// riprende da dove era (played); il livello 4 col brano 3 per primo, poi il 2.
// [§9.279] il piano da solo solo all'inizio, e al piu' 30 s (gli altri sotto
// il 10%, -20 dB); il ciclo non ci ripassa
test("§9.278-§9.279 la sequenza delle combinazioni del brano 3", async () => {
  const { SEQ3, SEQ3_INTRO, SEQ3_PARTS, seq3Levels, seq3At, musicLevels } = await import("../src/music.js");
  const key = (mix) => ["P", "B", "S"].filter((k) => mix[k]).join("");
  assert.equal(key(SEQ3_INTRO.mix), "P");
  assert.deepEqual(SEQ3.map((s) => key(s.mix)), ["PB", "PBS", "PS", "S", "BS", "PBS"]);
  SEQ3.forEach((s, k) => {
    const prev = k === 0 ? SEQ3[SEQ3.length - 1].mix : SEQ3[k - 1].mix;
    assert.equal(["P", "B", "S"].filter((q) => !!prev[q] !== !!s.mix[q]).length, 1, "passo " + k);
  });
  assert.equal(["P", "B", "S"].filter((q) => !!SEQ3_INTRO.mix[q] !== !!SEQ3[0].mix[q]).length, 1);
  const len = SEQ3.reduce((n, s) => n + s.ramp + s.hold, 0) * 34, intro = SEQ3_INTRO.hold * 34;
  assert.equal(len, 20 * 34);
  const at0 = seq3Levels(0);
  assert.deepEqual([at0[SEQ3_PARTS.P], at0[SEQ3_PARTS.B], at0[SEQ3_PARTS.S]], [1, 0, 0]);
  let prev = seq3Levels(0), worst = 0, soloLast = 0;
  for (let t = 0.1; t < intro + 3 * len; t += 0.1) {
    const v = seq3Levels(t);
    for (const n of Object.values(SEQ3_PARTS)) { worst = Math.max(worst, Math.abs(v[n] - prev[n])); assert.ok(v[n] >= 0 && v[n] <= 1); }
    if (v[SEQ3_PARTS.P] > 0.5 && v[SEQ3_PARTS.B] < 0.1 && v[SEQ3_PARTS.S] < 0.1) soloLast = t;
    prev = v;
  }
  assert.ok(worst < 0.01, "salto " + worst); // (in 0,1 s al piu' l'1%: la rampa piu' corta e' un giro)
  assert.ok(soloLast <= 30, "il piano da solo fino a " + soloLast.toFixed(1) + " s");
  // dopo S+B+P si torna a P+B (esce il soundscape), senza il piano solo
  const end = seq3Levels(intro + len - 1), back = seq3Levels(intro + len + 34 + 5);
  assert.ok(end[SEQ3_PARTS.B] > 0.99 && end[SEQ3_PARTS.P] > 0.99 && end[SEQ3_PARTS.S] > 0.99);
  assert.ok(back[SEQ3_PARTS.B] > 0.99 && back[SEQ3_PARTS.P] > 0.99 && back[SEQ3_PARTS.S] < 0.01);
  // riprende da dove era: il turno dopo con played
  const m = { al: { get: () => -1 }, dayLen: 4000 }, g = { night: 0, pop: 0 };
  const a = musicLevels(m, g, { brano: "loop3", elapsed: 10, played: 306 }, null), b = seq3Levels(316);
  assert.equal(a.musica3_1, b.musica3_1);
  assert.deepEqual(musicPlan("lvl04").segs, [["loop3", 306], ["loop2", 320]]);
  // [§9.280] il 5 col brano 3 come secondo, il 6 per primo, il menu col 3, il 7 col 2
  assert.deepEqual(musicPlan("lvl05").segs, [["loop2", 320], ["loop3", 306], ["loop1", 294]]);
  assert.equal(musicPlan("lvl05").full, true);
  assert.deepEqual(musicPlan("lvl06").segs, [["loop3", 306], ["loop1", 294], ["loop5", 300]]); // §9.328: e il 5 in coda
  // [§9.287] il menu col brano 4 (prima il 3 da 7'39", §9.282: la sequenza
  // del 3 sa ancora partire da un punto, seq3At)
  assert.deepEqual(musicPlan("menu").segs, [["loop4", Infinity]]);
  assert.equal(seq3At(SEQ3.findIndex((s) => s.mix.S && s.mix.B && !s.mix.P)), 459);
  assert.deepEqual(musicPlan("lvl07").segs, [["loop2", 320], ["loop5", 300]]); // §9.328
  assert.deepEqual(musicPlan("lvl08").segs, [["loop1", 294], ["loop2", 320], ["loop3", 306], ["loop5", 300]]); // §9.281, §9.328
});

// [§9.287] il brano 4: una parte in piu' a ogni giro nell'ordine
// dell'autore, tutte per 7 giri, poi fuori una a giro all'inverso fino
// all'organ da solo; [§9.292] l'inizio: le prime cinque parti per due giri,
// poi le percussioni (il ciclo dal loro ingresso)
test("§9.287 §9.292 la sequenza del brano 4", async () => {
  const { SEQ4, SEQ4_INTRO, SEQ4_FROM, SEQ4_ORDER, SEQ4_LOOP, SEQ4_LEAD, seq4Levels, seq4Next, musicLevels, musicPlan, BRANI } = await import("../src/music.js");
  assert.deepEqual(SEQ4_ORDER, ["musica4_organ", "musica4_string1", "musica4_evil", "musica4_sub", "musica4_string2", "musica4_drums"]);
  assert.deepEqual(BRANI.loop4.parts, SEQ4_ORDER);
  assert.deepEqual(SEQ4, [1, 2, 3, 4, 5, 6, 6, 6, 6, 6, 6, 6, 5, 4, 3, 2]);
  assert.deepEqual(SEQ4_INTRO, [5, 5]);
  assert.equal(SEQ4[SEQ4_FROM], 6);
  const on = (t) => SEQ4_ORDER.filter((n) => seq4Levels(t)[n] === 1).map((n) => SEQ4_ORDER.indexOf(n));
  const mid = (n) => (n + 0.5) * SEQ4_LOOP;
  // giro per giro dall'inizio: 5, 5, poi 6 per 7 giri, giu' fino all'organ
  // da solo, e di nuovo su
  const want = [5, 5, 6, 6, 6, 6, 6, 6, 6, 5, 4, 3, 2, 1, 2, 3, 4, 5, 6, 6];
  assert.deepEqual(want.map((_, n) => on(mid(n)).length), want);
  // sempre le prime k parti: entrano nell'ordine, escono all'inverso
  want.forEach((k, n) => assert.deepEqual(on(mid(n)), [...Array(k).keys()]));
  // tutte e sei per circa due minuti
  assert.ok(Math.abs(7 * SEQ4_LOOP - 115) < 1);
  // [§9.292] dal primo campione tutte tranne le percussioni; l'evil bass
  // con la sua salita anche qui; prima dell'inizio come al primo giro; tutto
  // il brano con una dissolvenza in entrata (audio.js)
  assert.deepEqual(SEQ4_ORDER.map((n) => seq4Levels(0)[n]), [1, 1, 0, 1, 1, 0]);
  assert.deepEqual(SEQ4_ORDER.map((n) => seq4Levels(-1)[n]), [1, 1, 0, 1, 1, 0]);
  const L = musicLevels({ al: { get: () => -1 }, dayLen: 4000 }, { night: 0, pop: 0 }, { brano: "loop4", elapsed: 0 }, null);
  assert.deepEqual(SEQ4_ORDER.map((n) => L[n]), [1, 1, 0, 1, 1, 0]);
  const R0 = (await import("../src/music.js")).SEQ4_RAMP.musica4_evil;
  assert.ok(Math.abs(seq4Levels(R0 / 2).musica4_evil - 0.5) < 1e-9);
  assert.equal(seq4Levels(R0).musica4_evil, 1);
  assert.equal(seq4Levels(SEQ4_LOOP + 0.01).musica4_evil, 1); // il secondo giro: gia' dentro
  assert.equal(BRANI.loop4.fadeIn, 3);
  assert.ok(Object.entries(BRANI).every(([b, x]) => b === "loop4" || !x.fadeIn)); // (gli altri brani no)
  assert.deepEqual(seq4Next(0.5), {});
  assert.deepEqual(seq4Next(SEQ4_LOOP - 0.1), {}); // il secondo giro come il primo
  // [§9.289] ingressi e uscite sul primo campione del giro: fino al giro
  // la parte nuova e' spenta (niente coda del giro prima); a meno di
  // SEQ4_LEAD s dal giro, seq4Next da' il cambio e fra quanto
  assert.deepEqual(on(2 * SEQ4_LOOP - 0.001), [0, 1, 2, 3, 4]);
  assert.deepEqual(on(2 * SEQ4_LOOP + 0.001), [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(seq4Next(2 * SEQ4_LOOP - SEQ4_LEAD * 2), {});
  const nx = seq4Next(2 * SEQ4_LOOP - 0.05); // le percussioni, due giri dopo
  assert.deepEqual(Object.keys(nx), ["musica4_drums"]);
  assert.equal(nx.musica4_drums[0], 1);
  assert.ok(Math.abs(nx.musica4_drums[1] - 0.05) < 1e-9);
  assert.deepEqual(on(9 * SEQ4_LOOP - 0.01), [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(on(9 * SEQ4_LOOP + 0.01), [0, 1, 2, 3, 4]);
  const out = seq4Next(9 * SEQ4_LOOP - 0.1); // la prima uscita: le percussioni
  assert.deepEqual(Object.keys(out), ["musica4_drums"]);
  assert.equal(out.musica4_drums[0], 0);
  assert.deepEqual(Object.keys(seq4Next(12 * SEQ4_LOOP - 0.1)), ["musica4_evil"]); // l'uscita dell'evil bass, programmata
  assert.deepEqual(Object.keys(seq4Next(13 * SEQ4_LOOP - 0.1)), ["musica4_string1"]); // l'organ resta da solo
  assert.deepEqual(Object.keys(seq4Next(14 * SEQ4_LOOP - 0.1)), ["musica4_string1"]); // e si riparte
  assert.deepEqual(seq4Next(15 * SEQ4_LOOP - 0.1), {}); // l'evil bass sale da solo dal battito
  assert.deepEqual(Object.keys(seq4Next(17 * SEQ4_LOOP - 0.1)), ["musica4_string2"]);
  assert.deepEqual(musicPlan("x", "loop4").segs, [["loop4", Infinity]]);
  // [§9.288] l'evil bass quando entra da solo (il terzo, al giro 15) sale in
  // due battute dal primo battito, senza anticipo; poi resta al pieno; esce
  // sul battito
  const { SEQ4_RAMP } = await import("../src/music.js");
  const ev = (t) => seq4Levels(t).musica4_evil, R = SEQ4_RAMP.musica4_evil;
  assert.ok(Math.abs(R - SEQ4_LOOP / 4) < 1e-9);
  assert.equal(ev(15 * SEQ4_LOOP - 0.1), 0);
  assert.equal(ev(15 * SEQ4_LOOP), 0);
  assert.ok(ev(15 * SEQ4_LOOP + R / 4) > 0.1 && ev(15 * SEQ4_LOOP + R / 4) < 0.25);
  assert.ok(Math.abs(ev(15 * SEQ4_LOOP + R / 2) - 0.5) < 1e-9);
  assert.equal(ev(15 * SEQ4_LOOP + R), 1);
  assert.equal(ev(16 * SEQ4_LOOP + 0.01), 1); // il giro dopo, gia' dentro: niente seconda salita
  assert.equal(ev(12 * SEQ4_LOOP - 0.01), 1);
  assert.equal(ev(12 * SEQ4_LOOP + 0.01), 0); // il giro 12: organ e string1
  assert.ok(Math.abs(ev((15 + 16) * SEQ4_LOOP + R / 2) - 0.5) < 1e-9); // il ciclo dopo: di nuovo la salita
});


test("§9.324 la sequenza del brano 5", async () => {
  const { SEQ5, SEQ5_FAG, SEQ5_LEAD, seq5Levels, seq5Next, fag5Phrases, musicLevels, musicPlan, BRANI, PART_TAU } = await import("../src/music.js");
  assert.deepEqual(BRANI.loop5.parts, ["musica5_violin", "musica5_head", "musica5_fag1", "musica5_fag2", "musica5_fag3"]);
  assert.ok(BRANI.loop5.parts.every((n) => PART_TAU[n]));
  assert.deepEqual(musicPlan("menu", "loop5").segs, [["loop5", Infinity]]); // ?musica=loop5
  // i giri sono battute intere da 2,5 s
  for (const len of [BRANI.loop5.cycle, ...Object.values(SEQ5_FAG)]) assert.equal(len % SEQ5.bar, 0);
  const fags = (t) => Object.keys(SEQ5_FAG).filter((n) => seq5Levels(t)[n] > 0);
  // i violini sempre; around the head dal secondo giro, su in un giro
  for (const t of [0, 10, 100, 1000]) assert.equal(seq5Levels(t).musica5_violin, 1);
  assert.equal(seq5Levels(SEQ5.headAt - 0.1).musica5_head, 0);
  assert.ok(Math.abs(seq5Levels(SEQ5.headAt + SEQ5.headRamp / 2).musica5_head - 0.5) < 1e-9);
  assert.equal(seq5Levels(SEQ5.headAt + SEQ5.headRamp).musica5_head, 1);
  assert.equal(seq5Levels(600).musica5_head, 1);
  // il fagotto dal terzo giro, la prima volta piano
  assert.deepEqual(fags(SEQ5.fagAt - 0.1), []);
  assert.ok(Math.abs(seq5Levels(SEQ5.fagAt + SEQ5.fagRamp / 2)[SEQ5.fagFirst] - 0.5) < 1e-9);
  assert.equal(seq5Levels(SEQ5.fagAt + SEQ5.fagRamp)[SEQ5.fagFirst], 1);
  // le frasi: un'altezza alla volta, 2-4 giri interi, ognuna diversa dalla
  // precedente, sull'inizio di un suo giro e non prima della fine dell'altra
  const L = fag5Phrases(3600);
  assert.equal(L[0].start, SEQ5.fagAt);
  assert.equal(L[0].start % SEQ5_FAG[L[0].name], 0);
  L.forEach((p, k) => {
    const n = (p.end - p.start) / SEQ5_FAG[p.name];
    assert.ok(Number.isInteger(n) && n >= SEQ5.phrases[0] && n <= SEQ5.phrases[1], JSON.stringify(p));
    assert.ok(Math.abs(p.start / SEQ5_FAG[p.name] - Math.round(p.start / SEQ5_FAG[p.name])) < 1e-9);
    if (k) {
      assert.notEqual(p.name, L[k - 1].name);
      assert.ok(p.start >= L[k - 1].end && p.start - L[k - 1].end < SEQ5_FAG[p.name]);
    }
  });
  assert.equal(new Set(L.map((p) => p.name)).size, 3); // tutte e tre le altezze
  assert.deepEqual(fag5Phrases(100).slice(0, 5), L.slice(0, 5)); // sempre le stesse
  for (let t = SEQ5.fagAt; t < 1200; t += 0.37) assert.ok(fags(t).length <= 1, String(t));
  // le entrate sul primo campione del giro, le uscite exitLead prima della fine
  const p = L[1], q = L[0];
  assert.equal(p.start, q.end); // §9.326
  assert.deepEqual(seq5Next(p.start - SEQ5_LEAD * 2), {});
  assert.deepEqual(fags(p.start - 0.01), [q.name]); // (§9.326: giri tutti da 12,5 s, il cambio e' subito)
  const nx = seq5Next(p.start - 0.05);
  assert.equal(nx[p.name][0], 1);
  assert.ok(Math.abs(nx[p.name][1] - 0.05) < 1e-9);
  assert.deepEqual(fags(p.start + 0.01), [p.name]);
  assert.equal(nx[q.name][0], 0); // la vecchia esce nello stesso istante
  const out = seq5Next(q.end - SEQ5.exitLead - 0.1);
  assert.equal(out[q.name][0], 0);
  assert.ok(Math.abs(out[q.name][1] - 0.1) < 1e-9);
  assert.deepEqual(seq5Next(SEQ5.fagAt - 0.05), {}); // la prima entrata sale da sola
  // dal manager
  const M = musicLevels({ al: { get: () => -1 }, dayLen: 4000 }, { night: 0, pop: 0 }, { brano: "loop5", elapsed: SEQ5.fagAt + SEQ5.fagRamp + 1 }, null);
  assert.equal(M.musica5_violin, 1);
  assert.equal(M.musica5_head, 1);
  assert.equal(M[SEQ5.fagFirst], 1);
  assert.ok(M._at && typeof M._at === "object");
});

test("§9.325 i colpi secchi del brano 5", async () => {
  const { SEQ5, SEQ5_HITS, SEQ5_LEAD, hit5List, seq5Hits, musicLevels, musicPlan, musicParts, BRANI } = await import("../src/music.js");
  assert.deepEqual(BRANI.loop5.hits, ["musica5_horn", "musica5_bell", "musica5_creepy"]);
  // si caricano con le parti
  assert.deepEqual(musicParts(musicPlan("menu", "loop5")), [...BRANI.loop5.parts, ...BRANI.loop5.hits]);
  const L = hit5List(3600);
  assert.ok(L[0].at >= SEQ5_HITS.from);
  L.forEach((h, k) => {
    assert.ok(BRANI.loop5.hits.includes(h.name));
    assert.ok(Math.abs(h.at / SEQ5.bar - Math.round(h.at / SEQ5.bar)) < 1e-9, "sulla battuta"); // sull'inizio di una battuta
    if (k) {
      const gap = Math.round((h.at - L[k - 1].at) / SEQ5.bar);
      assert.ok(gap >= SEQ5_HITS.gap[0] && gap <= SEQ5_HITS.gap[1], String(gap));
      assert.notEqual(h.name, L[k - 1].name); // mai due uguali di fila
    }
  });
  const n = (name) => L.filter((h) => h.name === name).length;
  assert.ok(n("musica5_bell") > n("musica5_horn") && n("musica5_bell") > n("musica5_creepy")); // il bell piu' spesso
  assert.ok(n("musica5_horn") > 30 && n("musica5_creepy") > 30);
  assert.deepEqual(hit5List(10).slice(0, 4), L.slice(0, 4)); // sempre gli stessi
  // programmati entro SEQ5_LEAD s, con l'indice
  const h = L[2];
  assert.deepEqual(seq5Hits(h.at - SEQ5_LEAD * 2), []);
  const x = seq5Hits(h.at - 0.05);
  assert.equal(x.length, 1);
  assert.equal(x[0][0], h.name);
  assert.ok(Math.abs(x[0][1] - 0.05) < 1e-9);
  assert.equal(x[0][2], 2);
  assert.deepEqual(seq5Hits(h.at + 0.05), []);
  assert.deepEqual(seq5Hits(1), []);
  const M = musicLevels({ al: { get: () => -1 }, dayLen: 4000 }, { night: 0, pop: 0 }, { brano: "loop5", elapsed: h.at - 0.1 }, null);
  assert.deepEqual(M._hits.map((q) => q[0]), [h.name]);
  assert.equal(M._hits.some((q) => q[0] === undefined), false);
  assert.equal(musicLevels({ al: { get: () => -1 }, dayLen: 4000 }, { night: 0, pop: 0 }, { brano: "loop4", elapsed: 10 }, null)._hits, undefined);
});

test("§9.328 il brano 5 nelle schermaglie (a caso) e nei livelli dal 6 (in coda)", () => {
  // le schermaglie: i brani 1, 2, 3 e 5, ognuno una volta, in un ordine a caso
  const orders = new Set();
  let seed = 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 200; k++) {
    const segs = musicPlan("sk_rivo", null, { rnd }).segs;
    assert.deepEqual(segs.map(([b]) => b).sort(), ["loop1", "loop2", "loop3", "loop5"]);
    orders.add(segs.map(([b]) => b).join(","));
  }
  assert.ok(orders.size >= 20, String(orders.size)); // (24 ordini possibili)
  const firsts = new Set([...orders].map((o) => o.split(",")[0]));
  assert.deepEqual([...firsts].sort(), ["loop1", "loop2", "loop3", "loop5"]); // anche il 5 per primo
  // la schermaglia su una mappa dell'editor come le altre; la prova dell'editor no
  assert.deepEqual(musicPlan("custom", null, { skirmish: true, rnd: () => 0.999 }).segs.map(([b]) => b), ["loop1", "loop2", "loop3", "loop5"]);
  assert.deepEqual(musicPlan("custom").segs, [["loop1", Infinity]]);
  // la campagna: dal 6 il 5 in fondo, mai per primo; prima del 6 mai
  for (const r of ["lvl06", "lvl07", "lvl08", "lvl09"]) {
    const bs = musicPlan(r).segs.map(([b]) => b);
    assert.equal(bs[bs.length - 1], "loop5", r);
    assert.notEqual(bs[0], "loop5", r);
  }
  for (const r of ["match", "lvl01", "lvl02", "lvl03", "lvl04", "lvl05", "menu"]) assert.ok(!musicPlan(r).segs.some(([b]) => b === "loop5"), r);
});
