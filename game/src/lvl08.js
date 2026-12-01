// [§9.260, regia dell'autore] Livello 8: le razzie.
//
// "non ci sono municipi, il giocatore deve razziare e uccidere lavoratori
// nemici, case magazzini granai e campi per raccogliere risorse. Ogni volta
// che fa questo riceve la risorsa con l'animazione al pari di quando
// distrugge le casse. La base nemica in fondo alla mappa genera soldati
// senza economia a intervalli regolari. [...] L'obiettivo e' di distruggere
// i due castelli della base in fondo alla mappa. C'e' un terzo castello
// nemico vicino al [gruppo] delle miniere circondato da mura. In quei
// magazzini c'e' parecchio oro come reward per la difficolta'. I soldati
// nemici gia' piazzati hanno un atteggiamento difensivo verso le risorse e i
// lavoratori piu' vicini. Se uccisi vengono mandati rinforzi dalla base
// nemica a pattugliare l'area. [...] I lavoratori nemici possono scappare
// verso la base in modo da aumentare la difficolta', per poi tornare al
// posto di lavoro quando il pericolo e' passato."
//
// La mappa e' quella dell'autore (mappe/lvl08.dvmap, §9.259): il rosso in
// cima dietro le mura (castello, caserme, stalla, torri), il blu lungo tutta
// la valle verso sud, la base in fondo (sotto le mura a y 9076).
// - La partenza: l'esercito dei sopravvissuti dentro le mura (LV8.army) e la
//   popolazione massima LV8.popcap (non ci sono case ne' lavoratori: il
//   castello e le caserme li ospitano); le risorse di sempre.
// - I posti di guardia: i soldati nemici piazzati, a gruppi (vicini fra loro
//   entro LV8.clusterR), fuori dalla base; ogni posto ha i lavoratori piu'
//   vicini. Un soldato del posto va contro l'alleato piu' vicino al posto
//   (entro guardR) o a uno dei suoi lavoratori (entro workerGuardR); se no
//   torna al posto (come scr_difendi del livello 2).
// - I rinforzi: un posto che ha perso soldati, dopo reinforceDelay passi,
//   riceve dalla base quanti ne mancano (fra quelli che la base ha fatto
//   nascere), che vanno a pattugliarne l'area (il posto e i luoghi di lavoro
//   dei suoi lavoratori, a giro), difendendola come gli altri; al piu'
//   reinforceWaves volte per posto.
// - La base: genera un soldato ogni baseEvery passi (caserme: guerriero,
//   picchiere, arciere; stalle: cavaliere), finche' ne ha baseCap di suoi;
//   tutti i soldati della base la difendono. Niente economia (non c'e' un
//   centro nemico: levels.js non crea enemy_eco).
// - I lavoratori nemici: lavorano (cibo ai campi, oro alle miniere, legna
//   agli alberi, il piu' vicino al loro posto); con un soldato alleato a
//   meno di fleeR scappano verso la base (refuge); tornano al lavoro quando
//   nessun alleato e' a meno di safeR da loro e dal posto di lavoro per calm
//   passi.
// - Il bottino (loot): un lavoratore ucciso, una casa, un magazzino, un
//   mulino (granaio) o un campo distrutti, con un alleato vicino, danno le
//   loro risorse con l'icona che sale, come le casse del livello 1
//   (*_prizedrawer). I magazzini dentro le mura del castello delle miniere:
//   tanto oro.
// - Vittoria: i due castelli della base distrutti. Sconfitta: quella senza
//   mosse di sempre (§9.39).
// - [§9.262, richiesta dell'autore: "va aggiunta pioggia e nebbia a tutto il
//   livello [...] la trama e' che la nebbia sta rendendo difficile
//   procurarsi le risorse e l'unico modo per non morire di fame e'
//   razziare"] La nebbia (sk_nebbia, §9.122) su tutta la mappa, e la
//   pioggia che non smette (manager.js).
import { pointDistance } from "./gm.js";
import { dhypot } from "./dmath.js"; // §9.152
import { orderWork } from "./civilians.js";
import { freeSpawnEnemy } from "./enemies.js";
import { dialogOpen } from "./hints.js";

