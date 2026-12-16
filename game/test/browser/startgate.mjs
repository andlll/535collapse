// [§9.291] Prova nel browser dell'attesa a fine caricamento: un livello non
// parte da solo, "Clicca o premi un tasto per iniziare" al posto della barra.
//   fermo     = col cartello il mondo non avanza (passo 0)
//   tasto     = Esc avvia il livello e non apre la pausa (il gesto non
//               arriva al gioco)
//   clic      = un riquadro attorno a un'unita' avvia il livello, non la
//               sceglie e non manda avanti il dialogo (la controprova:
//               a livello partito la sceglie)
//   audio     = dopo il gesto l'audio e' sbloccato e la musica del livello
//               suona (le sue parti caricate con la barra, §9.290)
//   logo      = [§9.305] il logo dei 17 pezzi fermo nella posa al cartello,
//               i rombi della barra tutti accesi
//   menu      = [§9.292] anche il menu aspetta; poi la sua musica suona con
//               tutte le parti tranne le percussioni; le prove automatiche
//               senza ?attesa=1 partono subito
// Esce con codice 1 se qualcosa non torna.
//
//   python3 -m http.server 8123 --directory game     (in un altro terminale)
//   node game/test/browser/startgate.mjs
const mod = process.env.PLAYWRIGHT_MODULE || "playwright";
const { chromium } = await import(mod);
const base = process.env.BASE || "http://localhost:8123";
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "en-US" });
// (i livelli si aprono dall'indirizzo solo se sbloccati, §9.164)
await ctx.addInitScript(() => localStorage.setItem("535.progress", JSON.stringify({ v: 1, unlock: 9 })));
const page = await ctx.newPage();
const errs = []; page.on("pageerror", (e) => errs.push(e.message));
const res = {};
let ok = true;
const check = (name, v) => { res[name] = v; if (!v) ok = false; };
const open = async (q) => {
  await page.goto(`${base}/index.html?${q}`);
  await page.waitForFunction(() => window.__game && window.__game.ready, null, { timeout: 180000 });
};
const state = () => page.evaluate(() => {
  const el = document.getElementById("loading");
  return { step: window.__game.world._stepNo, gate: !el.hidden && el.classList.contains("gate"),
           text: document.getElementById("loading-text").getAttribute("aria-label"), paused: !!window.__pause.paused };
});

// tasto: Esc avvia e non apre la pausa
await open("room=lvl02&attesa=1");
await page.waitForTimeout(1500);
const s0 = await state();
check("fermo: il cartello, il mondo al passo 0", s0.gate && s0.step === 0 && s0.text === "Click or press a key to start");
// [§9.305] il logo: 17 pezzi, fermo nella posa al cartello (niente si
// sposta passando dai rombi alla scritta), i rombi tutti accesi
const where = () => page.evaluate(() => JSON.stringify([...document.querySelectorAll("#logo svg, #status")].map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y]; })));
const settled = await page.waitForFunction(() => window.dvLoad && window.dvLoad.settled, null, { timeout: 10000 }).then(() => true).catch(() => false);
const w0 = await where();
await page.waitForTimeout(1000);
const lg = await page.evaluate(() => ({ n: document.querySelectorAll("#logo svg").length, on: document.querySelectorAll("#bar i.on").length, fx: window.dvLoad.effect }));
check("logo: 17 pezzi fermi nella posa, rombi accesi", settled && lg.n === 17 && lg.on === 9 && w0 === await where());
await page.keyboard.press("Escape");
await page.waitForFunction(() => window.__game.world._stepNo > 30, null, { timeout: 60000 }).catch(() => {});
const s1 = await state();
check("tasto: parte, senza pausa ne' cartello", s1.step > 30 && !s1.gate && !s1.paused);
const au = await page.waitForFunction(() => { const a = window.__game.audio; return a.ctx && a.ctx.state === "running" && a.brano && a.layers.size > 0; }, null, { timeout: 30000 }).then(() => true).catch(() => false);
check("audio: la musica del livello suona", au);

