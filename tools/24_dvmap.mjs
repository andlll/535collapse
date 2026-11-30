// [§9.259, richiesta dell'autore: "questo intanto e' il livello 8, inizia
// ad implementarlo come da mappa"] Un livello fatto con l'editor di mappe
// del gioco: la mappa salvata su file (mappe/<room>.dvmap, gzip del JSON
// "535-scenario" versione 2, mapstore.js) -> scenari/<room>.json, che
// tools/07_scene.py fa diventare la room come gli scenari di Tiled.
//
// Le regole sono quelle di "Prova mappa" (mapfile.js playInstances): unita'
// ed edifici del blu diventano gli oggetti del nemico (BLUE_OF, la casa blu
// col suo stile blu), i municipi in piu' nel gruppo "hall", il manager se
// manca; le bandierine delle partenze non sono istanze (§9.232): quella
// rossa da' la vista iniziale (centrata, dentro la mappa). Restano lo stile
// (sprite), gli arcieri dentro (garrison) e le impostazioni della nebbia
// (fog), che tools/07 porta nella room per gli scenari della versione 2, e le
// forme (fiumi, strade, macchie, montagne, chiazze d'erba). Nome, CPU,
// descrizione, copertina e lucchetto della mappa no.
//
//   node tools/24_dvmap.mjs mappe/lvl08.dvmap [--check]
//   --check: non scrive, esce con 1 se scenari/<room>.json non e' quello
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { playInstances, MAP_FEATURES } from "../game/src/mapfile.js";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2), check = args.includes("--check"), file = args.find((a) => !a.startsWith("--"));
if (!file) { console.error("uso: node tools/24_dvmap.mjs mappe/<room>.dvmap [--check]"); process.exit(2); }
const raw = readFileSync(file);
const map = JSON.parse((raw[0] === 0x1f && raw[1] === 0x8b ? gunzipSync(raw) : raw).toString("utf8"));
if (map.format !== "535-scenario") { console.error(file + ": non e' una mappa dell'editor"); process.exit(1); }
const room = basename(file).replace(/\.dvmap$/, "");
const { instances, starts } = playInstances(map);
const KEEP = ["object", "x", "y", "scale_x", "scale_y", "rotation", "group", "sprite", "garrison", "fog"];
const pick = (e) => Object.fromEntries(KEEP.filter((k) => e[k] !== undefined && e[k] !== null).map((k) => [k, e[k]]));
const v = map.view || { x: 0, y: 0, w: 3000, h: 2000 }, red = starts.red;
const clamp = (a, lo, hi) => Math.max(lo, Math.min(hi, a));
const view = red ? { ...v, x: Math.round(clamp(red[0] - v.w / 2, 0, map.width - v.w)), y: Math.round(clamp(red[1] - v.h / 2, 0, map.height - v.h)) } : v;
const sc = { format: map.format, version: map.version, name: room, width: map.width, height: map.height, background: map.background,
             colour: map.colour, view, instances: instances.map(pick) };
for (const k of MAP_FEATURES) if (map[k] && map[k].length) sc[k] = map[k];
const out = join(REPO, "scenari", room + ".json"), text = JSON.stringify(sc);
if (check) {
  const same = existsSync(out) && readFileSync(out, "utf8") === text;
  console.log((same ? "ok   " : "DIVERSO ") + out);
  process.exit(same ? 0 : 1);
}
writeFileSync(out, text);
console.log(`${room}: ${sc.instances.length} istanze, ${Object.keys(sc).filter((k) => MAP_FEATURES.includes(k)).map((k) => k + " " + sc[k].length).join(", ")} -> scenari/${room}.json`);