export const LV8 = {
  popcap: 60,             // la popolazione massima (niente case; l'esercito di partenza ne occupa 34)
  // l'esercito dei sopravvissuti, dentro le mura davanti alla porta
  army: [["ally_warrior", 6], ["ally_picchiere", 4], ["ally_arciere", 4], ["ally_cavaliere", 2]],
  armyAt: [1450, 640], armyGap: 70,
  baseY: 9000,            // sotto: la base nemica
  baseAt: [1450, 9450],   // il suo mezzo (difesa e raccolta)
  baseR: 1300,            // la difende contro gli alleati a tanti px
  clusterR: 350,          // soldati piazzati a meno di tanti px l'uno dall'altro: lo stesso posto
  guardR: 700,            // un posto si difende contro gli alleati a tanti px dal suo mezzo
  workerGuardR: 350,      // e a tanti px dai suoi lavoratori
  workerPostR: 1500,      // i lavoratori di un posto: a meno di tanti px dal suo mezzo
  guardEvery: 15,         // passi fra un giro delle guardie e l'altro
  baseEvery: 1800,        // la base genera un soldato ogni tanti passi (30 s)
  baseCap: 16,            // finche' ne ha tanti suoi
  basePool0: 4,           // quanti ne ha gia' alla partenza
  reinforceDelay: 1200,   // un posto ridotto riceve i rinforzi dopo tanti passi (20 s)
  reinforceWaves: 2,      // al piu' tante volte
  patrolNext: 110,        // a tanti px dalla tappa, la tappa dopo
  patrolGap: 400,         // le tappe del giro distanti almeno tanti px (vicine, arrivavano subito e restavano fermi)
  farWalk: 600,           // oltre tanti px si cammina col campo (goTo)
  giveUp: 500,            // chi insegue un alleato ormai piu' lontano di tanti px torna al posto
  fleeR: 450,             // un lavoratore scappa con un alleato a tanti px
  safeR: 900,             // torna quando nessun alleato e' a tanti px da lui e dal posto di lavoro
  calm: 300,              // per tanti passi
  refuge: [1450, 9350],   // dove scappano (la base)
  workR: 600,             // la risorsa del lavoratore: la piu' vicina entro tanti px dal suo posto
  lootNear: 700,          // il bottino conta con un alleato a tanti px
  // il bottino: [risorsa, quanto] (l'omino: della risorsa del suo lavoro)
  loot: {
    enemy_omino: 40,
    enemy_house: [["food", 100], ["wood", 80]],
    enemy_campo: [["food", 150]],
    enemy_mulino: [["food", 400]],
    enemy_magazzino: [["wood", 200], ["gold", 120]],
    gold: [["gold", 1000]], // i magazzini del castello delle miniere
  },
  minesCastleR: 900,      // i magazzini a meno di tanti px dal castello fuori dalla base: quelli dell'oro
  nearMinesR: 1000,       // un alleato a tanti px dal castello delle miniere: il dialogo
  nearBaseY: 8300,        // un alleato piu' giu': il dialogo della base
  // [§9.262] la nebbia su tutto il livello: una griglia di sk_nebbia (colonne
  // mistX, righe a non piu' di mistStep px); le impostazioni come nell'editor
  // (mapfile.js FOG_SETTINGS)
  mistX: [600, 2000], mistStep: 800,
  mistSet: { density: 0.75, speed: 0.5, life: 150, count: 4, every: 40 },
};

const PRIZE = { food: "cibo_prizedrawer", wood: "legno_prizedrawer", gold: "oro_prizedrawer" };
const COMBAT = new Set(["enemy_warrior", "enemy_picchiere", "enemy_arciere", "enemy_cavaliere"]);
const soldier = (e) => e.alive && COMBAT.has(e.object);
const LOOTED = ["enemy_omino", "enemy_house", "enemy_campo", "enemy_mulino", "enemy_magazzino"];
const BASE_UNITS = { enemy_caserma: ["enemy_warrior", "enemy_picchiere", "enemy_arciere"], enemy_stalla: ["enemy_cavaliere"] };