// clic: un riquadro trascinato attorno a un'unita' del giocatore (sceglie
// sempre, anche col dialogo d'apertura del livello 2 aperto, che invece si
// prende i clic singoli): durante l'attesa avvia il livello e basta, non
// sceglie e non manda avanti il dialogo; la controprova a livello partito
const unitOnScreen = () => page.evaluate(() => {
  const G = window.__game, cam = G.cam, W = cam.cssW, H = cam.cssH;
  for (const u of G.world.all("ally_unit")) {
    const x = ((u.x - cam.x) * W) / cam.w, y = ((u.y - cam.y) * H) / cam.h;
    if (x > 300 && x < W - 200 && y > 120 && y < H - 60) return { x, y }; // (non sotto minimappa e pannelli)
  }
  return null;
});
// [§9.330] le unita' del giocatore sullo schermo, con l'id (come unitOnScreen)
const unitsOnScreen = () => page.evaluate(() => {
  const G = window.__game, cam = G.cam, W = cam.cssW, H = cam.cssH, out = [];
  for (const u of G.world.all("ally_unit")) {
    const x = ((u.x - cam.x) * W) / cam.w, y = ((u.y - cam.y) * H) / cam.h;
    if (x > 300 && x < W - 200 && y > 120 && y < H - 60) out.push({ id: u.id, x, y });
  }
  return out;
});
const box = async (u) => {
  await page.mouse.move(u.x - 40, u.y - 50); await page.waitForTimeout(150);
  await page.mouse.down(); await page.mouse.move(u.x + 40, u.y + 20, { steps: 5 }); await page.mouse.up();
};
const chosen = () => page.evaluate(() => [...window.__game.world.all("ally_unit")].filter((u) => u.selected === 1).length);
await open("room=lvl02&attesa=1");
await page.waitForTimeout(800);
const at = await unitOnScreen();
check("clic: un'unita' sullo schermo", !!at);
if (at) {
  await box(at);
  await page.waitForFunction(() => window.__game.world._stepNo > 30, null, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(300);
  const s2 = await state();
  const dlg = await page.evaluate(() => window.__game.world.number("dialogo_2_0"));
  check("clic: parte, nessuna unita' scelta, il dialogo resta", s2.step > 30 && !s2.gate && (await chosen()) === 0 && dlg === 1);
  // ([§9.330] un'unita' ferma: a livello appena partito quelle del livello 2
  // camminano ancora (fino a ~60 px sullo schermo nei primi 100 passi); letta
  // la posizione al passo ~31 e trascinato il riquadro (+-40 px) piu' tardi,
  // su una macchina lenta l'unita' ne era gia' uscita: la CI di main lo ha
  // preso una volta. Ora due letture a 300 ms: la prima unita' sullo schermo
  // che non si e' mossa, fino a 20 s)
  let at2 = null;
  for (let k = 0; k < 40 && !at2; k++) {
    const a = await unitsOnScreen();
    await page.waitForTimeout(300);
    const b = await unitsOnScreen();
    at2 = a.find((u) => b.some((v) => v.id === u.id && Math.abs(v.x - u.x) < 2 && Math.abs(v.y - u.y) < 2)) || null;
  }
  if (at2) await box(at2);
  await page.waitForFunction(() => [...window.__game.world.all("ally_unit")].some((u) => u.selected === 1), null, { timeout: 15000 }).catch(() => {});
  check("controprova: a livello partito lo stesso riquadro sceglie", !!at2 && (await chosen()) > 0);
}

// [§9.292] anche il menu aspetta (senza il gesto la sua musica non
// partiva); dopo, la musica del menu (il brano 4) suona con tutte le parti
// tranne le percussioni, che entrano due giri dopo
await open("room=menu&attesa=1");
await page.waitForTimeout(1500);
const m0 = await state();
check("menu: il cartello, il mondo al passo 0", m0.gate && m0.step === 0);
await page.keyboard.press("Enter");
await page.waitForFunction(() => window.__game.world._stepNo > 30, null, { timeout: 60000 }).catch(() => {});
const m1 = await state();
check("menu: parte dopo il tasto", m1.step > 30 && !m1.gate);
const mu = await page.waitForFunction(() => {
  const a = window.__game.audio, L = a.layers;
  const up = (n) => L.has(n) && L.get(n).target > 0;
  return a.ctx && a.ctx.state === "running" && a.brano && a.brano.name === "loop4" &&
    ["musica4_organ", "musica4_string1", "musica4_evil", "musica4_sub", "musica4_string2"].every(up) && !up("musica4_drums");
}, null, { timeout: 30000 }).then(() => true).catch(() => false);
check("menu: la musica con tutte le parti tranne le percussioni", mu);
// le prove senza ?attesa=1: subito, anche il menu
await open("room=menu");
await page.waitForFunction(() => window.__game.world._stepNo > 30, null, { timeout: 60000 }).catch(() => {});
const s3 = await state();
check("menu senza ?attesa=1: subito", s3.step > 30 && !s3.gate);
await open("room=lvl02");
await page.waitForFunction(() => window.__game.world._stepNo > 30, null, { timeout: 60000 }).catch(() => {});
const s4 = await state();
check("prove automatiche: subito", s4.step > 30 && !s4.gate);

if (errs.length) { ok = false; res.errori = errs.slice(0, 5); }
console.log(JSON.stringify(res));
await browser.close();
if (!ok) { console.log("NON VA"); process.exit(1); }
console.log("ok");
