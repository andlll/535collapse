// [§9.320] L'avviso sui telefoni (index.html): su iPhone e Android "Mobile"
// il riquadro al posto del gioco (niente app.js scaricato), nella lingua
// del gioco o del browser; "Prova comunque" carica il gioco e se lo
// ricorda; tablet (iPad, Galaxy Tab) e computer: il gioco come sempre;
// ?phone=1 lo mostra anche sul computer, ?phone=0 mai.
//
//   python3 -m http.server 8123 --directory game     (in un altro terminale)
//   node game/test/browser/phone.mjs [cartella delle foto]
const mod = process.env.PLAYWRIGHT_MODULE || "playwright";
const { chromium, devices } = await import(mod);
const base = process.env.BASE || "http://localhost:8123";
const shots = process.argv[2] || "";
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
let fails = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "ok   " : "FAIL ") + name + (extra ? "  " + extra : "")); if (!ok) fails++; };

const open = async (device, { locale = "en-US", query = "room=menu", storage = null } = {}) => {
  const ctx = await browser.newContext({ ...(device ? devices[device] : { viewport: { width: 1280, height: 720 } }), locale });
  if (storage) await ctx.addInitScript((s) => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, storage);
  const page = await ctx.newPage();
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  const app = { n: 0 }; page.on("request", (r) => { if (r.url().includes("/dist/app.js")) app.n++; });
  await page.goto(`${base}/index.html?${query}`);
  await page.waitForTimeout(1200);
  const st = await page.evaluate(() => { const b = document.getElementById("phone"); return b ? { text: b.querySelector("p").textContent, btn: b.querySelector("button").textContent, lang: document.documentElement.lang, mobile: navigator.userAgentData ? navigator.userAgentData.mobile : null } : null; });
  return { ctx, page, st, app, errs };
};

// telefoni: l'avviso, niente gioco
for (const dev of ["iPhone 13", "Pixel 7", "Galaxy S9+"]) {
  const { ctx, page, st, app } = await open(dev);
  check(`${dev}: l'avviso`, !!st && st.btn === "Try anyway" && st.text.includes("computers"), JSON.stringify(st));
  check(`${dev}: niente gioco scaricato`, app.n === 0);
  if (shots) await page.screenshot({ path: `${shots}/telefono_${dev.replace(/\W+/g, "_")}.png` });
  await ctx.close();
}
// tablet e computer: il gioco
for (const dev of ["iPad (gen 7)", "Galaxy Tab S4", null]) {
  const { ctx, st, app, page } = await open(dev);
  await page.waitForFunction(() => window.__game && window.__game.ready, null, { timeout: 120000 }).catch(() => {});
  const ready = await page.evaluate(() => !!(window.__game && window.__game.ready));
  check(`${dev || "computer"}: niente avviso, il gioco`, !st && app.n > 0 && ready, JSON.stringify({ st, app: app.n, ready }));
  await ctx.close();
}
// la lingua: del browser, poi quella scelta nel gioco
{
  const { ctx, st, page } = await open("iPhone 13", { locale: "it-IT" });
  check("italiano dal browser", st && st.btn === "Prova comunque" && st.lang === "it", JSON.stringify(st));
  if (shots) await page.screenshot({ path: `${shots}/telefono_it.png` });
  await ctx.close();
  const o2 = await open("Pixel 7", { locale: "it-IT", storage: { "535.settings": JSON.stringify({ v: 1, settings: { language: "de" } }) } });
  check("tedesco dalle impostazioni del gioco", o2.st && o2.st.btn === "Trotzdem versuchen", JSON.stringify(o2.st));
  await o2.ctx.close();
}
// "Prova comunque": il gioco, e la volta dopo niente avviso
{
  const { ctx, page, app, errs } = await open("iPhone 13");
  await page.click("#phone button");
  await page.waitForFunction(() => window.__game && window.__game.ready, null, { timeout: 120000 }).catch(() => {});
  const ready = await page.evaluate(() => !!(window.__game && window.__game.ready));
  check("Prova comunque: il gioco parte", ready && app.n > 0 && !(await page.$("#phone")));
  check("Prova comunque: ricordato", (await page.evaluate(() => localStorage.getItem("535.phone"))) === "1");
  await page.goto(`${base}/index.html?room=menu`); await page.waitForTimeout(1200);
  check("la volta dopo: niente avviso", !(await page.$("#phone")));
  check("nessun errore", !errs.length, errs.join(" | "));
  await ctx.close();
}
// ?phone=1 sul computer, ?phone=0 sul telefono
{
  const a = await open(null, { query: "room=menu&phone=1" });
  check("?phone=1: l'avviso anche sul computer", !!a.st && a.app.n === 0);
  await a.ctx.close();
  const b = await open("Pixel 7", { query: "room=menu&phone=0" });
  check("?phone=0: mai", !b.st && b.app.n > 0);
  await b.ctx.close();
}
await browser.close();
console.log(fails ? `${fails} prove fallite` : "tutto bene");
process.exit(fails ? 1 : 0);
