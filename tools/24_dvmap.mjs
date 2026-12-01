// [§9.259, richiesta dell'autore: "questo intanto e' il livello 8, inizia
// ad implementarlo come da mappa"] Un livello fatto con l'editor di mappe
// del gioco: la mappa salvata su file (mappe/<room>.dvmap, gzip del JSON
// "535-scenario" versione 2, mapstore.js) -> scenari/<room>.json, che
// tools/07_scene.py fa diventare la room.
// [§9.271, richiesta dell'autore: "riconverti tutto in dvmap e togliamoci
// tiled dalle scatole"] Ora tutte le mappe del gioco sono .dvmap: i livelli
// 2-8 e le cinque schermaglie (sk_*).
//
// Le regole sono quelle di "Prova mappa" (mapfile.js playInstances): unita'
// ed edifici del blu diventano gli oggetti del nemico (BLUE_OF, la casa blu
// col suo stile blu), il manager se manca; le bandierine delle partenze non
// sono istanze (§9.232): quella rossa da' la vista iniziale (centrata,
// dentro la mappa; senza, la vista della mappa). Restano lo stile (sprite),
// il gruppo della regia (group), gli arcieri dentro (garrison) e le
// impostazioni della nebbia (fog), che tools/07 porta nella room, e le forme
// (fiumi, strade, macchie, montagne, chiazze d'erba, percorsi della regia).
// Nome, CPU, descrizione, copertina e lucchetto della mappa no.
// [§9.271] Due regole in piu', per i due tipi di room:
// - nei livelli i municipi (i centri con `hall`) sono centri e basta (il
//   gruppo "hall" serve solo alle schermaglie);
// - nelle schermaglie (sk_*) la partenza e' anche il centro della sua parte,
//   come nelle room della schermaglia di sempre (skirmish.js
//   skirmishPrepare: due "centro", l'opzione "partenza" sceglie quale e' del
//   giocatore): ogni bandierina diventa un "centro" al suo posto (anche la
//   blu: il centro della CPU lo fa skirmishPrepare) e il municipio nello
//   stesso punto non c'e' (e' lo stesso centro); la vista e' quella della
//   mappa (la schermaglia guarda la base del giocatore).
//
//   node tools/24_dvmap.mjs mappe/lvl08.dvmap [--check]
//   node tools/24_dvmap.mjs --all [--check]      (tutte le mappe di mappe/)
//   --check: non scrive, esce con 1 se scenari/<room>.json non e' quello
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { playInstances, playEntry, MANAGER_AT, MAP_FEATURES, isStart, START } from "../game/src/mapfile.js";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2), check = args.includes("--check");
const files = args.includes("--all") ? readdirSync(join(REPO, "mappe")).filter((f) => f.endsWith(".dvmap")).sort().map((f) => join(REPO, "mappe", f))
  : args.filter((a) => !a.startsWith("--"));
if (!files.length) { console.error("uso: node tools/24_dvmap.mjs mappe/<room>.dvmap | --all [--check]"); process.exit(2); }
const KEEP = ["object", "x", "y", "scale_x", "scale_y", "rotation", "group", "sprite", "garrison", "fog"];
const pick = (e) => Object.fromEntries(KEEP.filter((k) => e[k] !== undefined && e[k] !== null).map((k) => [k, e[k]]));
const clamp = (a, lo, hi) => Math.max(lo, Math.min(hi, a));
let bad = 0;
for (const file of files) {
  const raw = readFileSync(file);
  const map = JSON.parse((raw[0] === 0x1f && raw[1] === 0x8b ? gunzipSync(raw) : raw).toString("utf8"));
  if (map.format !== "535-scenario") { console.error(file + ": non e' una mappa dell'editor"); process.exit(1); }
  const room = basename(file).replace(/\.dvmap$/, ""), sk = room.startsWith("sk_");
  const { starts } = playInstances(map);
  const at = (e, p) => p && e.x === p[0] && e.y === p[1];
  const list = [];
  if (sk) {
    // la partenza e' il centro: al posto della bandierina (la prima di ogni parte)
    const first = {};
    for (const e of map.instances) if (isStart(e) && e.side && !first[e.side]) first[e.side] = e;
    for (const e of map.instances) {
      if (isStart(e)) { if (first[e.side] === e) list.push({ ...e, object: START }); continue; }
      if (e.hall && at(e, starts[e.side])) continue; // il municipio della partenza: e' lo stesso centro
      list.push(playEntry(e));
    }
    if (!list.some((e) => e.object === "manager")) list.unshift(MANAGER_AT);
  } else {
    // (il municipio col suo gruppo della regia, se ne ha uno: lvl03, la citta')
    for (const e of map.instances) if (!isStart(e)) list.push(e.hall ? { ...playEntry(e), group: e.group } : playEntry(e));
    if (!list.some((e) => e.object === "manager")) list.unshift(MANAGER_AT);
  }
  const v = map.view || { x: 0, y: 0, w: 3000, h: 2000 }, red = !sk && starts.red;
  const view = red ? { ...v, x: Math.round(clamp(red[0] - v.w / 2, 0, map.width - v.w)), y: Math.round(clamp(red[1] - v.h / 2, 0, map.height - v.h)) } : v;
  const sc = { format: map.format, version: map.version, name: room, width: map.width, height: map.height, background: map.background,
               colour: map.colour, view, instances: list.map(pick) };
  for (const k of MAP_FEATURES) if (map[k] && map[k].length) sc[k] = map[k];
  const out = join(REPO, "scenari", room + ".json"), text = JSON.stringify(sc);
  if (check) {
    const same = existsSync(out) && readFileSync(out, "utf8") === text;
    console.log((same ? "ok   " : "DIVERSO ") + out);
    if (!same) bad++;
    continue;
  }
  writeFileSync(out, text);
  console.log(`${room}: ${sc.instances.length} istanze, ${Object.keys(sc).filter((k) => MAP_FEATURES.includes(k)).map((k) => k + " " + sc[k].length).join(", ")} -> scenari/${room}.json`);
}
process.exit(bad ? 1 : 0);
