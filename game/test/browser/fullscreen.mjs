// [§9.307] Prova nel browser della cornice (index.html, window.dvShell): lo
// schermo intero chiesto dal menu resta passando a un livello e tornando al
// menu, perche' le room cambiano dentro l'iframe e la cornice no.
//   cornice   = con ?shell=1 la pagina in cima e' solo la cornice (niente
//               gioco), il gioco nell'iframe con lo stesso indirizzo
//   schermo   = il pulsante del menu (in basso a destra) mette la cornice a
//               schermo intero
//   livello   = un livello aperto dal menu (come i pulsanti: location.search
//               nell'iframe): schermo intero ancora acceso, l'indirizzo e
//               la room della cornice seguono il gioco, la tastiera va al
//               gioco
//   uscita    = l'uscita dallo schermo intero (Esc) arriva al gioco
//               (dvfullscreenchange, per la voce della pausa)
//   senza     = senza ?shell=1 le prove automatiche non hanno cornice
// Esce con codice 1 se qualcosa non torna.
//
//   python3 -m http.server 8123 --directory game     (in un altro terminale)
//   node game/test/browser/fullscreen.mjs
const mod = process.env.PLAYWRIGHT_MODULE || "playwright";
const { chromium } = await import(mod);
const base = process.env.BASE || "http://localhost:8123";
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "en-US" });
await ctx.addInitScript(() => localStorage.setItem("535.progress", JSON.stringify({ v: 1, unlock: 9 })));
const page = await ctx.newPage();
const errs = []; page.on("pageerror", (e) => errs.push(e.message));
const res = {};
let ok = true;
const check = (name, v) => { res[name] = v; if (!v) ok = false; };
const game = () => page.frames().find((f) => f !== page.mainFrame());
// [§9.322] il gioco pronto nella room giusta: dopo location.search
// nell'iframe, il gioco di prima resta "ready" finche' la navigazione non
// parte (nella CI, piu' lenta, la prova leggeva l'indirizzo del menu)
const ready = async (search) => {
  await page.waitForFunction((search) => { const f = document.querySelector("iframe"); const g = f && f.contentWindow.__game;
    return g && g.ready && (!search || f.contentWindow.location.search === search); }, search, { timeout: 180000 });
  await page.waitForTimeout(500);
};
const full = () => page.evaluate(() => !!document.fullscreenElement);

await page.goto(`${base}/index.html?room=menu&shell=1`);
await ready("?room=menu&shell=1");
const sh = await page.evaluate(() => ({ shell: !!window.dvShell, game: !!window.__game, frames: document.querySelectorAll("iframe").length,
                                        canvas: !!document.getElementById("game") }));
check("cornice: solo l'iframe, il gioco dentro", sh.shell && !sh.game && sh.frames === 1 && !sh.canvas && await game().evaluate(() => !!document.getElementById("game")));

// il pulsante dello schermo intero del menu: nell'angolo in basso a destra,
// 50 px dai bordi (menu.js FULL_BTN)
await page.mouse.move(1230, 670);
await page.waitForTimeout(300);
await page.mouse.click(1230, 670);
await page.waitForTimeout(800);
check("schermo: il pulsante del menu accende lo schermo intero", await full());

// un livello dal menu, come fanno i pulsanti (location.search nell'iframe)
await game().evaluate(() => { location.search = "?room=lvl02"; });
await ready("?room=lvl02");
const lv = await page.evaluate(() => ({ url: location.search, room: document.querySelector("iframe").contentWindow.location.search,
                                        focus: document.activeElement === document.querySelector("iframe") }));
check("livello: schermo intero ancora acceso", await full());
check("livello: l'indirizzo della cornice segue il gioco", lv.url === "?room=lvl02" && lv.room === "?room=lvl02");
res["livello: indirizzi (cornice, gioco)"] = [lv.url, lv.room];
check("livello: la tastiera al gioco", lv.focus);

// e di nuovo il menu
await game().evaluate(() => { location.search = "?room=menu"; });
await ready("?room=menu");
check("menu: schermo intero ancora acceso", await full() && (await page.evaluate(() => location.search)) === "?room=menu");

// l'uscita dallo schermo intero (come Esc) arriva al gioco nell'iframe
await game().evaluate(() => { location.search = "?room=lvl02"; });
await ready("?room=lvl02");
const before = await game().evaluate(() => { window.__fsEv = 0; addEventListener("dvfullscreenchange", () => window.__fsEv++); return true; });
await page.evaluate(() => document.exitFullscreen());
await page.waitForTimeout(500);
check("uscita: arriva al gioco", before && !(await full()) && await game().evaluate(() => window.__fsEv === 1));

// senza ?shell=1 le prove automatiche non hanno la cornice
await page.goto(`${base}/index.html?room=menu`);
await page.waitForFunction(() => window.__game && window.__game.ready, null, { timeout: 180000 });
check("senza: niente cornice per le prove", await page.evaluate(() => !window.dvShell && document.querySelectorAll("iframe").length === 0));

check("nessun errore", errs.length === 0);
console.log(JSON.stringify(res, null, 1));
if (errs.length) console.log(errs.slice(0, 5).join("\n"));
console.log(ok ? "ok" : "FALLITA");
await browser.close();
process.exit(ok ? 0 : 1);
