// [§9.245] Prova nel browser del ponte modulare: nell'editor la casella
// "ponte modulare" (Ponti); un clic su un fiume largo 300 mette rampa, un
// modulo e rampa, su uno largo 650 tre moduli; nella partita di prova
// quattro soldati da una riva all'altra del fiume largo ci passano sopra
// (dentro la parte percorribile dei moduli) e arrivano; le ringhiere di
// destra sono a fette.
// I file del gioco li serve Playwright dal disco (niente server).
//
//   node game/test/browser/modbridge.mjs [cartella delle foto]
import { readFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const GAME = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SHOTS = resolve(process.argv[2] || join(GAME, "..", "build", "prova_montagne"));
mkdirSync(SHOTS, { recursive: true });
const mod = process.env.PLAYWRIGHT_MODULE || "playwright";
const { chromium } = await import(mod);
const TYPES = { ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".html": "text/html",
                ".css": "text/css", ".mp3": "audio/mpeg", ".woff2": "font/woff2", ".ttf": "font/ttf", ".svg": "image/svg+xml", ".map": "application/json" };
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
await ctx.route("http://prova.local/**", (route) => {
  const p = decodeURIComponent(new URL(route.request().url()).pathname);
  try { route.fulfill({ body: readFileSync(join(GAME, p === "/" ? "index.html" : p)), contentType: TYPES[p.slice(p.lastIndexOf("."))] || "application/octet-stream" }); }
  catch { route.fulfill({ status: 404, body: "" }); }
});
const page = await ctx.newPage();
// [§9.199] In CI (grafica emulata) un fotogramma puo' durare centinaia di
// ms: due clic, o un clic e un tasto, potevano finire nello stesso passo e
// contare come uno. Dopo ogni azione del mouse e della tastiera si aspetta
// che l'editor abbia letto l'input (window.__editor.reads) almeno una volta
// in piu' (come editor.mjs e skcustom.mjs).
const syncInput = (page) => {
  const reads = () => page.evaluate(() => { const o = window.__editor || window.__game; return o && o.ready && typeof o.reads === "number" ? o.reads : null; }).catch(() => null);
  const after = async (n0) => {
    if (n0 === null) return;
    await page.waitForFunction((n) => { const o = window.__editor || window.__game; return !o || typeof o.reads !== "number" || o.reads > n; }, n0, { timeout: 15000, polling: 10 }).catch(() => {});
  };
  for (const [obj, names] of [[page.mouse, ["move", "down", "up", "wheel", "click", "dblclick"]], [page.keyboard, ["down", "up", "press"]]]) {
    for (const m of names) {
      const orig = obj[m].bind(obj);
      obj[m] = async (...a) => { const n0 = await reads(); const r = await orig(...a); await after(n0); return r; };
    }
  }
  // il clic: il puntatore sopra, poi giu' e su, ognuno letto in un passo
  // suo (click di Playwright li manda insieme: un pulsante non vedeva il
  // puntatore arrivare)
  page.mouse.click = async (x, y, { button = "left" } = {}) => { await page.mouse.move(x, y); await page.mouse.down({ button }); await page.mouse.up({ button }); };
};
syncInput(page);
const errs = [];
page.on("pageerror", (e) => errs.push(e.message));
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "ok   " : "FAIL ") + name + (extra ? "  " + extra : "")); if (!ok) fails++; };
const E = (fn, arg) => page.evaluate(fn, arg);
const settle = (ms = 150) => page.waitForTimeout(ms);
await page.goto("http://prova.local/index.html?room=editor");
await page.waitForFunction(() => window.__editor && window.__editor.ready, null, { timeout: 120000 });
await E(() => { const v = window.__editor.view; v.zoomAt(1, 0, 0); v.centre(1500, 1200); });
const toScreen = ([x, y]) => E(([x, y]) => { const v = window.__editor.view; return [(x - v.x) / v.scale, (y - v.y) / v.scale]; }, [x, y]);
const btn = await E(() => window.__editor.layout().buttons.find((b) => b.key === "insert"));
await page.mouse.click(btn.x, btn.y); await settle();
await page.waitForFunction(() => window.__editor.catalog() === "ready", null, { timeout: 120000 });
// il ponte modulare nella scheda Ponti
const b = await E(() => window.__editor.catalogKeys().indexOf("bridges"));
let P = await E(() => window.__editor.palette());
await page.mouse.click((P.tabs[b].x1 + P.tabs[b].x2) / 2, (P.tabs[b].y1 + P.tabs[b].y2) / 2); await settle();
const cell = await E(() => { const P = window.__editor.palette(), ed = window.__editor.ed; return P.cells.find((q) => window.__editor.itemKey(ed.cat, q.i) === "ponte_m1") || null; });
check("la casella del ponte modulare", !!cell);
await page.mouse.click((cell.x1 + cell.x2) / 2, (cell.y1 + cell.y2) / 2); await settle();
// due fiumi, stretto e largo: un clic su ognuno
await E(() => {
  const s = window.__editor.scene;
  s.addFeatures("rivers", [{ pts: [[1500, 300], [1900, 1300], [2300, 2300], [2600, 3400]], width: 300 },
                           { pts: [[3700, 1800], [4100, 2800], [4500, 3800], [4800, 5000]], width: 650 }]);
  window.__editor.view.zoomAt(1, 0, 0);
});
const pieces = () => E(() => window.__editor.scene.map.instances.filter((e) => e.object.startsWith("ponte_m1")).map((e) => [e.object, e.x, e.y]));
for (const [cx, cy] of [[1900, 1300], [4100, 2800]]) {
  await E(([x, y]) => window.__editor.view.centre(x, y), [cx, cy]); await settle(200);
  await page.mouse.click(...(await toScreen([cx, cy]))); await settle(300);
}
const pcs = await pieces();
const kinds = pcs.map((p) => p[0].slice(-1)).join("");
check("fiume stretto: rampa, un modulo, rampa; largo: tre moduli", kinds === "ecs" + "ecccs", kinds);
await E(() => { window.__editor.ed.pick = null; window.__editor.view.centre(4100, 2800); }); await page.mouse.move(10, 450); await settle(400);
await page.screenshot({ path: join(SHOTS, "ponte_editor.png") });
// la partita: soldati da una riva all'altra del fiume largo, passando dal ponte
await E(() => {
  const s = window.__editor.scene;
  s.add([{ object: "centro", x: 600, y: 5200, side: "red", scale_x: 1, scale_y: 1, rotation: 0 },
         { object: "centro", x: 5400, y: 600, side: "blue", scale_x: 1, scale_y: 1, rotation: 0 }]);
  localStorage.setItem("535.skirmish", JSON.stringify({ fog: "none", daynight: "day", rain: "off", start: "A" }));
});
await E(() => { window.__editor.testMap(); }).catch(() => {});
await page.waitForFunction(() => window.__game && window.__game.ready, null, { timeout: 120000 }).catch(() => {});
const game = await E((pcs) => {
  const G = window.__game;
  if (!G) return null;
  const w = G.world;
  for (const m of [...w.all("sk_manager")]) w.destroy(m);
  const big = pcs.slice(3), S = big.find((p) => p[0] === "ponte_m1_s"), Ee = big.find((p) => p[0] === "ponte_m1_e");
  const a = [S[1] - 81 - 60, S[2] - 48 + 40], z = [Ee[1] + 52 + 70, Ee[2] - 63 - 40];
  const us = [];
  for (let k = 0; k < 4; k++) us.push(w.create("ally_warrior", a[0] - k * 30, a[1] + k * 20).id);
  G.advance(2);
  G.commands.issue("ordine", { ids: us, x: Math.round(z[0]), y: Math.round(z[1]), over: false }, w._stepNo + 1, 0);
  // sul ponte: dentro la parte percorribile di un modulo, una volta o l'altra
  const mods = [...w.all("ponte_m1_c")].map((i) => G.mod.modWalk(i));
  const inside = (x, y, q) => { let ins = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const [xa, ya] = q[i], [xb, yb] = q[j]; if ((ya > y) !== (yb > y) && x < ((xb - xa) * (y - ya)) / (yb - ya) + xa) ins = !ins; } return ins; };
  let onBridge = 0, steps = 0;
  for (; steps < 1500; steps++) {
    G.advance(1);
    const units = w.byIds(us);
    if (units.some((u) => mods.some((q) => inside(u.x, u.y, q)))) onBridge++;
    if (units.every((u) => Math.hypot(u.x - z[0], u.y - z[1]) < 130)) break;
  }
  const rails = w.number("__fetta");
  return { steps, onBridge, rails, water: !!w._riverCells, blocks: !!w._modCells };
}, pcs);
check("nel gioco: i soldati passano il fiume largo sul ponte", game && game.onBridge > 20 && game.steps < 1000, JSON.stringify(game));
check("le ringhiere a fette", game && game.rails > 30);
await page.screenshot({ path: join(SHOTS, "ponte_gioco.png") });
check("nessun errore nella pagina", !errs.length, errs.join(" | "));
await browser.close();
console.log(fails ? `${fails} prove fallite` : "tutto bene");
process.exit(fails ? 1 : 0);
