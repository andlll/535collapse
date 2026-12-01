// [§9.274] Prova nel browser del livello 9, "King of Two Hills": la mappa
// dell'autore (mappe/lvl09.dvmap) e la regia dei due valichi (lvl09.js).
//   partenza   9500 x 5000; sui valichi le due torri nemiche con due arcieri
//              dentro; il giocatore con due arieti, due catapulte e la pietra
//              per due torri; i valichi del nemico, il suo conto gia' avviato
//              (10:00), quello del giocatore fermo a 15:00; l'economia
//              nemica; il dialogo; i due rombi sulla minimappa
//   conto      dopo 10 s il conto del nemico e' sceso di 10 s
//   valico     abbattuta la torre nemica del valico di sinistra: il valico non
//              e' piu' del nemico, il suo conto torna a 15:00 e si ferma; il
//              dialogo; senza soldati del giocatore li' il nemico la ricostruisce
//              (il cantiere, o in coda)
//   tenere     torri del giocatore su tutti e due i valichi (abbattuta anche
//              quella nemica di destra): il conto del giocatore scorre, il
//              dialogo; persa una torre torna a 15:00 (il dialogo); rifatta,
//              riparte
//   ondata     soldati dell'economia nemica in attesa: partono contro la torre
//              del giocatore sul valico
//   vittoria   il conto del giocatore a zero
//   sconfitta  (pagina nuova) il conto del nemico a zero: la sconfitta, col
//              suo testo
// Esce con 1 se qualcosa non torna.
//
//   python3 -m http.server 8123 --directory game     (in un altro terminale)
//   node game/test/browser/lvl09.mjs
const mod = process.env.PLAYWRIGHT_MODULE || "playwright";
const { chromium } = await import(mod);
const base = process.env.BASE || "http://localhost:8123";
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; page.on("pageerror", (e) => errs.push(e.message));
const open = async () => {
  await page.goto(`${base}/index.html?room=lvl09&nostart=1&seed=1`);
  await page.waitForFunction(() => window.__game && window.__game.ready, null, { timeout: 180000 });
  await page.evaluate(async () => {
    const G = window.__game, w = G.world, { LV9 } = await import("/src/lvl09.js"), { objectiveMarks } = await import("/src/levels.js");
    const said = new Set();
    window.__t = {
      LV9, objectiveMarks, said,
      close() { for (const i of [...w.instances]) if (i.alive && /^dialogo_/.test(i.object)) { said.add(i.object); w.destroy(i); } },
      run(n) { for (let k = 0; k < n; k++) { G.advance(1); if (k % 30 === 0) this.close(); } this.close(); },
      near: (name, [x, y], r = LV9.hillR) => [...w.all(name)].filter((t) => Math.hypot(t.x - x, t.y - y) < r),
    };
  });
};
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "ok   " : "FAIL ") + name + (extra && !ok ? "  " + extra : "")); if (!ok) fails++; };
await open();
const r = await page.evaluate(() => {
  const G = window.__game, w = G.world, g = G.g, T = window.__t, n = (o) => w.number(o), out = {}, H = T.LV9.hills, MIN = 3600;
  T.run(70);
  const L = g.l9;
  out.partenza = { room: [w.roomW, w.roomH], hillTowers: H.map((h) => T.near("enemy_torre", h).map((t) => t.npresidio)),
                   siege: [n("ally_ariete"), n("ally_catapulta")], stone: g.stone, owners: L.owners.join(), eLeft: L.eLeft, pLeft: L.pLeft,
                   eRun: L.eRun, pRun: L.pRun, eco: w.exists("enemy_eco"), dialog: T.said.has("dialogo_9_0"), marks: T.objectiveMarks(w).length };
  const e0 = L.eLeft;
  T.run(600);
  out.conto = { down: e0 - L.eLeft };
  // il valico di sinistra: giu' la torre nemica
  for (const t of T.near("enemy_torre", H[0])) t.life = 0;
  T.run(30);
  out.valico = { owners: L.owners.join(), eLeft: L.eLeft, eRun: L.eRun, dialog: T.said.has("dialogo_9_2") };
  T.run(1800);
  out.valico.rebuild = [...w.all("enemy_cantiere")].some((f) => f.target === "enemy_torre" && Math.hypot(f.x - H[0][0], f.y - H[0][1]) < 300)
    || (g.en.lost || []).some((l) => l.o === "enemy_torre") || T.near("enemy_torre", H[0]).length > 0;
  // tutti e due i valichi al giocatore: via ogni torre e cantiere nemici, le torri del giocatore
  const clear = (h) => { for (const t of [...T.near("enemy_torre", h), ...T.near("enemy_cantiere", h)]) w.destroy(t); };
  H.forEach(clear);
  g.en.lost = (g.en.lost || []).filter((l) => l.o !== "enemy_torre"); // (che non le rifaccia durante la prova)
  const mine = H.map(([x, y]) => w.create("torre", x + 260, y + 200));
  T.run(60);
  out.tenere = { owners: L.owners.join(), pRun: L.pRun, eRun: L.eRun, dialog: T.said.has("dialogo_9_3") };
  const p0 = L.pLeft; T.run(600); out.tenere.down = p0 - L.pLeft;
  w.destroy(mine[1]); T.run(30);
  out.tenere.lost = { pRun: L.pRun, pLeft: L.pLeft, dialog: T.said.has("dialogo_9_4") };
  mine[1] = w.create("torre", H[1][0] + 260, H[1][1] + 200); T.run(30);
  out.tenere.again = L.pRun;
  // l'ondata: soldati dell'economia nemica in attesa vicino alla base
  const c = w.all("enemy_centro").next().value, army = [];
  for (let k = 0; k < 5; k++) { const e = w.create("enemy_warrior", c.x + 200 + k * 50, c.y + 300); Object.assign(e, { eco: 1, role: 30, action: 0 }); army.push(e); }
  L.nextWave = L.t; T.run(30);
  out.ondata = { sent: army.filter((e) => e.role === 31 || e.role === 32).length, toTower: army.filter((e) => Math.hypot(e.dirox - mine[0].x, e.diroy - mine[0].y) < 300).length,
                 wave: L.wave };
  for (const e of army) w.destroy(e);
  // la vittoria
  L.pLeft = 120; T.run(200);
  out.vittoria = { victory: g.victory === 1, manager: n("victory_manager") };
  return out;
});
console.log(JSON.stringify(r));
const P = r.partenza;
check("la mappa: 9500 x 5000", P.room.join() === "9500,5000");
check("sui valichi le torri nemiche con due arcieri", P.hillTowers.map((l) => l.join()).join("|") === "2|2", JSON.stringify(P.hillTowers));
check("due arieti e due catapulte; la pietra per due torri", P.siege.join() === "2,2" && P.stone === 400);
check("i valichi al nemico, il suo conto gia' avviato, quello del giocatore fermo", P.owners === "e,e" && P.eRun === 1 && P.pRun === 0
  && P.eLeft <= 10 * 3600 && P.eLeft > 10 * 3600 - 120 && P.pLeft === 15 * 3600, JSON.stringify(P));
