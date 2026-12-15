// [§9.143] Il mix della musica, deciso dall'autore: le parti del loop
// (nuovi/audio/audio.json, "musica") e il volume di ciascuna (0-1) secondo
// la partita. Il manager lo chiama ogni MUSIC_EVERY passi (audio.js music,
// che segue i volumi dolcemente).
//
// [§9.161, richiesta dell'autore] Due brani, ognuno con le sue parti:
// - il brano 1 (loop1): archi costanti ("ci ragioniamo, avrebbe senso anche
//   giocare col loro volume"); field recording al volume della traccia unita
//   la mattina, poi giu' col passare del giorno fino a FIELD_NIGHT al
//   tramonto, li' la notte, su all'alba; drone da zero, su con la
//   popolazione del giocatore (global.pop) fino al pieno a DRONE_FULL;
// - il brano 2 (loop2, "Shove"): il piano costante come gli archi; il basso
//   da zero al pieno nei primi BASS_RAMP s del brano; le percussioni 1 da
//   zero al pieno coi nemici vicini o il combattimento, le percussioni 2
//   nelle battaglie con almeno DR2_MIN nemici vicini (combat, sotto).
// Le parti di un brano girano insieme dallo stesso istante (audio.js): nel
// brano 2 hanno giri di 4, 10 e 40 s, a tempo fra loro.
//
// La scaletta per room (musicPlan): lvl01 (e lvl07, §9.178) solo il brano 2; le schermaglie il
// brano 1 per circa SEGMENT s, poi il 2, poi di nuovo l'1, a turno; lvl03 il
// 2 per primo, poi a turno; lvl05 come lvl03, ma col brano 2 gia' al pieno
// (la battaglia e' in corso); le altre room solo il brano 1, come prima. Un
// turno finisce alla fine di un giro del brano (gli archi 42 s, il basso
// 40 s): il numero intero di giri piu' vicino a SEGMENT.
// I numeri sono da regolare a orecchio con l'autore.
import { dhypot } from "./dmath.js";
import { vrand } from "./rng.js"; // §9.328: il caso fuori dalla partita (l'ordine dei brani delle schermaglie)

export const MUSIC = {
  every: 10,        // passi fra un aggiornamento e l'altro
  fieldNight: 0,    // il field di notte (0: zitto)
  droneFull: 50,    // popolazione a cui il drone e' al massimo
  segment: 300,     // s: quanto dura un turno di un brano (piu' o meno: giri interi)
  bassRamp: 10,     // s: il basso dal silenzio al pieno, all'inizio del brano 2
  near: 500,        // px di room: un nemico (visto) cosi' vicino a una tua unita' e' "vicino"
  dr2Min: 5,        // nemici vicini per le percussioni 2 (la battaglia)
  hold: 600,        // passi (10 s) in cui le percussioni restano su dopo l'ultimo nemico vicino o l'ultimo colpo
  alarmRecent: 180, // passi: un colpo (allarme d'attacco, attackalarm.js) cosi' recente e' combattimento
  fullHold: 1200,   // passi (20 s): lvl05 parte con le percussioni al pieno, che restano su almeno tanto
};

