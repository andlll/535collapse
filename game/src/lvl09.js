// [§9.274, regia dell'autore] Livello 9: "King of Two Hills", i due valichi.
//
// "ci sono due torri nemiche ognuna con due arcieri dentro simmetriche al
// centro della mappa. L'obiettivo del giocatore e' distruggerle, costruire
// delle proprie torri e tenerle entrambe per 15 minuti per vincere la
// partita. Se una delle due viene distrutta l'obiettivo si azzera e si
// ricomincia. Il giocatore blu cerchera' di fare lo stesso, per cui
// all'inizio la partita si aprira' col countdown gia' in corso, ma il
// giocatore e' avvantaggiato perche' ha gia' delle macchine d'assedio. A
// livello di trama: l'esercito deve prendere il controllo di due valichi
// strategici che permettono il controllo dei transiti e quindi dell'area,
// che ora e' caduta in mano all'invasore."
//
// La mappa e' quella dell'autore (mappe/lvl09.dvmap): il giocatore in basso
// al centro (municipio, due lavoratori, pochi soldati, due arieti e due
// catapulte), la base nemica in alto a sinistra (municipio: c'e'
// l'economia, enemy_eco), la fortezza nemica in alto a destra, i due valichi
// (LV9.hills: le due torri nemiche con due arcieri dentro).
// - Un valico e' di una parte se ci sta almeno una sua torre finita (entro
//   hillR px dal punto del valico) e nessuna dell'altra. Il giocatore: le
//   torri ("torre"); il nemico: enemy_torre.
// - Il conto alla rovescia di una parte (hold, 15 minuti) scorre mentre
//   tiene tutti e due i valichi; appena ne perde uno torna a 15 minuti. Il
//   giocatore che arriva a zero vince; il nemico che arriva a zero vince lui
//   (la sconfitta). Il conto del nemico parte gia' avviato (enemyLeft0).
// - Il nemico: l'economia (ECO.lvl09) ricostruisce le torri perse nello
//   stesso punto quando non ci sono soldati del giocatore vicini (economy.js:
//   la ricostruzione degli edifici persi, togliendo le rovine); la regia
//   manda i suoi soldati (quelli fatti dall'economia, in attesa) a ondate
//   contro i valichi che il giocatore tiene o dove ha soldati, cosi' che le
//   torri del giocatore cadano e le sue si possano rifare.
// - Il giocatore parte con la pietra per due torri (start).
import { dhypot } from "./dmath.js"; // §9.152
import { irandomRange } from "./gm.js";
import { dialogOpen } from "./hints.js";

const MIN = 3600; // passi in un minuto (60 al secondo)
export const LV9 = {
  hills: [[2276, 2405], [7320, 2161]], // i due valichi: le torri nemiche della mappa
  hillR: 600,             // le torri a meno di tanti px dal punto del valico sono sul valico
  hold: 15 * MIN,         // il conto alla rovescia: 15 minuti
  enemyLeft0: 10 * MIN,   // quello del nemico parte da tanto (li tiene gia' da 5 minuti)
  start: { food: 200, wood: 200, gold: 100, stone: 400 }, // le risorse del giocatore (la pietra: due torri)
  every: 10,              // passi fra un controllo e l'altro
  waveFirst: 3 * MIN,     // la prima ondata nemica non prima di tanto
  waveEvery: 2 * MIN,     // poi una ogni tanto, al piu'
  waveMin: 4,             // con almeno tanti soldati in attesa
  nearR: 900,             // soldati del giocatore a tanti px da un valico: l'ondata ci va
  warnAt: MIN,            // il dialogo quando al nemico manca tanto
};