// il lavoro di un lavoratore dal suo posto: la risorsa piu' vicina fra
// campo, miniera e albero
function jobAt(w, x, y) {
  let best = null;
  for (const [kind, obj] of [["food", "enemy_campo"], ["gold", "miniera_oro"], ["wood", "albero"]]) {
    const t = w.nearest(x, y, obj);
    if (!t) continue;
    const d = pointDistance(x, y, t.x, t.y) - (kind === "food" ? 80 : 0); // (i campi sono larghi)
    if (d < LV8.workR && (!best || d < best.d)) best = { kind, t, d };
  }
  return best;
}
function goWork(w, o) {
  const j = jobAt(w, o.l8wx, o.l8wy);
  if (!j) { orderWork(w, w.path, o, "move", { x: o.l8wx, y: o.l8wy }); return; }
  o.l8job = j.kind;
  orderWork(w, w.path, o, j.kind, j.kind === "food" ? null : j.t);
}

// l'alleato (un'unita') piu' vicino a (x, y) entro r, o null
function allyNear(w, x, y, r) {
  const a = w.nearest(x, y, "ally_unit");
  return a && pointDistance(x, y, a.x, a.y) < r ? a : null;
}

// verso (x, y) come i difensori del livello 2 (scr_difendi): warwork 1
// insegue, 4 cammina
function sendTo(e, x, y, warwork) {
  if (e.action !== 1) e.alarm.set(0, 15);
  e.action = 1; e.warwork = warwork; e.dirox = Math.round(x); e.diroy = Math.round(y);
}
// verso (x, y) camminando: da lontano col campo dei nemici (passa dalle loro
// porte, come le pattuglie del livello 7: lvl07.js walkTo; uscendo dalla base
// senza restavano contro le mura), da vicino dritti
function goTo(w, e, x, y) {
  if (dhypot(e.x - x, e.y - y) < LV8.farWalk) { sendTo(e, x, y, 4); return; }
  const p = w.path;
  if (e.action !== 1) e.alarm.set(0, 12);
  Object.assign(e, { action: 1, warwork: 0, role: 31, dirox: Math.round(x), diroy: Math.round(y),
                     flow_field: p.flowField(p.goalField(x, y, true, false, true)) });
}