// i brani: le parti e il giro (s) su cui finisce un turno
export const BRANI = {
  loop1: { parts: ["musica_archi", "musica_field", "musica_drone"], cycle: 42 },
  loop2: { parts: ["musica2_piano", "musica2_bass", "musica2_dr1", "musica2_dr2"], cycle: 40 },
  // [§9.277] il brano 3: tre parti dell'autore, la 1 e la 3 da 34 s, la 2 da
  // 4 s che gira da sola (8 giri e mezzo in uno delle altre)
  loop3: { parts: ["musica3_1", "musica3_2", "musica3_3"], cycle: 34 },
  // [§9.287] il brano 4 ("Hot Chocolate"): sei parti dell'autore da 16,41 s
  // (8 battute a 117 bpm), le percussioni da 2,05 s (una battuta, 8 giri in
  // uno delle altre); il giro di un turno e' quello della sequenza intera
  // ([§9.292] fadeIn: s di dissolvenza in entrata di tutto il brano, quando
  // il suo turno comincia; audio.js, sul volume della musica)
  loop4: { parts: ["musica4_organ", "musica4_string1", "musica4_evil", "musica4_sub", "musica4_string2", "musica4_drums"], cycle: 16 * 16.41028125, fadeIn: 3 },
  // [§9.324] il brano 5 ("Camomille", in 5/4, battute da 2,5 s): i violini e
  // "around the head" da 20 s (8 battute), il fagotto a tre altezze da 12,5 s
  // (5 battute; [§9.326] tagliati dove finisce il pezzo); la sequenza: SEQ5
  // ([§9.325] hits: i colpi secchi, che non girano: SEQ5_HITS)
  loop5: { parts: ["musica5_violin", "musica5_head", "musica5_fag1", "musica5_fag2", "musica5_fag3"], cycle: 20,
           hits: ["musica5_horn", "musica5_bell", "musica5_creepy"] },
};
// con quale costante di tempo (s) una parte segue il suo volume, in salita e
// in discesa (audio.js); le altre MUSIC_TAU di audio.js
export const PART_TAU = {
  // ([§9.287] il brano 4: le parti entrano a tempo, sul primo battito del
  // loop, ed escono con una coda breve; [§9.289] l'ingresso programmato sul
  // primo campione (seq4Next): su in pochi ms, senza scatto)
  musica4_organ: [0.008, 0.4],
  musica4_string1: [0.008, 0.4],
  musica4_evil: [0.2, 0.4],   // (§9.288: insegue da vicino la sua salita, SEQ4_RAMP)
  musica4_sub: [0.008, 0.4],
  musica4_string2: [0.008, 0.4],
  musica4_drums: [0.008, 0.4],
  // ([§9.278] la sequenza del brano 3 sale e scende da sola, in giri interi:
  // la parte la segue da vicino; 2 s per entrare dolce all'inizio di un turno)
  musica3_1: [2, 2],
  musica3_2: [2, 2],
  musica3_3: [2, 2],
  // ([§9.324] il brano 5: around the head segue da vicino la sua salita
  // lenta; il fagotto entra sul primo campione del suo giro ed esce sulla
  // fine del suo ultimo giro: SEQ5. [§9.326] L'attacco in 0,35 s copre la
  // coda ripiegata sull'inizio del file (il riverbero della frase prima,
  // tools/18 `coda_ms`); l'uscita in 0,25 s lascia sentire la propria)
  musica5_violin: [0.5, 2],
  musica5_head: [0.5, 2],
  musica5_fag1: [0.35, 0.25],
  musica5_fag2: [0.35, 0.25],
  musica5_fag3: [0.35, 0.25],
  musica2_piano: [0.6, 2.5],
  musica2_bass: [0.25, 2.5],   // (insegue la rampa da vicino)
  musica2_dr1: [0.5, 2.5],
  musica2_dr2: [0.5, 2.5],
};

