// [§9.259, §9.260] Prova nel browser del livello 8: la mappa dell'autore
// (mappe/lvl08.dvmap, tools/24_dvmap.mjs) e la regia delle razzie (lvl08.js).
//   mappa      3000 x 10000, la vista in cima; gli edifici rossi e blu della
//              mappa, gli arcieri dentro (1, 1, 2), le case blu nei loro stili,
//              i 24 pezzi dei ponti
//   partenza   l'esercito (16) dentro le mura, popolazione massima 60, i 7
//              posti di guardia, la base coi suoi primi 4, i lavoratori al
//              lavoro, niente economia nemica, il dialogo
//   tempesta   [§9.262] la nebbia su tutta la mappa (26 sk_nebbia), la pioggia
//              da subito, che dopo minuti non e' ancora smessa
//   fuga       un guerriero accanto ai lavoratori dei campi in alto: scappano
//              verso la base, le guardie del posto gli vanno contro; via il
//              guerriero, tornano al lavoro
//   bottino    un lavoratore ucciso, una casa distrutta: le risorse e l'icona
//   rinforzi   uccisi i cavalieri di un posto: dopo 20 s ne partono dalla
//              base altrettanti (fra quelli che la base ha), che arrivano e
//              girano nell'area
//   base       ne genera uno ogni 30 s
//   oro        un magazzino del castello delle miniere: 1000 d'oro
//   vittoria   i due castelli della base distrutti
//   sconfitta  (pagina nuova) nessun soldato e niente risorse: senza mosse
// Esce con 1 se qualcosa non torna.
//
//   python3 -m http.server 8123 --directory game     (in un altro terminale)
//   node game/test/browser/lvl08.mjs
const mod = process.env.PLAYWRIGHT_MODULE || "playwright";
const { chromium } = await import(mod);
const base = process.env.BASE || "http://localhost:8123";
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; page.on("pageerror", (e) => errs.push(e.message));
const open = async () => {
  await page.goto(`${base}/index.html?room=lvl08&nostart=1&seed=1`);
  await page.waitForFunction(() => window.__game && window.__game.ready, null, { timeout: 180000 });
  await page.evaluate(() => {
    const G = window.__game, w = G.world;
    window.__t = {
      close() { for (const i of [...w.instances]) if (i.alive && /^dialogo_/.test(i.object)) w.destroy(i); },
      run(n) { for (let k = 0; k < n; k++) { G.advance(1); if (k % 30 === 0) this.close(); } },
      tp(u, x, y) { w.path.free(u); w.setPos(u, x, y); Object.assign(u, { dirox: x, diroy: y, action: 0, warwork: 0 }); w.path.occupy(u); },
      post: (k) => [...w.all("enemy_unit")].filter((e) => e.l8post === k && e.object !== "enemy_omino"),
      workersOf: (k) => w.byIds(w.g.l8.posts[k].workers),
    };
  });
};
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "ok   " : "FAIL ") + name + (extra && !ok ? "  " + extra : "")); if (!ok) fails++; };
await open();
const r = await page.evaluate(() => {
  const G = window.__game, w = G.world, g = G.g, T = window.__t, n = (o) => w.number(o), out = {};
  G.advance(70);
  const L = g.l8;
  out.mappa = { room: [w.roomW, w.roomH], camY: Math.round(G.cam.y), camMid: Math.round(G.cam.x + G.cam.w / 2),
                red: ["castello", "caserma", "stalla", "torre", "mura_ori", "mura_vert", "porta_ori"].map(n),
                blue: ["enemy_castello", "enemy_caserma", "enemy_torre", "enemy_house", "enemy_campo", "enemy_mulino", "enemy_magazzino"].map(n),
                garrison: [...w.all("torre"), ...w.all("castello")].map((t) => t.npresidio).sort(),
                houses: [...new Set([...w.all("enemy_house")].map((h) => h.sprite_index))].sort(),
                bridges: [...w.instances].filter((i) => i.alive && /^ponte_m\d[a-z]?_[sce]$/.test(i.object)).length };
  out.partenza = { army: n("ally_unit"), inside: [...w.all("ally_unit")].every((u) => u.y < 823), popcap: g.popcap, posts: L.posts.length - 1,
                   guards: L.posts.slice(1).reduce((s, p) => s + p.n0, 0), pool: [...w.all("enemy_unit")].filter((e) => e.l8spawn).length,
                   mist: n("sk_nebbia"), eco: w.exists("enemy_eco"), dialog: n("dialogo_8_0") };
  T.run(1200);
  out.partenza.rain = g.raining === 1 && w.overcast > 0.9;
  out.partenza.working = [...w.all("enemy_omino")].filter((o) => o.action !== 0).length;
  // la fuga: un guerriero accanto ai lavoratori dei campi in alto (posto 1)
  const war = [...w.all("ally_warrior")][0]; war.life = war.slife = 1e6;
  const ws = T.workersOf(1), o0 = ws[0];
  T.tp(war, o0.x + 80, o0.y);
  T.run(120);
  out.fuga = { fleeing: ws.filter((o) => o.alive && o.l8flee).length, down: ws.filter((o) => o.alive && o.l8flee && o.diroy > 9000).length,
               guards: T.post(1).filter((e) => e.warwork >= 1).length, workers: ws.length };
  T.tp(war, 1450, 600); war.life = war.slife = 1e6;
  T.run(900);
  out.fuga.back = ws.filter((o) => o.alive && !o.l8flee).length;
  // il bottino: un lavoratore ucciso accanto al guerriero, una casa
  const o1 = [...w.all("enemy_omino")].find((o) => o.l8job === "gold");
  T.tp(war, o1.x + 120, o1.y); const job = o1.l8job, r0 = g[job], p0 = n("oro_prizedrawer");
  o1.life = 0; T.run(20);
  out.bottino = { job, got: g[job] - r0, icon: n("oro_prizedrawer") - p0 };
  const h = [...w.all("enemy_house")][0];
  T.tp(war, h.x + 160, h.y + 120); const f0 = g.food, w0 = g.wood;
  h.life = 0; T.run(30);
  out.bottino.house = [g.food - f0, g.wood - w0];
  out.bottino.dialog = !!L.said.loot;
  // i rinforzi: uccisi i cavalieri del posto vicino alle rovine (y 7500)
  const k = L.posts.findIndex((p) => !p.base && p.y > 7000);
  const P = L.posts[k], n0 = P.n0;
  const pool0 = [...w.all("enemy_unit")].filter((e) => e.l8spawn && e.l8post === 0).length;
  for (const e of T.post(k)) e.life = 0;
  T.tp(war, 1450, 600);
  T.run(1300);
  out.rinforzi = { n0, pool0, sent: T.post(k).length, route: T.post(k).every((e) => e.l8route === 1), dialog: !!L.said.reinf };
  T.run(5400);
  out.rinforzi.there = T.post(k).filter((e) => Math.hypot(e.x - P.x, e.y - P.y) < 1200).length;
  out.rinforzi.moving = 0;
  const pos = T.post(k).map((e) => [e.x, e.y]);
  T.run(600);
  out.rinforzi.moving = T.post(k).filter((e, j) => pos[j] && Math.hypot(e.x - pos[j][0], e.y - pos[j][1]) > 50).length;
  // la base: uno ogni 30 s
  const b0 = L.spawnK; T.run(1800);
  out.base = { more: L.spawnK - b0 };
  out.partenza.stillRain = g.raining === 1; // (dopo oltre due minuti e mezzo: non smette)
  // l'oro del castello delle miniere
  const gb = [...w.all("enemy_magazzino")].filter((b) => b.l8gold);
  T.tp(war, gb[0].x + 220, gb[0].y + 160); const gg = g.gold;
  gb[0].life = 0; T.run(30);
  out.oro = { stores: gb.length, got: g.gold - gg, left: L.goldLeft };
  // la vittoria
  const cs = [...w.all("enemy_castello")].filter((c) => c.l8goal);
  cs[0].life = 0; T.run(60);
  out.vittoria = { castles: cs.length, oneLeft: L.goalLeft, said: !!L.said.one };
  cs[1].life = 0; T.run(60);
  out.vittoria.victory = g.victory === 1 && w.exists("victory_manager");
  return out;
});
console.log(JSON.stringify(r));
const M = r.mappa, S = r.partenza;
check("mappa: 3000 x 10000, la vista in cima sull'esercito", M.room[0] === 3000 && M.room[1] === 10000 && M.camY === 0 && Math.abs(M.camMid - 1450) < 5, JSON.stringify(M));
check("mappa: gli edifici rossi e blu", JSON.stringify(M.red) === "[1,2,1,2,6,4,1]" && JSON.stringify(M.blue) === "[3,4,12,19,14,3,9]");
check("mappa: arcieri dentro, case blu, ponti", JSON.stringify(M.garrison) === "[1,1,2]" && M.houses.length >= 5 && M.houses.every((s) => /^c[1-6]b$/.test(s)) && M.bridges === 24);
check("partenza: l'esercito dentro le mura, popolazione 60", S.army === 16 && S.inside && S.popcap === 60);
check("partenza: 7 posti di guardia (41 soldati), la base coi primi 4", S.posts === 7 && S.guards === 41 && S.pool === 4);
check("partenza: i lavoratori al lavoro, niente economia, il dialogo", S.working >= 35 && !S.eco && S.dialog === 1);
check("tempesta: la nebbia su tutta la mappa, piove da subito e non smette", S.mist === 26 && S.rain && S.stillRain, JSON.stringify(S));
check("fuga: i lavoratori verso la base, le guardie contro il guerriero", r.fuga.fleeing >= 3 && r.fuga.down === r.fuga.fleeing && r.fuga.guards >= 3);
check("fuga: passato il pericolo tornano al lavoro", r.fuga.back === r.fuga.workers);
check("bottino: il lavoratore ucciso, la sua risorsa con l'icona", r.bottino.got === 40 && r.bottino.icon >= 1);
check("bottino: la casa, cibo e legna; il dialogo", r.bottino.house[0] === 100 && r.bottino.house[1] === 80 && r.bottino.dialog);
check("rinforzi: partiti dalla base quanti ne mancano (fra quelli che ha), il dialogo", r.rinforzi.sent >= Math.min(r.rinforzi.n0, r.rinforzi.pool0) && r.rinforzi.sent <= r.rinforzi.n0 && r.rinforzi.route && r.rinforzi.dialog);
check("rinforzi: arrivati, girano nell'area", r.rinforzi.there >= r.rinforzi.n0 - 1 && r.rinforzi.moving >= 1);
check("base: un soldato ogni 30 s", r.base.more >= 1);
check("oro: il magazzino del castello delle miniere, 1000", r.oro.stores === 2 && r.oro.got === 1000 && r.oro.left === 1);
check("vittoria: i due castelli della base", r.vittoria.castles === 2 && r.vittoria.oneLeft === 1 && r.vittoria.said && r.vittoria.victory);
// la sconfitta senza mosse
await open();
const lost = await page.evaluate(() => {
  const G = window.__game, w = G.world, g = G.g;
  G.advance(10);
  for (const u of [...w.all("ally_unit")]) u.life = 0;
  Object.assign(g, { food: 0, wood: 0, gold: 0 });
  window.__t.run(400);
  return { gameover: g.gameover === 1, nomoves: g.nomovesLost === 1 };
});
check("sconfitta: senza soldati ne' risorse", lost.gameover && lost.nomoves, JSON.stringify(lost));
check("nessun errore nella pagina", !errs.length, errs.join(" | "));
await browser.close();
console.log(fails ? `${fails} prove fallite` : "tutto bene");
process.exit(fails ? 1 : 0);