export function enemyManagerLv8() {
  return {
    create(i, w) {
      const g = w.g;
      i.sprite_index = null;
      g.popcap = LV8.popcap;
      // l'esercito: in file davanti alla porta, dentro le mura
      let k = 0;
      for (const [o, n] of LV8.army) {
        for (let m = 0; m < n; m++, k++) {
          const u = w.create(o, LV8.armyAt[0] + ((k % 8) - 3.5) * LV8.armyGap, LV8.armyAt[1] - Math.floor(k / 8) * LV8.armyGap);
          w.path.occupy(u);
        }
      }
      // la nebbia, su tutta la mappa ([§9.262] la pioggia la fa il manager)
      // (righe distribuite su tutta l'altezza, a non piu' di mistStep px)
      const rows = Math.ceil(w.roomH / LV8.mistStep);
      for (let r = 0; r < rows; r++) {
        const y = Math.round(((r + 0.5) * w.roomH) / rows);
        for (const x of LV8.mistX) w.create("sk_nebbia", x, y, { init: (o) => { o.settings = { ...LV8.mistSet }; } });
      }
      // i soldati della base, e i posti di guardia (gruppi di soldati vicini)
      const out = [];
      for (const e of w.all("enemy_unit")) {
        if (!soldier(e)) continue;
        e.l8home = [Math.round(e.x), Math.round(e.y)]; // (tornano al loro posto)
        if (e.y > LV8.baseY) { e.l8post = 0; continue; }
        out.push(e);
      }
      const posts = [{ x: LV8.baseAt[0], y: LV8.baseAt[1], r: LV8.baseR, n0: 0, base: 1, workers: [], lostAt: -1, waves: 0, route: [LV8.baseAt] }];
      const seen = new Set();
      for (const e of out) {
        if (seen.has(e)) continue;
        const grp = [e], q = [e];
        seen.add(e);
        while (q.length) {
          const a = q.pop();
          for (const b of out) if (!seen.has(b) && dhypot(a.x - b.x, a.y - b.y) < LV8.clusterR) { seen.add(b); grp.push(b); q.push(b); }
        }
        const id = posts.length, x = grp.reduce((s, u) => s + u.x, 0) / grp.length, y = grp.reduce((s, u) => s + u.y, 0) / grp.length;
        for (const u of grp) u.l8post = id;
        posts.push({ x: Math.round(x), y: Math.round(y), r: LV8.guardR, n0: grp.length, workers: [], lostAt: -1, waves: 0, route: [] });
      }
      // i lavoratori: al lavoro; quelli vicini a un posto sono suoi
      for (const o of w.all("enemy_omino")) {
        Object.assign(o, { l8wx: Math.round(o.x), l8wy: Math.round(o.y), l8flee: 0, l8calm: 0 });
        let best = null;
        posts.forEach((p, id) => { if (id && dhypot(p.x - o.x, p.y - o.y) < LV8.workerPostR && (!best || dhypot(p.x - o.x, p.y - o.y) < dhypot(best.x - o.x, best.y - o.y))) best = p; });
        if (best) best.workers.push(o.id);
        goWork(w, o);
      }
      // il giro dei rinforzi: il posto e i luoghi di lavoro dei suoi
      // lavoratori, le tappe ad almeno patrolGap l'una dall'altra
      for (const p of posts) {
        if (p.base) continue;
        p.route = [[p.x, p.y]];
        for (const o of w.byIds(p.workers)) {
          if (p.route.every(([x, y]) => dhypot(x - o.l8wx, y - o.l8wy) >= LV8.patrolGap)) p.route.push([o.l8wx, o.l8wy]);
        }
      }
      // il bottino da guardare: [id, oggetto, x, y, lavoro]; i magazzini del castello delle miniere: l'oro
      const castles = [...w.all("enemy_castello")];
      const mines = castles.find((c) => c.y < LV8.baseY);
      const goal = castles.filter((c) => c.y > LV8.baseY);
      for (const c of goal) c.l8goal = 1;
      const loot = [];
      for (const n of LOOTED) {
        for (const b of w.all(n)) {
          const gold = n === "enemy_magazzino" && mines && dhypot(b.x - mines.x, b.y - mines.y) < LV8.minesCastleR;
          if (gold) b.l8gold = 1;
          loot.push([b.id, gold ? "gold" : n, Math.round(b.x), Math.round(b.y), null]);
        }
      }
      g.l8 = { t: 0, posts, loot, goal: goal.map((c) => c.id), goalN: goal.length, goalLeft: goal.length,
               minesX: mines ? mines.x : -1e6, minesY: mines ? mines.y : -1e6, goldN: loot.filter((l) => l[1] === "gold").length, goldLeft: 0,
               spawnK: 0, said: {}, looted: 0, sent: 0 };
      g.l8.goldLeft = g.l8.goldN;
      for (let n = 0; n < LV8.basePool0; n++) spawnAtBase(w, g.l8);
      i.alarm.set(1, 60);
    },
    alarm1(i, w) { say(w, "dialogo_8_0", armyAt(w)); },
    step(i, w) {
      const g = w.g, L = g.l8;
      if (!L || g.victory === 1 || g.gameover === 1) return;
      L.t++;
      // la vista sull'esercito (la vista della mappa e' larga quanto la
      // mappa: cominciava dal bordo sinistro, coi soldati al bordo destro)
      if (L.t === 1 && w.cam) { w.cam.x = LV8.armyAt[0] - w.cam.w / 2; w.cam.y = 0; w.cam.clamp(); }
      if (L.t % 5 === 0) lootStep(w, L);
      if (L.t % LV8.guardEvery === 0) guardStep(w, L);
      if (L.t % 20 === 10) workersStep(w, L);
      if (L.t % 30 === 0) reinforceStep(w, L);
      if (L.t % LV8.baseEvery === 0) spawnAtBase(w, L);
      if (L.t % 30 === 15) talkStep(w, L);
      // la vittoria: i due castelli della base
      if (L.t % 10 === 0) {
        const left = w.byIds(L.goal, "enemy_castello").length;
        if (left < L.goalLeft && left > 0 && !L.said.one) { L.said.one = 1; say(w, "dialogo_8_6", armyAt(w)); }
        L.goalLeft = left;
        if (L.goalN && !left) { g.victory = 1; w.create("victory_manager", 0, 0); }
      }
    },
  };
}

