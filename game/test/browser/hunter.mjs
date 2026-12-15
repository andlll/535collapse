// [§9.209] Prova nel browser dell'arciere della nebbia del livello 7
// (segnalazioni dell'autore):
//   vista      di giorno un fante nemico a 450 px dall'arciere (dentro la
//              sua vista allargata, 600 x 360 px; fuori dai 300 px di prima)
//              si vede, uno a 900 px no; un edificio nemico a 450 px si vede
//   furtivo    clic destro su un picchiere della pattuglia a 900 px, che poi
//              se ne va: l'arciere gli va dietro, carica il tiro furtivo e lo
//              uccide; mai a camminare sul posto (prima: fermo con
//              l'animazione della camminata per centinaia di passi)
//   rapido     lo stesso col tiro rapido, da 750 px (frecce che anticipano il
//              bersaglio)
//   mura       clic destro su un fante dietro le mura: niente camminata sul
//              posto (si ferma accanto alle mura o lascia perdere)
//   icone      [§9.210] le icone dei due pulsanti del tiro nell'atlas
//   pali       [§9.211] i pali con la fiamma partono velati (non si vedono,
//              ne' loro ne' la torcia, e non scoprono la nebbia attorno),
//              tranne dove un alleato li vede gia'; l'arciere vicino a uno
//              velato lo svela, e la nebbia attorno si scopre
//   §9.257     la scheda della nebbia dopo i dialoghi d'inizio, il "?"; un
//              punto di vita al secondo; il clic sul corpo di un picchiere
//              lo sceglie; il tiro furtivo parte entro 25 passi dall'ordine;
//              una torre si mostra quando la vista tocca il disegno (non
//              ancora la pianta)
// Esce con codice 1 se qualcosa non torna.
//
//   python3 -m http.server 8123 --directory game     (in un altro terminale)
//   node game/test/browser/hunter.mjs
const mod = process.env.PLAYWRIGHT_MODULE || "playwright";
const { chromium } = await import(mod);
const base = process.env.BASE || "http://localhost:8123";
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; page.on("pageerror", (e) => errs.push(e.message));
const res = {};
let ok = true;
const open = async () => {
  await page.goto(`${base}/index.html?room=lvl07&nostart=1&seed=1`);
  await page.waitForFunction(() => window.__game && window.__game.ready, null, { timeout: 180000 });
  await page.evaluate(() => {
    const G = window.__game, w = G.world, p = w.path;
    window.__t = {
      a: () => [...w.all("ally_arciere")].find((x) => x.hunter),
      tp(x, y) { const h = this.a(); p.free(h); w.setPos(h, x, y); Object.assign(h, { dirox: x, diroy: y, action: 0 }); p.occupy(h); },
      close() { for (const i of [...w.instances]) if (i.alive && /^dialogo_/.test(i.object)) w.destroy(i); },
      run(n) { for (let k = 0; k < n; k++) { G.advance(1); if (k % 50 === 0) this.close(); } },
      // [§9.211] tutti i pali svelati, come a strada gia' scoperta (i
      // picchieri vicino a un palo si vedono)
      unveil() {
        for (const q of w.all("palo_1")) { q.veiled = 0; q.visible = true; if (q.fuoco) { q.fuoco.veiled = 0; q.fuoco.visible = true; } }
        w.g.paliVeiled = 0;
      },
      // clic destro dell'arciere sul nemico e; poi n passi: quanti di fila
      // "in cammino" (action 1) senza muoversi, quanta strada, morto quando
      attack(e, mode, n, flee) {
        const a = this.a();
        a.shotMode = mode; a.selected = 1; w.g.sel = 1;
        w.act("ordine", { ids: [a.id], x: e.x, y: e.y, over: true });
        const x0 = a.x, y0 = a.y;
        let px = a.x, py = a.y, still = 0, maxStill = 0, walked = 0, dead = -1, shot = 0;
        for (let k = 0; k < n; k++) {
          G.advance(1);
          if (k % 50 === 0) this.close();
          if (flee && k === 5 && e.alive) {
            const [tx, ty] = flee;
            Object.assign(e, { action: 1, warwork: 0, dirox: tx, diroy: ty, flow_field: p.flowField(p.goalField(tx, ty, true, false, true)) });
            if (e.alarm.get(0) < 0) e.alarm.set(0, 12);
          }
          const mv = Math.hypot(a.x - px, a.y - py); px = a.x; py = a.y; walked += mv;
          if (a.action === 1 && mv < 0.01) { still++; maxStill = Math.max(maxStill, still); } else still = 0;
          if (a.action === 2) shot = 1;
          if (dead < 0 && !e.alive) dead = k;
        }
        return { fermoCamminando: maxStill, strada: Math.round(walked), lontano: Math.round(Math.hypot(a.x - x0, a.y - y0)), tirato: shot,
                 morto: dead, azione: a.action, ordine: a.atkorder };
      },
    };
  });
};

