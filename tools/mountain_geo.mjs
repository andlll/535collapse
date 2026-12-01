// [§9.269] Le forme delle montagne del generatore per gli script Python
// (tools/16_schermaglia.py): le calcola il codice del gioco
// (game/src/mountains.js mountainGeometry), cosi' sono esattamente quelle
// che si vedranno. Legge da stdin { room: [W, H], mountains: [...] } (le voci
// come nella mappa: crest, height, width, rough, detail, seed, skin, sym,
// mirrored) e scrive su stdout, per ogni montagna, { base: [[x, y], ...]
// (il contorno sul terreno: l'ostacolo), faces: [[[x, y], ...], ...] (il
// disegno, le facce come si vedono), bbox }.
//
//   echo '{"room":[7000,7000],"mountains":[...]}' | node tools/mountain_geo.mjs
import { mountainGeometry } from "../game/src/mountains.js";

let raw = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (c) => { raw += c; });
process.stdin.on("end", () => {
  const { room, mountains } = JSON.parse(raw);
  const r1 = (v) => Math.round(v * 10) / 10;
  const P = (L) => L.map((q) => (Array.isArray(q) ? [r1(q[0]), r1(q[1])] : [r1(q.x), r1(q.y)]));
  const out = mountains.map((m) => {
    const g = mountainGeometry({ ...m, room });
    return { base: P(g.base), faces: g.layers.filter((L) => L.face).map((L) => P(L.face)), bbox: g.bbox.map(r1) };
  });
  process.stdout.write(JSON.stringify(out));
});