check("l'economia nemica, il dialogo, i due valichi sulla minimappa", P.eco && P.dialog && P.marks === 2);
check("il conto del nemico scorre", r.conto.down === 600, JSON.stringify(r.conto));
check("abbattuta una torre: il valico non e' piu' del nemico, il suo conto torna a 15:00", r.valico.owners.startsWith(",") && r.valico.eRun === 0
  && r.valico.eLeft === 15 * 3600 && r.valico.dialog, JSON.stringify(r.valico));
check("il nemico ricostruisce la torre del valico", r.valico.rebuild);
check("i due valichi al giocatore: il suo conto scorre", r.tenere.owners === "p,p" && r.tenere.pRun === 1 && r.tenere.dialog && r.tenere.down === 600, JSON.stringify(r.tenere));
check("persa una torre: il conto torna a 15:00; rifatta, riparte", r.tenere.lost.pRun === 0 && r.tenere.lost.pLeft === 15 * 3600 && r.tenere.lost.dialog && r.tenere.again === 1,
  JSON.stringify(r.tenere.lost));
check("l'ondata contro la torre del giocatore sul valico", r.ondata.sent === 5 && r.ondata.toTower === 5 && r.ondata.wave === 1, JSON.stringify(r.ondata));
check("il conto del giocatore a zero: la vittoria", r.vittoria.victory && r.vittoria.manager === 1);
// la sconfitta, in una pagina nuova
await open();
const lose = await page.evaluate(async () => {
  const G = window.__game, w = G.world, g = G.g, T = window.__t, { tr } = await import("/src/i18n.js");
  T.run(70);
  g.l9.eLeft = 100; T.run(150);
  return { gameover: g.gameover === 1, lost: g.l9.lost, manager: w.number("gameover_manager"), text: tr("The invaders held both passes: the region is lost.") };
});
console.log(JSON.stringify(lose));
check("il conto del nemico a zero: la sconfitta", lose.gameover && lose.lost === "hills" && lose.manager === 1);
check("nessun errore nella pagina", !errs.length, errs.slice(0, 3).join(" | "));
await browser.close();
console.log(fails ? `${fails} prove fallite` : "tutto bene");
process.exit(fails ? 1 : 0);