// [§9.278, richiesta dell'autore: "una sequenza che gioca coi volumi in
// modo da creare armonicamente piu' combinazioni possibili tra questi tre
// loop, pero' senza essere contestuali con il gioco [...] in modo fluido e
// senza strattoni"] Il brano 3 non segue la partita: una sequenza di
// combinazioni delle sue parti (P il piano, 3-2; B i bassi, 3-1; S il
// soundscape, 3-3), a giri interi del brano (34 s). Ogni passo cambia una
// parte sola, che entra o esce dolcemente in `ramp` giri (smoothstep), poi
// la combinazione resta `hold` giri. Dopo l'ultima si torna alla prima (B+P
// -> P: escono i bassi). Al primo giro del brano la prima combinazione
// parte subito. La sequenza riprende da dove era quando il brano torna nella
// scaletta (audio.js: info.played).
// [§9.279, richiesta dell'autore: "la parte solo piano dura troppo, dovrebbe
// durare al max 30 secondi, altrimenti la gente [...] toglie la musica senza
// neanche ascoltarla perche' pensa sia solo quello"] il piano da solo e'
// solo l'inizio (SEQ3_INTRO, mezzo giro: 17 s; i bassi poi entrano in un
// giro e si sentono gia' a ~24 s); il ciclo non ci ripassa: dopo S+B+P
// torna a P+B (esce il soundscape), la combinazione che prima veniva dopo
// il piano solo.
export const SEQ3_INTRO = { mix: { P: 1 }, hold: 0.5 };
export const SEQ3 = [
  { mix: { P: 1, B: 1 }, ramp: 1, hold: 2 },        // crescono i bassi (dopo il ciclo: esce il soundscape)
  { mix: { P: 1, B: 1, S: 1 }, ramp: 1, hold: 3 },  // entra il soundscape
  { mix: { P: 1, S: 1 }, ramp: 1, hold: 2 },        // calano i bassi
  { mix: { S: 1 }, ramp: 1, hold: 2 },              // si spegne il piano
  { mix: { S: 1, B: 1 }, ramp: 1, hold: 2 },        // tornano i bassi
  { mix: { S: 1, B: 1, P: 1 }, ramp: 1, hold: 3 },  // e il piano
];
export const SEQ3_PARTS = { P: "musica3_2", B: "musica3_1", S: "musica3_3" };
// [§9.282] il secondo della sequenza in cui comincia la combinazione k (la
// sua rampa), al primo ciclo
export const seq3At = (k) => SEQ3_INTRO.hold * 34 + SEQ3.slice(0, k).reduce((n, s) => n + s.ramp + s.hold, 0) * 34;
const SEQ3_LOOP = 34; // s: un giro del brano 3
const smooth01 = (u) => { const t = Math.max(0, Math.min(1, u)); return t * t * (3 - 2 * t); };
// i volumi delle tre parti al secondo t del brano (t: tutto il tempo
// suonato, anche nei turni prima)
export function seq3Levels(t) {
  const levels = (mix) => Object.fromEntries(Object.entries(SEQ3_PARTS).map(([key, name]) => [name, mix[key] || 0]));
  const intro = SEQ3_INTRO.hold * SEQ3_LOOP;
  if (!(t >= intro)) return levels(SEQ3_INTRO.mix);
  const len = SEQ3.reduce((n, s) => n + s.ramp + s.hold, 0) * SEQ3_LOOP;
  const cyc = Math.floor((t - intro) / len);
  let u = t - intro - cyc * len, k = 0;
  while (k < SEQ3.length - 1 && u >= (SEQ3[k].ramp + SEQ3[k].hold) * SEQ3_LOOP) { u -= (SEQ3[k].ramp + SEQ3[k].hold) * SEQ3_LOOP; k++; }
  const cur = SEQ3[k].mix, prev = cyc === 0 && k === 0 ? SEQ3_INTRO.mix : SEQ3[(k + SEQ3.length - 1) % SEQ3.length].mix;
  const a = smooth01(u / (SEQ3[k].ramp * SEQ3_LOOP));
  const out = {};
  for (const [key, name] of Object.entries(SEQ3_PARTS)) out[name] = (prev[key] || 0) + ((cur[key] || 0) - (prev[key] || 0)) * a;
  return out;
}