// le torri di una parte su un valico
const towersOn = (w, name, [x, y]) => [...w.all(name)].filter((t) => t.alive && dhypot(t.x - x, t.y - y) < LV9.hillR);
// chi tiene ogni valico: "p" il giocatore, "e" il nemico, null nessuno o tutti e due
export function hillOwners(w) {
  return LV9.hills.map((h) => {
    const p = towersOn(w, "torre", h).length, e = towersOn(w, "enemy_torre", h).length;
    return p && !e ? "p" : e && !p ? "e" : null;
  });
}
// minuti e secondi di un conto in passi
export const clock = (steps) => { const t = Math.max(0, Math.ceil(steps / 60)); return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0"); };

export function enemyManagerLv9() {
  return {
    create(i, w) {
      const g = w.g;
      i.sprite_index = null;
      Object.assign(g, LV9.start);
      g.l9 = { t: 0, pLeft: LV9.hold, eLeft: LV9.enemyLeft0, owners: hillOwners(w), pRun: 0, eRun: 0, everHeld: 0, wave: 0, nextWave: LV9.waveFirst,
               said: {}, lost: null };
      i.alarm.set(1, 60);
    },
    alarm1(i, w) { say(w, "dialogo_9_0", armyAt(w)); },
    step(i, w) {
      const g = w.g, L = g.l9;
      if (!L || g.victory === 1 || g.gameover === 1) return;
      L.t++;
      // la vista sull'esercito (quella della mappa, dalla bandierina, e' un
      // riquadro di 3000 x 2000: con lo zoom il municipio restava sul bordo,
      // come nel livello 8)
      if (L.t === 1 && w.cam) {
        const us = [...w.all("ally_unit")];
        if (us.length) { w.cam.x = us.reduce((t, u) => t + u.x, 0) / us.length - w.cam.w / 2; w.cam.y = us.reduce((t, u) => t + u.y, 0) / us.length - w.cam.h / 2; w.cam.clamp(); }
      }
      if (L.t % LV9.every !== 0) return;
      const own = hillOwners(w), pAll = own.every((o) => o === "p"), eAll = own.every((o) => o === "e");
      // i valichi che cambiano di mano: i dialoghi
      own.forEach((o, k) => {
        const was = L.owners[k];
        if (was === "e" && o !== "e" && !L.said.broke && say(w, "dialogo_9_2", LV9.hills[k])) L.said.broke = 1;
        if (was === "p" && o !== "p" && L.pRun) say(w, "dialogo_9_4", LV9.hills[k]);
      });
      L.owners = own;
      // il conto del giocatore
      if (pAll) {
        if (!L.pRun) { L.pRun = 1; L.everHeld = 1; say(w, "dialogo_9_3", armyAt(w)); }
        L.pLeft -= LV9.every;
      } else { L.pRun = 0; L.pLeft = LV9.hold; }
      // quello del nemico (parte gia' avviato: tiene i valichi dall'inizio)
      if (eAll) {
        if (!L.eRun && L.t > LV9.every) { L.said.warn = 0; say(w, "dialogo_9_5", armyAt(w)); }
        L.eRun = 1;
        L.eLeft -= LV9.every;
        if (L.eLeft <= LV9.warnAt && !L.said.warn && say(w, "dialogo_9_6", armyAt(w))) L.said.warn = 1;
      } else { L.eRun = 0; L.eLeft = LV9.hold; }
      if (L.pLeft <= 0) { g.victory = 1; w.create("victory_manager", 0, 0); return; }
      if (L.eLeft <= 0) { L.lost = "hills"; g.gameover = 1; w.create("gameover_manager", 0, 0); return; }
      if (L.t >= L.nextWave) waveStep(w, L, own);
    },
  };
}

// (un dialogo alla volta: con un altro aperto, niente; true se detto)
const say = (w, name, at) => { if (!at || dialogOpen(w)) return false; w.create(name, at[0], at[1]); return true; };
// dove parlano: il soldato alleato piu' vicino al centro della vista
function armyAt(w) {
  const c = w.cam, u = c ? w.nearest(c.x + c.w / 2, c.y + c.h / 2, "ally_militare") : w.nearest(0, 0, "ally_militare");
  return u ? [u.x, u.y] : null;
}

// L'ondata: i soldati dell'economia nemica in attesa contro il valico che il
// giocatore tiene (la sua torre piu' vicina al valico), se no contro i suoi
// soldati vicini a un valico che il nemico non tiene. Col campo dei soli
// ostacoli fissi e il ruolo 31, come le ondate dell'economia (economy.js):
// arrivati (ruolo 32) l'economia li manda contro l'edificio alleato piu'
// vicino.
function waveStep(w, L, own) {
  const army = [...w.all("enemy_unit")].filter((e) => e.eco === 1 && e.object !== "enemy_omino" && e.role === 30 && e.action === 0
                                                && !e.defending && !e.retreat);
  if (army.length < LV9.waveMin) return;
  let target = null;
  for (let k = 0; k < LV9.hills.length && !target; k++) {
    if (own[k] !== "p") continue;
    const t = towersOn(w, "torre", LV9.hills[k]).sort((a, b) => a.id - b.id)[0];
    if (t) target = t;
  }
  for (let k = 0; k < LV9.hills.length && !target; k++) {
    if (own[k] === "e") continue;
    const [x, y] = LV9.hills[k], a = w.nearest(x, y, "ally_unit");
    if (a && dhypot(a.x - x, a.y - y) < LV9.nearR) target = a;
  }
  if (!target) return;
  const p = w.path, ff = p.flowField(p.goalField(target.x, target.y, true, false, true));
  for (const e of army) {
    e.action = 1; e.flow_field = ff; e.dirox = target.x; e.diroy = target.y; e.role = 31;
    e.alarm.set(0, irandomRange(12, 15));
  }
  L.wave++;
  L.nextWave = L.t + LV9.waveEvery;
  if (!L.said.wave && say(w, "dialogo_9_7", [target.x, target.y])) L.said.wave = 1;
}