const say = (w, name, at) => { if (at) w.create(name, at[0], at[1]); };
// dove parlano: il soldato alleato piu' vicino al centro della vista
function armyAt(w) {
  const c = w.cam, u = c ? w.nearest(c.x + c.w / 2, c.y + c.h / 2, "ally_militare") : w.nearest(0, 0, "ally_militare");
  return u ? [u.x, u.y] : null;
}

// il bottino: chi non c'e' piu' (con un alleato vicino) da' le sue risorse
function lootStep(w, L) {
  const alive = new Map();
  for (const n of LOOTED) for (const b of w.all(n)) alive.set(b.id, b);
  const keep = [];
  for (const l of L.loot) {
    const b = alive.get(l[0]);
    if (b) {
      if (l[1] === "enemy_omino") { l[2] = Math.round(b.x); l[3] = Math.round(b.y); l[4] = b.l8job || l[4]; }
      keep.push(l);
      continue;
    }
    if (!allyNear(w, l[2], l[3], LV8.lootNear)) continue; // (perso in altro modo: niente)
    const R = l[1] === "enemy_omino" ? [[l[4] || "food", LV8.loot.enemy_omino]] : LV8.loot[l[1]];
    R.forEach(([res, n], k) => {
      w.g[res] += n;
      w.create(PRIZE[res], l[2] + (k - (R.length - 1) / 2) * 50, l[3] - 20 * k);
    });
    if (l[1] === "gold") L.goldLeft--;
    L.looted++;
    if (L.looted === 1 && !L.said.loot) { L.said.loot = 1; say(w, "dialogo_8_2", [l[2], l[3]]); }
  }
  L.loot = keep;
}

// le guardie dei posti (e della base): contro l'alleato vicino al posto o
// ai suoi lavoratori; se no al posto, o lungo il giro (i rinforzi)
function guardStep(w, L) {
  const workers = new Map();
  for (const o of w.all("enemy_omino")) workers.set(o.id, o);
  const threat = L.posts.map((p) => {
    let a = allyNear(w, p.x, p.y, p.r);
    if (!a) for (const id of p.workers) { const o = workers.get(id); if (o && (a = allyNear(w, o.x, o.y, LV8.workerGuardR))) break; }
    return a;
  });
  for (const e of w.all("enemy_unit")) {
    if (e.l8post === undefined || !soldier(e) || e.retreat || e.warwork === 2) continue; // (colpisce)
    const p = L.posts[e.l8post], a = threat[e.l8post];
    // (chi insegue un alleato ormai lontano lo lascia)
    if (e.warwork === 1) {
      const n = w.nearest(e.x, e.y, "ally_unit");
      if (a || (n && pointDistance(e.x, e.y, n.x, n.y) < LV8.giveUp)) continue;
      Object.assign(e, { warwork: 0, action: 0, speed: 0 });
    }
    if (a) { sendTo(e, a.x, a.y, 1); continue; }
    if (e.l8route) {
      // i rinforzi: il giro
      const [tx, ty] = p.route[e.l8rk % p.route.length], d = dhypot(e.x - tx, e.y - ty);
      if (d < LV8.patrolNext || (e.action === 0 && d < LV8.patrolNext * 2)) {
        e.l8rk = (e.l8rk + 1) % p.route.length;
        goTo(w, e, ...p.route[e.l8rk]);
      } else if (e.action === 0 || e.warwork === 1) goTo(w, e, tx, ty);
      continue;
    }
    const home = e.l8home || [p.x, p.y];
    if (pointDistance(home[0], home[1], e.x, e.y) > p.r / 2.5 && (e.action === 0 || e.warwork === 1)) goTo(w, e, home[0], home[1]);
  }
}