// [§9.287, richiesta dell'autore: "parte con l'organ poi si aggiunge a ogni
// loop uno strumento, nell'ordine organ > string1 > evil bass > sub bass >
// string2 > drums, poi rimane con tutti gli strumenti su per un paio di
// minuti, poi simmetricamente si sfilano i vari strumenti fino a tornare
// alla situazione di partenza"] Il brano 4 non segue la partita: a ogni giro
// del loop (SEQ4_LOOP, 16,41 s) suonano le prime SEQ4[n] parti di SEQ4_ORDER.
// L'organ da solo un giro; poi entra una parte a giro; tutte e sei per 7
// giri (dall'ingresso delle percussioni: 1'55"); poi escono una a giro,
// all'inverso, fino all'organ da solo, e il ciclo ricomincia (16 giri,
// 4'23"). Le parti entrano al pieno sul primo battito del giro ed escono
// dal primo battito. [§9.289, segnalazione dell'autore: "nei due strings
// quando entrano si sente la nota finale del loop, dovrebbe partire con la
// prima"] Prima il volume si leggeva 0,2 s avanti (musicLevels si aggiorna
// ogni 10 passi, 1/6 di s), e la parte si accendeva sulla coda del giro
// prima. Ora il cambio si programma nell'orologio audio (seq4Next, audio.js
// `_at`): quando il giro dopo e' a meno di SEQ4_LEAD s, il volume nuovo parte
// esattamente sul suo primo campione.
export const SEQ4_ORDER = ["musica4_organ", "musica4_string1", "musica4_evil", "musica4_sub", "musica4_string2", "musica4_drums"];
export const SEQ4 = [1, 2, 3, 4, 5, 6, 6, 6, 6, 6, 6, 6, 5, 4, 3, 2];
export const SEQ4_LOOP = 16.41028125; // s: 525129 campioni a 32 kHz
export const SEQ4_LEAD = 0.2;
// [§9.288, richiesta dell'autore: "il basso cattivo ha un ingresso molto
// violento"] le parti che non entrano di colpo: dal primo battito del giro
// salgono in tanti s (smoothstep), senza anticipo. L'evil bass in due
// battute (il suo file e' al pieno dal primo campione).
export const SEQ4_RAMP = { musica4_evil: SEQ4_LOOP / 4 };
// [§9.292, richiesta dell'autore: "la traccia audio del menu deve partire
// con tutti gli strumenti attivi tranne i drums che partono due loop dopo"]
// L'inizio del brano: SEQ4_INTRO, un giro per voce (le prime cinque parti per
// due giri dal primo campione; l'evil bass, [§9.292, decisione dell'autore:
// "si fallo salire piano"] anche qui con la sua salita, SEQ4_RAMP; e tutto
// il brano con una leggera dissolvenza in entrata, BRANI.loop4.fadeIn),
// poi il ciclo SEQ4 dal giro SEQ4_FROM (l'ingresso delle
// percussioni: tutte e sei per 7 giri, poi fuori una a giro fino all'organ
// da solo, e di nuovo su una a giro come prima).
export const SEQ4_INTRO = [5, 5];
export const SEQ4_FROM = 5;
// le parti che suonano nel giro n dall'inizio del brano (prima dell'inizio:
// come il primo)
const seq4N = (n) => {
  if (n < SEQ4_INTRO.length) return SEQ4_INTRO[Math.max(0, n)];
  const k = n - SEQ4_INTRO.length + SEQ4_FROM;
  return SEQ4[k % SEQ4.length];
};
export function seq4Levels(t) {
  const n = t >= 0 ? Math.floor(t / SEQ4_LOOP) : 0, u = t >= 0 ? t - n * SEQ4_LOOP : 0;
  const now = seq4N(n), before = n > 0 ? seq4N(n - 1) : 0; // (al primo giro entrano tutte: la salita)
  return Object.fromEntries(SEQ4_ORDER.map((name, k) => {
    const ramp = SEQ4_RAMP[name];
    if (k >= now) return [name, 0];
    if (!ramp) return [name, 1];
    return [name, k >= before ? smooth01(u / ramp) : 1]; // entrata in questo giro: la salita
  }));
}
// [§9.289] i cambi del giro dopo, se comincia entro SEQ4_LEAD s: { nome:
// [volume, fra quanti s] } per audio.js (`_at`), che li programma sul primo
// campione del giro. Le parti con la salita (SEQ4_RAMP) entrano da sole dal
// battito (seq4Levels); le loro uscite si programmano come le altre.
export function seq4Next(t) {
  if (!(t >= 0)) return {};
  const n = Math.floor(t / SEQ4_LOOP), dt = (n + 1) * SEQ4_LOOP - t;
  if (dt > SEQ4_LEAD) return {};
  const now = seq4N(n), next = seq4N(n + 1), out = {};
  SEQ4_ORDER.forEach((name, k) => {
    const on = k < now, will = k < next;
    if (on && !will) out[name] = [0, dt];
    else if (!on && will && !SEQ4_RAMP[name]) out[name] = [1, dt];
  });
  return out;
}

