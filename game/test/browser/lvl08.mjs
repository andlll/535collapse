// [§9.259] Prova nel browser del livello 8, per ora solo la mappa (fatta
// dall'autore con l'editor: mappe/lvl08.dvmap -> scenari/lvl08.json,
// tools/24_dvmap.mjs). Si apre come gli altri livelli e ha quello che c'e'
// nella mappa: 3000 x 10000, la vista in cima (la bandierina rossa), le
// unita' e gli edifici blu del nemico (106 unita', le case blu col loro
// stile), gli arcieri dentro alle torri e al castello rossi (1, 1, 2), i
// ponti modulari, fiumi, strade, montagne e chiazze d'erba; nessuna unita'
// del giocatore, niente economia nemica, e la partita non finisce da sola
// (in attesa della regia). Esce con 1 se qualcosa non torna.
//
//   python3 -m http.server 8123 --directory game     (in un altro terminale)
//   node game/test/browser/lvl08.mjs
const mod = process.env.PLAYWRIGHT_MODULE || "playwright";
const { chromium } = await import(mod);
const base = process.env.BASE || "http://localhost:8123";
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; page.on("pageerror", (e) => errs.push(e.message));
await page.goto(`${base}/index.html?room=lvl08&nostart=1&seed=1`);
await page.waitForFunction(() => window.__game && window.__game.ready, null, { timeout: 180000 });
const r = await page.evaluate(() => {
  const G = window.__game, w = G.world, g = G.g;
  G.advance(600);
  const n = (o) => w.number(o);
  return {
    room: [w.roomW, w.roomH], cam: [Math.round(G.cam.x), Math.round(G.cam.y)], over: !!(g.gameover || g.victory),
    ally: n("ally_unit"), enemy: n("enemy_unit"), eco: w.exists("enemy_eco"),
    red: ["castello", "caserma", "stalla", "torre", "mura_ori", "mura_vert", "porta_ori"].map(n),
    blue: ["enemy_castello", "enemy_caserma", "enemy_torre", "enemy_house", "enemy_campo", "enemy_mulino", "enemy_magazzino"].map(n),
    garrison: [...w.all("torre"), ...w.all("castello")].map((t) => t.npresidio).sort(),
    houses: [...new Set([...w.all("enemy_house")].map((h) => h.sprite_index))].sort(),
    bridges: [...w.instances].filter((i) => i.alive && /^ponte_m\d[a-z]?_[sce]$/.test(i.object)).length,
  };
});
console.log(JSON.stringify(r));
let fails = 0;
const check = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fails++; };
check("3000 x 10000, la vista in cima", r.room[0] === 3000 && r.room[1] === 10000 && r.cam[1] === 0);
check("106 unita' nemiche, nessuna del giocatore", r.enemy === 106 && r.ally === 0);
check("gli edifici rossi della mappa", JSON.stringify(r.red) === JSON.stringify([1, 2, 1, 2, 6, 4, 1]));
check("gli edifici blu della mappa", JSON.stringify(r.blue) === JSON.stringify([3, 4, 12, 19, 14, 3, 9]));
check("gli arcieri dentro torri e castello rossi", JSON.stringify(r.garrison) === JSON.stringify([1, 1, 2]));
check("le case blu col loro stile", r.houses.length >= 5 && r.houses.every((s) => /^c[1-6]b$/.test(s)));
check("i tre ponti modulari (24 pezzi)", r.bridges === 24);
check("niente economia nemica, la partita non finisce da sola", !r.eco && !r.over);
check("nessun errore nella pagina", !errs.length);
if (errs.length) console.log(errs.join(" | "));
await browser.close();
console.log(fails ? `${fails} prove fallite` : "tutto bene");
process.exit(fails ? 1 : 0);
