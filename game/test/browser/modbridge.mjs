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
                           { pts: [[3700, 1800], [4100, 2800], [4500, 3800], [4800, 5000]], width: 650 },
                           // [§9.247] quasi in orizzontale: il secondo angolo, piu' ripido
                           { pts: [[600, 4300], [1600, 4420], [2800, 4350]], width: 420 }]);
  window.__editor.view.zoomAt(1, 0, 0);
});
const pieces = () => E(() => window.__editor.scene.map.instances.filter((e) => e.object.startsWith("ponte_m1")).map((e) => [e.object, e.x, e.y]));
for (const [cx, cy] of [[1900, 1300], [4100, 2800], [1600, 4420]]) {
  await E(([x, y]) => window.__editor.view.centre(x, y), [cx, cy]); await settle(200);
  await page.mouse.click(...(await toScreen([cx, cy]))); await settle(300);
}
const pcs = await pieces();
const kinds = pcs.map((p) => p[0].slice(-1)).join("");
check("fiume stretto: rampa, un modulo, rampa; largo: tre moduli", kinds.slice(0, 8) === "ecs" + "ecccs", kinds);
// [§9.247] sul fiume quasi orizzontale l'angolo piu' ripido (ponte_m1b), e
// sugli altri due quello di prima
const styles = pcs.map((p) => p[0].replace(/_[sce]$/, ""));
check("l'angolo piu' di traverso al fiume", styles.slice(0, 8).every((x) => x === "ponte_m1") && styles.slice(8).length >= 3 && styles.slice(8).every((x) => x === "ponte_m1b"),
      JSON.stringify(pcs.slice(8)));
await E(() => { window.__editor.ed.pick = null; window.__editor.view.centre(4100, 2800); }); await page.mouse.move(10, 450); await settle(400);
await page.screenshot({ path: join(SHOTS, "ponte_editor.png") });
await E(() => { window.__editor.view.centre(1600, 4380); }); await settle(400);
await page.screenshot({ path: join(SHOTS, "ponte_editor_2.png") });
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
  const inside = (x, y, q) => { let ins = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const [xa, ya] = q[i], [xb, yb] = q[j]; if ((ya > y) !== (yb > y) && x < ((xb - xa) * (y - ya)) / (yb - ya) + xa) ins = !ins; } return ins; };
  // da poco prima del piede della rampa d'ingresso a poco dopo quello d'uscita
  const cross = (st) => {
    const P = pcs.filter((p) => p[0].replace(/_[sce]$/, "") === st), S = P.find((p) => p[0].endsWith("_s")), Ee = P.find((p) => p[0].endsWith("_e"));
    const sp = G.mod.modWalk([...w.all(st + "_s")].pop()), ep = G.mod.modWalk([...w.all(st + "_e")].pop()); // (l'ultimo messo: del primo angolo, il ponte largo)
    const a0 = [(sp[0][0] + sp[3][0]) / 2, (sp[0][1] + sp[3][1]) / 2], z0 = [(ep[1][0] + ep[2][0]) / 2, (ep[1][1] + ep[2][1]) / 2];
    const go = [z0[0] - a0[0], z0[1] - a0[1]], l = Math.hypot(...go), u0 = [go[0] / l, go[1] / l];
    const a = [a0[0] - u0[0] * 90, a0[1] - u0[1] * 90], z = [z0[0] + u0[0] * 90, z0[1] + u0[1] * 90];
    const us = [];
    for (let k = 0; k < 4; k++) us.push(w.create("ally_warrior", Math.round(a[0] - u0[1] * (k - 1.5) * 30), Math.round(a[1] + u0[0] * (k - 1.5) * 30)).id);
    return { st, a, z, us, mods: [...w.all(st + "_c")].map((i) => G.mod.modWalk(i)), onBridge: 0, steps: 0, done: false };
  };
  // (il ponte largo del primo angolo, e quello del secondo: l'ultimo messo)
  const runs = [cross("ponte_m1"), cross("ponte_m1b")];
  G.advance(2);
  for (const R of runs) G.commands.issue("ordine", { ids: R.us, x: Math.round(R.z[0]), y: Math.round(R.z[1]), over: false }, w._stepNo + 1, 0);
  for (let s = 0; s < 1500 && runs.some((R) => !R.done); s++) {
    G.advance(1);
    for (const R of runs) {
      if (R.done) continue;
      const units = w.byIds(R.us);
      if (units.some((u) => R.mods.some((q) => inside(u.x, u.y, q)))) R.onBridge++;
      R.steps = s;
      if (units.every((u) => Math.hypot(u.x - R.z[0], u.y - R.z[1]) < 130)) R.done = true;
    }
  }
  const rails = w.number("__fetta");
  return { runs: runs.map((R) => ({ st: R.st, steps: R.steps, onBridge: R.onBridge, done: R.done })), rails };
}, pcs);
check("nel gioco: i soldati passano i fiumi sui due ponti", game && game.runs.every((R) => R.done && R.onBridge > 20 && R.steps < 1000), JSON.stringify(game));
check("le ringhiere a fette", game && game.rails > 30);
await page.screenshot({ path: join(SHOTS, "ponte_gioco.png") });
check("nessun errore nella pagina", !errs.length, errs.join(" | "));
await browser.close();
console.log(fails ? `${fails} prove fallite` : "tutto bene");
process.exit(fails ? 1 : 0);