// [§9.324, richiesta dell'autore: "si sviluppa attorno a dei violini picked
// che rimangono costanti per tutto il pezzo. Gli altri loop [...] si
// attivano piano piano, sia quello 'around the head' che quello del
// fagotto, a tre altezze diverse, in modo da variare ogni tanto l'altezza
// di quel suono"] Il brano 5 non segue la partita:
// - i violini sempre;
// - around the head dal secondo giro dei violini (headAt), su in un giro
//   intero (headRamp, smoothstep), poi resta;
// - il fagotto da 50 s (fagAt, battuta 20: l'inizio di un giro da 5
//   battute, dopo la salita di around the head), la prima volta su piano in
//   un suo giro (fagRamp); suona un'altezza sola alla volta, per 2-4 giri
//   interi (phrases), poi passa a un'altra delle tre, sull'inizio di un suo
//   giro dopo la fine della vecchia (generale: con giri di misure diverse
//   resterebbe un respiro; [§9.326] ora i tre sono da 12,5 s, il cambio e'
//   subito). La vecchia esce exitLead s prima della fine del suo ultimo
//   giro ([§9.326] 0: sulla fine, i file non hanno piu' la battuta di coda).
//   Quante volte e quale altezza: un generatore con un seme fisso
//   (mulberry32), la stessa sequenza a ogni ascolto, che non si ripete.
// Le parti partono tutte insieme (audio.js), quindi ogni giro del fagotto
// comincia su una battuta. Le entrate e le uscite si programmano sul
// campione (seq5Next, come il brano 4).
export const SEQ5 = {
  bar: 2.5,          // s: una battuta in 5/4
  headAt: 20, headRamp: 20,
  fagAt: 50, fagFirst: "musica5_fag2", fagRamp: 12.5,
  phrases: [2, 4],   // giri di un'altezza, da .. a
  exitLead: 0,       // s: l'uscita prima della fine dell'ultimo giro
  seed: 5,
};
export const SEQ5_FAG = { musica5_fag1: 12.5, musica5_fag2: 12.5, musica5_fag3: 12.5 }; // s: il giro di ogni altezza (§9.326: erano 12,5, 15, 15)
export const SEQ5_LEAD = 0.2;
const mulberry32 = (a) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
// le frasi del fagotto { name, start, end } (s dall'inizio del brano), fino
// a coprire `t` (dal seme: le stesse a ogni chiamata; si allungano a
// richiesta)
let fag5Cache = null;
export function fag5Phrases(t) {
  if (!fag5Cache) fag5Cache = { rnd: mulberry32(SEQ5.seed), list: [] };
  const C = fag5Cache, L = C.list, names = Object.keys(SEQ5_FAG);
  const [lo, hi] = SEQ5.phrases;
  while (!L.length || L[L.length - 1].end <= t) {
    const prev = L[L.length - 1];
    let name = SEQ5.fagFirst, start = SEQ5.fagAt;
    if (prev) {
      const others = names.filter((n) => n !== prev.name);
      name = others[Math.floor(C.rnd() * others.length)];
      const len = SEQ5_FAG[name];
      start = Math.ceil(prev.end / len - 1e-9) * len; // il primo inizio di un suo giro dopo la vecchia
    }
    const n = lo + Math.floor(C.rnd() * (hi - lo + 1));
    L.push({ name, start, end: start + n * SEQ5_FAG[name] });
  }
  return L;
}
export function seq5Levels(t) {
  const out = { musica5_violin: 1, musica5_head: t >= SEQ5.headAt ? smooth01((t - SEQ5.headAt) / SEQ5.headRamp) : 0 };
  for (const n of Object.keys(SEQ5_FAG)) out[n] = 0;
  if (t >= SEQ5.fagAt) {
    const L = fag5Phrases(t), p = L.find((q) => t >= q.start && t < q.end - SEQ5.exitLead);
    if (p) out[p.name] = p === L[0] ? smooth01((t - p.start) / SEQ5.fagRamp) : 1;
  }
  return out;
}
// i cambi del fagotto entro SEQ5_LEAD s: { nome: [volume, fra quanti s] }
// (audio.js `_at`): l'entrata sul primo campione del giro, l'uscita sulla
// coda. La prima entrata no: sale da sola (seq5Levels).
export function seq5Next(t) {
  if (!(t >= 0)) return {};
  const out = {};
  for (const [k, p] of fag5Phrases(t + SEQ5_LEAD).entries()) {
    const din = p.start - t, dout = p.end - SEQ5.exitLead - t;
    if (k > 0 && din > 0 && din <= SEQ5_LEAD) out[p.name] = [1, din];
    if (dout > 0 && dout <= SEQ5_LEAD) out[p.name] = [0, dout];
  }
  return out;
}