// la vista: un fante a 450 px e uno a 900 px, un edificio a 450 px
await open();
res.vista = await page.evaluate(() => {
  const G = window.__game, w = G.world, T = window.__t;
  G.advance(5); T.close();
  const a = T.a();
  a.life = a.slife = 1e6;
  const b = [...w.all("enemy_house")].find((h) => h.x > 5000 && h.y > 1200 && h.y < 1700);
  const bb = w.bbox(b);
  T.tp(bb[0] - 450, (bb[1] + bb[3]) / 2);
  const near = w.create("enemy_warrior", a.x - 450, a.y + 20), far = w.create("enemy_warrior", a.x + 900, a.y - 40);
  for (const e of [near, far]) { e.life = e.slife = 1e6; e.visible = false; }
  b.visible = false;
  G.advance(3);
  const S = w.assets.sprites;
  return { fante450: near.visible, fante900: far.visible, edificio450: b.visible, night: w.g.night,
           icone: !!S.ico_tiro_furtivo && !!S.ico_tiro_rapido };
});
res.vista.ok = res.vista.fante450 === true && res.vista.fante900 === false && res.vista.edificio450 === true && res.vista.night === 0
  && res.vista.icone;
if (!res.vista.ok) ok = false;

// l'inseguimento: un picchiere della pattuglia della cima, l'arciere dietro
// di lui sulla sua strada; dopo l'ordine il picchiere va a sud. I pali
// svelati: lungo la strada il picchiere si vede (a 900 px, nella nebbia
// nera, l'arciere andrebbe dove l'ha visto e lascerebbe perdere)
for (const [mode, dist] of [["furtivo", 900], ["rapido", 750]]) {
  await open();
  res[mode] = await page.evaluate(([mode, dist]) => {
    const G = window.__game, w = G.world, T = window.__t;
    G.advance(5); T.close();
    const a = T.a();
    a.life = a.slife = 1e6;
    T.unveil();
    T.tp(4300, 300);
    const e = [...w.all("enemy_unit")].find((x) => x.l7 === "p" && x.road && x.road[0][0] > 5500 && x.road[0][1] < 600);
    const track = [];
    // [§9.322] la pattuglia cammina finche' non e' scesa a y 1250 (prima i
    // 1000 passi fissi: con le montagne dipinte si incastrava li', a 5216,
    // 1279, verso il passo 550; con quelle del generatore, §9.310, va avanti
    // fino a 5000, 2100, gia' sul punto di fuga, e l'inseguimento non c'era)
    for (let k = 0; k < 1000 && !(e.y >= 1250); k++) { G.advance(1); if (k % 50 === 0) T.close(); if (k % 10 === 0) track.push([e.x, e.y]); }
    const spot = track.reverse().find(([x, y]) => Math.hypot(x - e.x, y - e.y) > dist && w.shotClear(x, y, e.x, e.y));
    T.tp(Math.round(spot[0]), Math.round(spot[1]));
    return T.attack(e, mode, 1200, [5300, 2250]);
  }, [mode, dist]);
  const r = res[mode];
  r.ok = r.morto > 0 && r.fermoCamminando <= 20 && r.lontano > 300 && r.tirato === 1;
  if (!r.ok) ok = false;
}

// i pali velati: all'inizio quasi tutti; l'arciere vicino a uno lo svela
await open();
res.pali = await page.evaluate(() => {
  const G = window.__game, w = G.world, T = window.__t, F = G.fog;
  G.advance(5); T.close();
  const pali = [...w.all("palo_1")], veiled = pali.filter((q) => q.veiled);
  const hidden = veiled.every((q) => q.visible === false && q.fuoco && q.fuoco.visible === false && !F.isExplored(q.x, q.y));
  const a = T.a();
  const v = veiled.sort((m, n) => Math.hypot(m.x - a.x, m.y - a.y) - Math.hypot(n.x - a.x, n.y - a.y))[0];
  const far = veiled[veiled.length - 1];
  T.tp(v.x + 300, v.y + 60);
  T.run(3);
  return { pali: pali.length, velati: veiled.length, nascosti: hidden, contati: w.g.paliVeiled,
           svelato: !v.veiled && v.visible === true && v.fuoco.visible === true && F.isExplored(v.x, v.y),
           lontanoVelato: far.veiled === 1 && far.visible === false };
});
res.pali.ok = res.pali.pali >= 20 && res.pali.velati >= res.pali.pali - 2 && res.pali.nascosti && res.pali.svelato && res.pali.lontanoVelato
  && res.pali.contati < res.pali.velati;
if (!res.pali.ok) ok = false;

