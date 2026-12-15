// [§9.323] La vista del menu principale resta ferma: un clic in basso a
// sinistra (dove nelle partite c'e' la minimappa, che nel menu non si
// disegna) non la sposta, il puntatore sui bordi non la fa scorrere, e dopo
// una perdita del contesto WebGL (ripristinato) la scena e' la stessa,
// senza errori di WebGL. Prima il clic portava la vista in un angolo vuoto
// della mappa: restava solo l'erba ("sparisce tutto tranne lo sfondo verde").
//
//   python3 -m http.server 8123 --directory game     (in un altro terminale)
//   node game/test/browser/menuview.mjs
const mod = process.env.PLAYWRIGHT_MODULE || "playwright";
const { chromium } = await import(mod);
const base = process.env.BASE || "http://localhost:8123";
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "ok   " : "FAIL ") + name + (extra ? "  " + extra : "")); if (!ok) fails++; };

const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on("pageerror", (e) => errs.push(e.message));
page.on("console", (m) => { if (m.type() === "error" || (m.type() === "warning" && /WebGL: INVALID/.test(m.text()))) errs.push(m.text().slice(0, 200)); });
await page.goto(`${base}/index.html?room=menu`);
await page.waitForFunction(() => window.__game && window.__game.ready, null, { timeout: 120000 });
await page.waitForTimeout(1000);
const cam = () => page.evaluate(() => { const c = window.__game.cam; return [Math.round(c.x), Math.round(c.y)]; });
const start = await cam();

for (const [x, y] of [[60, 690], [150, 650], [240, 700]]) {
  await page.mouse.click(x, y);
  await page.waitForTimeout(400);
  const now = await cam();
  check(`clic in (${x}, ${y}): la vista resta`, now[0] === start[0] && now[1] === start[1], JSON.stringify({ start, now }));
}
for (const [x, y] of [[2, 360], [1278, 360], [640, 2], [640, 718]]) {
  await page.mouse.move(x, y);
  await page.waitForTimeout(1500);
  const now = await cam();
  check(`puntatore sul bordo (${x}, ${y}): la vista non scorre`, now[0] === start[0] && now[1] === start[1], JSON.stringify({ start, now }));
}
await page.mouse.move(640, 360);

// contesto perso e ripristinato
const before = errs.length;
await page.evaluate(() => { window.__lc = document.getElementById("game").getContext("webgl2").getExtension("WEBGL_lose_context"); window.__lc.loseContext(); });
await page.waitForTimeout(1000);
await page.evaluate(() => window.__lc.restoreContext());
await page.waitForFunction(() => !window.__game.r.gl.isContextLost() && window.__game.r.generation > 1, null, { timeout: 30000 });
await page.waitForTimeout(4000);
const after = await cam();
check("contesto ripristinato: la vista resta", after[0] === start[0] && after[1] === start[1], JSON.stringify({ start, after }));
const glErrs = errs.slice(before).filter((e) => /WebGL|bindVertexArray/.test(e));
check("contesto ripristinato: niente errori di WebGL", glErrs.length === 0, glErrs.slice(0, 3).join(" | "));
check("niente errori nella pagina", errs.filter((e) => !/WebGL|bindVertexArray|GPU stall/.test(e)).length === 0, errs.slice(0, 3).join(" | "));

await browser.close();
console.log(fails ? `${fails} prove fallite` : "tutto ok");
process.exit(fails ? 1 : 0);