// [§9.325, richiesta dell'autore: "dei suoni 'secchi' che vanno riprodotti
// non in loop casualmente durante il pezzo per dargli maggiore movimento e
// sensazione di incertezza"; "integrali"] I colpi del brano 5: il bass horn,
// il bell ting e l'harmony creepy, interi (coda compresa: 22,5, 7,5 e 22,5
// s, esportati a battute intere, l'attacco nei primi 80 ms), ognuno
// sull'inizio di una battuta. Dal secondo giro dei violini (from, con
// around the head che entra), poi uno ogni 3-8 battute (gap: 7,5-20 s,
// piu' della coda udibile dei due lunghi, ~5 e ~7 s); quale, a caso coi pesi
// di `weights` (il bell, corto, il doppio degli altri), mai lo stesso due
// volte di fila. Un generatore col suo seme, come le frasi del fagotto: la
// stessa sequenza a ogni ascolto. I colpi si programmano sul campione
// (seq5Hits, audio.js `_hits`).
export const SEQ5_HITS = {
  from: 30,                 // s: il primo non prima (battuta 12)
  gap: [3, 8],              // battute fra un colpo e il successivo, da .. a
  weights: { musica5_horn: 1, musica5_bell: 2, musica5_creepy: 1 },
  seed: 55,
};
let hit5Cache = null;
// i colpi { name, at } (s dall'inizio del brano) fino a coprire `t`
export function hit5List(t) {
  if (!hit5Cache) hit5Cache = { rnd: mulberry32(SEQ5_HITS.seed), list: [] };
  const C = hit5Cache, L = C.list, W = SEQ5_HITS.weights, [lo, hi] = SEQ5_HITS.gap;
  while (!L.length || L[L.length - 1].at <= t) {
    const prev = L[L.length - 1];
    const gap = lo + Math.floor(C.rnd() * (hi - lo + 1));
    const at = prev ? prev.at + gap * SEQ5.bar : Math.ceil(SEQ5_HITS.from / SEQ5.bar) * SEQ5.bar + (gap - lo) * SEQ5.bar;
    const names = Object.keys(W).filter((n) => !prev || n !== prev.name);
    let r = C.rnd() * names.reduce((a, n) => a + W[n], 0), name = names[names.length - 1];
    for (const n of names) { if ((r -= W[n]) < 0) { name = n; break; } }
    L.push({ name, at });
  }
  return L;
}
// i colpi che cominciano entro SEQ5_LEAD s: [nome, fra quanti s, indice]
// (l'indice: audio.js non lo suona due volte)
export function seq5Hits(t) {
  if (!(t >= 0)) return [];
  const out = [];
  hit5List(t + SEQ5_LEAD).forEach((h, k) => { const d = h.at - t; if (d >= 0 && d <= SEQ5_LEAD) out.push([h.name, d, k]); });
  return out;
}