// la base genera un soldato (a turno dalle caserme e dalle stalle rimaste)
function spawnAtBase(w, L) {
  let mine = 0;
  for (const e of w.all("enemy_unit")) if (e.l8spawn && e.l8post === 0 && soldier(e)) mine++;
  if (mine >= LV8.baseCap) return null;
  const B = [];
  for (const n of Object.keys(BASE_UNITS)) for (const b of w.all(n)) if (b.y > LV8.baseY) B.push(b);
  if (!B.length) return null;
  const b = B[L.spawnK % B.length], kinds = BASE_UNITS[b.object], o = kinds[Math.floor(L.spawnK / B.length) % kinds.length];
  L.spawnK++;
  const u = w.create(o, b.x, b.y + 120);
  freeSpawnEnemy(u, w);
  Object.assign(u, { l8post: 0, l8spawn: 1, l8home: [Math.round(u.x), Math.round(u.y)] });
  return u;
}

// i rinforzi: ai posti che hanno perso soldati, dalla base
function reinforceStep(w, L) {
  const count = new Map();
  for (const e of w.all("enemy_unit")) if (soldier(e) && e.l8post) count.set(e.l8post, (count.get(e.l8post) || 0) + 1);
  L.posts.forEach((p, id) => {
    if (p.base) return;
    const missing = p.n0 - (count.get(id) || 0);
    if (missing <= 0) { p.lostAt = -1; return; }
    if (p.waves >= LV8.reinforceWaves) return;
    if (p.lostAt < 0) { p.lostAt = L.t; return; }
    if (L.t - p.lostAt < LV8.reinforceDelay) return;
    // i piu' vicini al posto fra quelli nati nella base
    const pool = [...w.all("enemy_unit")].filter((e) => soldier(e) && e.l8spawn && e.l8post === 0 && (e.warwork === 0 || e.warwork === 4))
      .sort((a, b) => dhypot(a.x - p.x, a.y - p.y) - dhypot(b.x - p.x, b.y - p.y)).slice(0, missing);
    if (!pool.length) return;
    pool.forEach((e) => { Object.assign(e, { l8post: id, l8route: 1, l8rk: 0, l8home: null }); goTo(w, e, ...p.route[0]); });
    p.waves++; p.lostAt = -1; L.sent += pool.length;
    if (!L.said.reinf) { L.said.reinf = 1; say(w, "dialogo_8_3", armyAt(w)); }
  });
}

// i lavoratori: scappano verso la base con un alleato vicino; tornano al
// lavoro quando il pericolo e' passato
function workersStep(w, L) {
  const flee = (o) => orderWork(w, w.path, o, "move", { x: LV8.refuge[0] + ((o.id * 37) % 300) - 150, y: LV8.refuge[1] + ((o.id * 53) % 160) - 80 });
  for (const o of w.all("enemy_omino")) {
    if (!o.alive || o.l8wx === undefined) continue;
    if (!o.l8flee) {
      if (!allyNear(w, o.x, o.y, LV8.fleeR) || o.y > LV8.baseY) continue;
      o.l8flee = 1; o.l8calm = 0;
      flee(o);
      continue;
    }
    if (allyNear(w, o.x, o.y, LV8.safeR) || allyNear(w, o.l8wx, o.l8wy, LV8.safeR)) {
      o.l8calm = 0;
      // (colpito, il lavoratore scatta via di 200 px per conto suo: di nuovo verso la base)
      if (o.y < LV8.baseY && (o.action === 0 || o.diroy < LV8.baseY)) flee(o);
      continue;
    }
    o.l8calm += 20;
    if (o.l8calm < LV8.calm) continue;
    o.l8flee = 0;
    goWork(w, o);
  }
}

// i dialoghi dei luoghi: il castello delle miniere, la base
function talkStep(w, L) {
  if (dialogOpen(w)) return;
  if (!L.said.mines && L.minesX > 0) {
    const a = allyNear(w, L.minesX, L.minesY, LV8.nearMinesR);
    if (a && a.y < L.minesY) { L.said.mines = 1; say(w, "dialogo_8_4", [a.x, a.y]); return; }
  }
  if (!L.said.base) {
    for (const a of w.all("ally_militare")) {
      if (a.y > LV8.nearBaseY) { L.said.base = 1; say(w, "dialogo_8_5", [a.x, a.y]); return; }
    }
  }
}