// dietro le mura: un fante oltre il muro, l'arciere fuori
await open();
res.mura = await page.evaluate(() => {
  const G = window.__game, w = G.world, T = window.__t;
  G.advance(5); T.close();
  const a = T.a();
  a.life = a.slife = 1e6;
  T.tp(5000, 1300);
  const e = w.create("enemy_warrior", 4350, 1250);
  e.life = e.slife = 1e6;
  G.advance(2);
  return T.attack(e, "furtivo", 600, null);
});
res.mura.ok = res.mura.fermoCamminando <= 20 && res.mura.azione !== 1;
if (!res.mura.ok) ok = false;

// [§9.257, richieste dell'autore sul livello 7] la scheda dopo i due
// dialoghi d'inizio e il pulsante "?"; un punto di vita al secondo; il clic
// destro sul corpo e sulla testa di un picchiere lo sceglie (la maschera e'
// ai piedi); il tiro furtivo parte subito; un edificio si mostra quando la
// vista tocca il suo disegno, prima della pianta
await open();
res.l257 = await page.evaluate(async () => {
  const G = window.__game, w = G.world, T = window.__t;
  const R = await import("./src/ranged.js"), F = await import("./src/fog.js");
  G.advance(70);
  const d0 = w.all("dialogo_7_0").next().value;
  if (d0) w.destroy(d0);
  const d1 = w.all("dialogo_7_1").next().value;
  if (d1) w.destroy(d1);
  const card = w.exists("scheda_nebbia"), button = w.exists("scheda_nebbia_button");
  for (const c of [...w.all("scheda_nebbia")]) w.destroy(c);
  // la vita
  const a = T.a();
  a.life = a.slife - 20;
  const l0 = a.life;
  T.run(300);
  const regen = a.life - l0;
  // il picchiere: col clic sul corpo
  const pk = [...w.all("enemy_picchiere")][0];
  pk.visible = true;
  const pick = { maschera: w.instancePosition(pk.x, pk.y - 40, "enemy_unit") === pk, corpo: R.huntPick(w, pk.x, pk.y - 40) === pk, testa: R.huntPick(w, pk.x, pk.y - 70) === pk };
  // il tiro furtivo: dall'ordine alla freccia
  T.tp(a.x, a.y);
  const e = w.create("enemy_warrior", a.x - 380, a.y);
  e.visible = true;
  G.advance(2);
  a.shotMode = "furtivo"; a.selected = 1; w.g.sel = 1;
  w.act("ordine", { ids: [a.id], x: e.x, y: e.y, over: true });
  let arrow = -1;
  for (let k = 0; k < 240 && arrow < 0; k++) { G.advance(1); if (w.number("arciere_bullet") > 0) arrow = k; }
  // [§9.267] la ricarica: il bersaglio resiste (in allarme, tanta vita), la
  // freccia dopo non prima di ~1 s
  Object.assign(e, { life: 1e6, slife: 1e6, alertUntil: w._stepNo + 1e6 });
  const seen = new Set([...w.all("arciere_bullet")].map((b) => b.id));
  let reload = -1;
  for (let k = 0; k < 300 && reload < 0; k++) {
    G.advance(1);
    for (const b of w.all("arciere_bullet")) if (!seen.has(b.id)) reload = k + 1;
  }
  // l'edificio: l'arciere che arriva da nord verso una torre nemica nascosta
  const t = [...w.all("enemy_torre")].find((q) => q.visible === false) || [...w.all("enemy_build")].find((q) => q.visible === false);
  let drawnFirst = null, revealed = null;
  if (t) {
    for (let dy = 2400; dy >= 0; dy -= 20) {
      T.tp(t.x, t.y - dy);
      if (F.inHunterSightDrawn(w, t)) { drawnFirst = { dy, pianta: F.inHunterSight(w, t) }; break; }
    }
    t.visible = false;
    G.advance(1);
    revealed = t.visible === true;
  }
  return { card, button, regen, pick, arrow, reload, edificio: t && t.object, drawnFirst, revealed };
});
res.l257.ok = res.l257.card && res.l257.button && res.l257.regen >= 4 && res.l257.regen <= 6 && !res.l257.pick.maschera && res.l257.pick.corpo && res.l257.pick.testa
  && res.l257.arrow >= 0 && res.l257.arrow <= 25 && res.l257.reload >= 60 && res.l257.reload <= 95 && !!res.l257.drawnFirst && res.l257.drawnFirst.pianta === false && res.l257.revealed;
if (!res.l257.ok) ok = false;

if (errs.length) { ok = false; res.errori = errs.slice(0, 5); }
for (const [k, v] of Object.entries(res)) console.log(k.padEnd(9), JSON.stringify(v));
await browser.close();
if (!ok) { console.log("NON VA"); process.exit(1); }
console.log("ok");