const turn = (b) => Math.max(1, Math.round(MUSIC.segment / BRANI[b].cycle)) * BRANI[b].cycle;
// la scaletta di una room: segs [brano, durata s] a turno (una durata
// Infinity: un brano solo); full: il primo turno parte al pieno
// ([§9.328] skirmish: una schermaglia su una mappa dell'editor, room
// "custom"; rnd: il caso dell'ordine delle schermaglie, per le prove)
export function musicPlan(room, only = null, { skirmish = false, rnd = vrand } = {}) {
  const one = (b) => ({ segs: [[b, Infinity]], full: false, brani: BRANI, tau: PART_TAU });
  const alt = (first, second, full = false) => ({ segs: [[first, turn(first)], [second, turn(second)]], full, brani: BRANI, tau: PART_TAU });
  // [§9.277] per ascoltare un brano solo, in qualunque room: ?musica=loop3
  if (only && BRANI[only]) return one(only);
  // ([§9.328, richiesta dell'autore: "nella campagna dallo scenario 6 in poi
  // in coda con gli altri loop ma mai per primo"] il brano 5 in fondo alle
  // scalette dei livelli 6, 7, 8 e 9; il 7, che aveva solo il 2, ora 2 e 5)
  if (room === "lvl01") return one("loop2");
  // ([§9.281, richiesta dell'autore] il 9: 3, 1, 2; l'8: 1, 2, 3; il 2: 1, 2)
  const seq = (...bs) => ({ segs: bs.map((b) => [b, turn(b)]), full: false, brani: BRANI, tau: PART_TAU });
  if (room === "lvl09") return seq("loop3", "loop1", "loop2", "loop5"); // (§9.277: era il solo brano 3)
  if (room === "lvl08") return seq("loop1", "loop2", "loop3", "loop5");
  if (room === "lvl07") return seq("loop2", "loop5"); // (§9.178: era come l'1, il solo brano 2)
  if (room === "lvl02") return alt("loop1", "loop2");
  if (room === "lvl04") return alt("loop3", "loop2"); // §9.278: il brano 3 per primo, poi a turno con quello del livello 1
  if (room === "lvl03") return alt("loop2", "loop1");
  // ([§9.280, richiesta dell'autore] il 5: il brano 3 come secondo, prima
  // dell'1; il 6: il brano 3 per primo, poi l'1; il menu principale: il 3;
  // il 7 era gia' col solo brano 2)
  if (room === "lvl05") return { segs: ["loop2", "loop3", "loop1"].map((b) => [b, turn(b)]), full: true, brani: BRANI, tau: PART_TAU };
  if (room === "lvl06") return seq("loop3", "loop1", "loop5");
  // ([§9.282] il menu entrava nel brano 3 a 7'39"; [§9.287, richiesta
  // dell'autore] ora il brano 4, dall'inizio; [§9.292] tutte le parti tranne
  // le percussioni, che entrano due giri dopo)
  if (room === "menu") return one("loop4");
  // ([§9.277] le schermaglie: i tre brani a turno; [§9.328, richiesta
  // dell'autore: "nelle schermaglie tra i brani random che possono
  // comparire"] i brani 1, 2, 3 e 5, in un ordine a caso a ogni partita
  // (Fisher-Yates, col caso degli effetti, vrand: la musica non tocca la partita), poi a turno in
  // quell'ordine; anche sulle mappe dell'editor, skirmish)
  if (skirmish || (typeof room === "string" && room.startsWith("sk_"))) {
    const bs = ["loop1", "loop2", "loop3", "loop5"];
    for (let i = bs.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [bs[i], bs[j]] = [bs[j], bs[i]]; }
    return { segs: bs.map((b) => [b, turn(b)]), full: false, brani: BRANI, tau: PART_TAU };
  }
  return one("loop1");
}

// [§9.290] le parti dei brani della scaletta di una room (per caricarle con
// la room: audio.js loadMusic)
export function musicParts(plan) {
  return [...new Set(plan.segs.flatMap(([b]) => (plan.brani[b] ? [...plan.brani[b].parts, ...(plan.brani[b].hits || [])] : [])))]; // (§9.325: e i colpi)
}

// Il field secondo l'ora: global.night 0 di giorno, 1 di notte, in mezzo al
// tramonto (alarm 0 a 1 a ogni passo) e all'alba (alarm 1 a 1 a ogni passo).
// Il giorno dura dayLen passi (manager.js: 6000 il primo, 4000 dopo ogni
// alba) e l'alarm 0 conta quelli che mancano al tramonto.
export function fieldLevel(m, g) {
  const N = MUSIC.fieldNight;
  const night = g.night || 0;
  if (night >= 1) return N;
  if (night > 0) return m.al.get(1) > 0 ? N + (1 - N) * (1 - night) : N; // alba: risale; tramonto: gia' giu'
  const a0 = m.al.get(0);
  if (!(a0 > 0)) return 1; // niente ciclo (schermaglia "sempre giorno"): mattina sempre
  const len = Math.max(m.dayLen || 0, a0);
  const p = 1 - a0 / len; // 0 all'alba, 1 al tramonto
  return 1 - (1 - N) * p;
}

// [§9.161] Il combattimento, per le percussioni del brano 2, con gli occhi di
// chi guarda (w: il suo specchio nella partita a due): quanti nemici visti
// sono a MUSIC.near px da una sua unita' (civili compresi, che stanno
// attorno agli edifici; non gli edifici: in lvl01 la citta' e' piena di
// nemici di guardia accanto alle mura e alle porte, lontani dai soldati, che
// non devono contare) (al piu' 10: basta sapere se sono DR2_MIN), e se una
// sua unita' e' stata colpita da
// poco (le zone "battle" degli allarmi d'attacco, g.alarms: anche i nemici
// che non si vedono, le frecce dalla nebbia; non gli incendi, che in lvl01
// non finiscono mai). Solo letture: niente che cambi la partita (la musica e'
// di chi guarda, nella partita in rete diversa per i due).
export function combat(w) {
  let near = 0;
  if (w && w.all) {
    for (const e of w.all("enemy_unit")) {
      if (!e.alive || !e.visible) continue;
      const a = w.nearest(e.x, e.y, "ally_unit");
      if (a && dhypot(a.x - e.x, a.y - e.y) < MUSIC.near) {
        if (++near >= 10) break;
      }
    }
  }
  const now = (w && w._stepNo) || 0, zones = (w && w.g && w.g.alarms && w.g.alarms.zones) || [];
  const hit = zones.some((z) => z.kind === "battle" && !z.ending && now - z.last <= MUSIC.alarmRecent);
  return { near, hit };
}

// le percussioni: su subito, giu' MUSIC.hold passi dopo l'ultima volta che
// ce n'era motivo (m.musicHold: del manager, non della partita)
function drums(m, w, info) {
  const h = m.musicHold || (m.musicHold = { dr1: -Infinity, dr2: -Infinity });
  const now = (w && w._stepNo) || 0;
  if (info.full && !h.fullSet) { h.dr1 = h.dr2 = now + MUSIC.fullHold - MUSIC.hold; h.fullSet = true; }
  const c = combat(w);
  if (c.near > 0 || c.hit) h.dr1 = Math.max(h.dr1, now);
  if (c.near >= MUSIC.dr2Min) h.dr2 = Math.max(h.dr2, now);
  return { dr1: now - h.dr1 <= MUSIC.hold ? 1 : 0, dr2: now - h.dr2 <= MUSIC.hold ? 1 : 0 };
}

// i volumi delle parti; info (audio.js): il brano che suona, da quanti s
// (elapsed), se parte al pieno (full); w: il mondo di chi guarda
export function musicLevels(m, g, info = null, w = null) {
  const out = {
    musica_archi: 1,
    musica_field: fieldLevel(m, g),
    musica_drone: Math.min(1, Math.max(0, (g.pop || 0) / MUSIC.droneFull)),
  };
  // [§9.277] il brano 3: [§9.278] la sequenza delle combinazioni (SEQ3), dal
  // tempo che ha suonato in tutto (i turni prima, played, e questo)
  if (info && info.brano === "loop3") Object.assign(out, seq3Levels((info.offset || 0) + (info.played || 0) + info.elapsed)); // (§9.282: offset)
  // [§9.287] il brano 4: la sequenza degli ingressi (SEQ4)
  if (info && info.brano === "loop4") {
    const t = (info.offset || 0) + (info.played || 0) + info.elapsed;
    Object.assign(out, seq4Levels(t));
    out._at = seq4Next(t); // §9.289: i cambi sul primo campione del giro dopo
  }
  // [§9.324] il brano 5: violini, around the head, il fagotto (SEQ5)
  if (info && info.brano === "loop5") {
    const t = (info.offset || 0) + (info.played || 0) + info.elapsed;
    Object.assign(out, seq5Levels(t));
    out._at = seq5Next(t);
    out._hits = seq5Hits(t); // §9.325: i colpi secchi
  }
  if (info && info.brano === "loop2") {
    const d = drums(m, w, info);
    Object.assign(out, {
      musica2_piano: 1,
      musica2_bass: info.full ? 1 : Math.min(1, Math.max(0, info.elapsed / MUSIC.bassRamp)),
      musica2_dr1: d.dr1,
      musica2_dr2: d.dr2,
    });
  }
  return out;
}
