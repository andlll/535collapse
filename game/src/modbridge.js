// [§9.245, richiesta dell'autore] I ponti modulari: "i ponti sarebbe bello
// farli modulari in base alla larghezza del fiume [...] in modo che si
// aggiungano piu' moduli centrali (oltre alle due rampe perimetrali
// mandatorie) all'aumentare della larghezza del fiume".
//
// Un ponte e' una fila di pezzi (istanze della mappa): la rampa d'ingresso
// (s, in basso a sinistra: sale), n moduli centrali (c) e la rampa d'uscita
// (e, in alto a destra: scende). Come i ponti dipinti (§9.100) i pezzi sono
// cotti nel suolo sopra i fiumi (ground.js: chi ci passa sopra ci sta sopra)
// e ognuno crea la sua ringhiera di destra (rivers.js BRIDGE_RAILS: <pezzo>_bala,
// a fette, con la depth del suo piede colonna per colonna): ringhiera >
// personaggio > pezzo. La ringhiera di sinistra e' nel pezzo.
//
// Le collisioni: si cammina solo sulla parte centrale del piano (walk: il
// piano senza le fasce delle due ringhiere; li' l'acqua non c'e',
// rivers.js riverCells); il resto del disegno del pezzo (cells: le ringhiere,
// le facce di lato, gli archi) e' ostacolo (modCells, come l'acqua).
//
// I numeri dei pezzi: px dall'origine dello sprite, l'angolo davanti a
// sinistra del piano (B); L, T, R gli altri angoli (L dietro a sinistra, T
// dietro a destra, R davanti a destra: la ringhiera di dietro va da L a T,
// quella davanti da B a R). Gli angoli misurati a mano sui disegni (per la
// parte percorribile; [§9.248] gli attacchi fra i pezzi, joins, dalle linee
// nere e dalle ringhiere: tools/23_ponti.py); cells
// (la sagoma del disegno a celle di 8 px, per riga: [riga, da, a, ...]) da
// tools/23_ponti.py.
import { dhypot } from "./dmath.js"; // §9.152
import { PAINTED_BRIDGES, BRIDGE_RAILS, ISO } from "./rivers.js";

const P = (L, T, R, cells, ends) => ({ L, T, R, B: [0, 0], cells, ends });
// [§9.250] lo stile 2 (pietra): gli angoli del piano presi al piede del
// muretto dietro e sulla cima di quello davanti, cioe' gia' sul bordo della
// parte percorribile (edge: da dove a dove della larghezza si cammina; per lo
// stile 1 gli angoli sono quelli del piano, ringhiere comprese: BACK, FRONT)
const STONE = [0.05, 0.95];
export const MOD_STYLES = {
  m1: {
    item: "ponte_m1",
    joins: { sc: [136.8, -135.0], cc: [171.2, -100.2], ce: [174.4, -97.0] }, // §9.248
    s: { obj: "ponte_m1_s", ...P([-163, -96], [-32, -226], [131, -130],
      [[-32,-5,-3],[-31,-6,-4],[-30,-7,-3],[-29,-8,-3],[-28,-9,-1],[-27,-10,0],[-26,-11,2],[-25,-12,4],[-24,-13,6],[-23,-14,7],[-22,-15,9],[-21,-16,11],[-20,-17,13,16,18],[-19,-18,14,15,17],[-18,-19,17],[-17,-20,18],[-16,-22,18],[-15,-22,18],[-14,-21,17],[-13,-21,17],[-12,-21,17],[-11,-19,17],[-10,-17,18],[-9,-16,17],[-8,-14,15],[-7,-12,13],[-6,-10,11],[-5,-9,10],[-4,-7,7],[-3,-6,6],[-2,-4,4],[-1,-2,2],[0,-1,1]], "LB") },
    c: { obj: "ponte_m1_c", ...P([-163, -95], [-2, -197], [161, -102],
      [[-28,-1,1],[-27,-2,1],[-26,-4,-1],[-25,-6,-2,-1,1],[-24,-7,3],[-23,-9,-5,-4,4],[-22,-11,-8,-7,6],[-21,-12,-9,-8,8],[-20,-14,9],[-19,-16,-12,-11,11],[-18,-18,13],[-17,-19,-16,-15,14],[-16,-22,16,20,22],[-15,-22,-19,-18,18,19,22],[-14,-22,20],[-13,-22,22],[-12,-22,22],[-11,-22,22],[-10,-22,22],[-9,-22,22],[-8,-22,22],[-7,-22,22],[-6,-22,22],[-5,-21,21],[-4,-20,20],[-3,-18,18],[-2,-16,16],[-1,-15,15],[0,-13,13],[1,-11,11],[2,-9,10],[3,-8,8],[4,-6,6],[5,-4,5],[6,-3,3],[7,-1,1]], null) },
    e: { obj: "ponte_m1_e", ...P([-166, -95], [-31, -111], [135, -16],
      [[-18,-8,-4],[-17,-16,-4],[-16,-22,-7,-6,-3],[-15,-22,-14,-13,-12,-10,-8,-7,-3],[-14,-22,-19,-17,-16,-14,-2],[-13,-22,-1],[-12,-22,1],[-11,-22,3],[-10,-22,5],[-9,-22,7],[-8,-22,8],[-7,-22,10],[-6,-22,12,14,17],[-5,-21,17],[-4,-19,18],[-3,-18,18],[-2,-16,16],[-1,-14,15],[0,-13,13],[1,-11,11],[2,-9,10],[3,-8,8],[4,-6,6],[5,-4,5],[6,-2,3],[7,-1,2]], "TR") },
  },
  // [§9.247] il secondo angolo, 30 gradi piu' ripido (disegni da un foglio
  // diviso, §9.246): stessi pezzi, stesse regole
  m1b: {
    item: "ponte_m1",
    joins: { sc: [51.1, -160.7], cc: [61.6, -136.3], ce: [58.3, -134.3] }, // §9.248
    s: { obj: "ponte_m1b_s", ...P([-225, -30], [-175, -192], [34, -160],
      [[-28,-23,-22],[-27,-23,-22],[-26,-24,-22],[-25,-24,-22],[-24,-24,-16],[-23,-25,-10,5,7],[-22,-25,-3,5,7],[-21,-25,4,5,7],[-20,-25,7],[-19,-26,7],[-18,-26,7],[-17,-26,7],[-16,-27,7],[-15,-27,10],[-14,-27,9],[-13,-27,9],[-12,-28,8],[-11,-28,8],[-10,-28,7],[-9,-29,6],[-8,-29,6],[-7,-30,5],[-6,-29,5],[-5,-29,4],[-4,-28,3],[-3,-22,3],[-2,-16,2],[-1,-10,2],[0,-4,1]], "LB") },
    c: { obj: "ponte_m1b_c", ...P([-228, -33], [-173, -168], [44, -135],
      [[-25,-22,-20],[-24,-22,-20],[-23,-23,-21],[-22,-23,-21],[-21,-23,-15],[-20,-24,-8,7,8],[-19,-24,-2,6,8],[-18,-25,4,6,7],[-17,-25,8],[-16,-26,8],[-15,-26,8],[-14,-27,8],[-13,-27,8],[-12,-27,12],[-11,-28,11],[-10,-28,11],[-9,-29,10],[-8,-29,10],[-7,-30,10],[-6,-30,9],[-5,-30,9],[-4,-30,8],[-3,-30,8],[-2,-30,7],[-1,-30,7],[0,-30,6],[1,-30,6],[2,-30,5],[3,-28,5],[4,-22,4],[5,-16,3],[6,-10,2],[7,-4,0]], null) },
    e: { obj: "ponte_m1b_e", ...P([-226, -33], [-173, -80], [24, -48],
      [[-14,-23,-21],[-13,-24,-21],[-12,-25,-21],[-11,-26,-21],[-10,-27,-16],[-9,-28,-10,5,7],[-8,-30,-2,4,7],[-7,-29,8],[-6,-29,8],[-5,-29,7],[-4,-29,7],[-3,-29,7],[-2,-29,7],[-1,-29,6],[0,-29,6],[1,-29,6],[2,-29,5],[3,-27,5],[4,-20,5],[5,-14,3],[6,-8,2],[7,-2,1]], "TR") },
  },
  m1c: { // §9.249: terzo angolo (da sopra verso chi guarda, ripido)
    item: "ponte_m1",
    joins: { sc: [34.2, 54.4], cc: [57.4, 134.2], ce: [54.8, 135] },
    s: { obj: "ponte_m1c_s", ...P([202, -27.5], [252, 21], [22, 55],
      [[-7,25,26],[-6,25,27],[-5,25,28],[-4,24,29],[-3,16,30],[-2,-4,-2,10,31],[-1,-4,-1,3,32],[0,-4,32],[1,-4,32],[2,-3,33],[3,-3,33],[4,-2,34],[5,-2,35],[6,-2,36],[7,-1,35],[8,0,34],[9,0,32],[10,0,28],[11,1,22],[12,1,16],[13,1,10],[14,2,4]], "LB") },
    c: { obj: "ponte_m1c_c", ...P([215, -31.5], [272.5, 98.5], [45, 133.5],
      [[-8,26,27],[-7,26,28],[-6,26,28],[-5,26,29],[-4,19,29],[-3,-3,-1,13,30],[-2,-3,0,6,30],[-1,-2,0,1,31],[0,-2,31],[1,-3,32],[2,-3,32],[3,-3,33],[4,-3,33],[5,-3,34],[6,-3,34],[7,-3,35],[8,-3,35],[9,-2,36],[10,0,36],[11,1,37],[12,1,37],[13,1,38],[14,2,38],[15,2,38],[16,2,39],[17,2,38],[18,3,37],[19,3,35],[20,3,31],[21,3,25],[22,4,18],[23,5,12],[24,5,7]], null) },
    e: { obj: "ponte_m1c_e", ...P([210, -31.5], [257.5, 128.5], [40, 161],
      [[-8,26,28],[-7,26,28],[-6,26,28],[-5,26,29],[-4,19,29],[-3,-2,0,12,29],[-2,-3,0,6,29],[-1,-3,30],[0,-3,32],[1,-2,32],[2,-2,32],[3,-2,32],[4,-2,33],[5,-2,33],[6,-2,33],[7,-3,33],[8,-2,33],[9,-1,34],[10,-1,34],[11,0,34],[12,0,34],[13,0,35],[14,0,35],[15,1,35],[16,2,32],[17,2,26],[18,3,20],[19,3,14],[20,4,7],[21,4,5]], "TR") },
  },
  m1d: { // §9.249: quarto angolo (in giu' a destra)
    item: "ponte_m1",
    joins: { sc: [137.5, 34.1], cc: [168.4, 98.4], ce: [151.8, 100.4] },
    s: { obj: "ponte_m1d_s", ...P([162.8, -75], [296.5, -61.5], [128, 17.5],
      [[-13,20,23],[-12,20,30],[-11,20,22,24,37],[-10,20,26,27,29,31,38],[-9,18,33,36,38],[-8,16,38],[-7,14,38],[-6,12,38],[-5,11,38],[-4,9,40],[-3,7,41],[-2,5,40],[-1,-1,2,4,38],[0,-1,37],[1,-1,35],[2,-1,33],[3,0,32],[4,2,30],[5,4,28],[6,5,27],[7,6,25],[8,10,23],[9,12,21],[10,13,20],[11,13,18],[12,14,16]], "LB") },
    c: { obj: "ponte_m1d_c", ...P([152.5, -91], [315.8, 8], [152.5, 101.5],
      [[-15,18,20],[-14,18,21],[-13,19,23],[-12,18,19,20,25],[-11,17,26],[-10,15,22,24,28],[-9,13,30],[-8,12,26,27,31],[-7,10,33],[-6,8,30,31,35],[-5,7,36],[-4,5,33,34,38],[-3,-3,-1,3,40],[-2,-3,0,2,37,38,41],[-1,-2,41],[0,-3,41],[1,-3,41],[2,-3,41],[3,-3,41],[4,-3,43],[5,-3,44],[6,-3,43],[7,-3,41],[8,-3,40],[9,-2,38],[10,2,37],[11,5,35],[12,7,33],[13,9,32],[14,11,30],[15,12,28],[16,13,26],[17,14,25],[18,14,23],[19,16,21],[20,18,20]], null) },
    e: { obj: "ponte_m1d_e", ...P([166, -85.5], [291.5, 45.5], [133.8, 142],
      [[-15,20,22],[-14,20,22],[-13,20,23],[-12,20,24],[-11,19,25],[-10,17,26],[-9,15,27],[-8,13,28],[-7,12,29],[-6,10,30],[-5,8,31],[-4,6,32],[-3,-1,0,4,33],[-2,-1,1,3,34],[-1,-1,35],[0,-1,36],[1,-1,37],[2,-1,38],[3,-1,38],[4,-1,39],[5,-1,38],[6,-1,36],[7,-1,34],[8,-1,33],[9,2,31],[10,4,29],[11,6,28],[12,7,26],[13,7,24],[14,10,23],[15,11,21],[16,13,19],[17,14,18],[18,16,17]], "TR") },
  },
  m1e: { // §9.249: quinto angolo (quasi orizzontale, in giu')
    item: "ponte_m1",
    joins: { sc: [168, -20], cc: [230.7, 37.1], ce: [238.4, 39.4] },
    s: { obj: "ponte_m1e_s", ...P([50.5, -122], [225.5, -129.5], [170.5, -22],
      [[-20,27,29],[-19,21,29],[-18,15,26,28,29],[-17,9,20,22,23,26,30],[-16,6,14,16,18,19,30],[-15,6,8,11,30],[-14,6,30],[-13,6,29],[-12,5,29],[-11,5,29],[-10,4,29],[-9,4,29],[-8,3,28],[-7,3,28],[-6,2,27],[-5,2,27],[-4,1,26],[-3,1,26],[-2,0,26],[-1,0,25],[0,-2,25],[1,-2,24],[2,-2,24],[3,-2,23],[4,-1,23],[5,7,22],[6,16,22],[7,19,22],[8,19,20]], "LB") },
    c: { obj: "ponte_m1e_c", ...P([60, -110], [293.5, -71.5], [233.5, 41],
      [[-18,7,8],[-17,7,12],[-16,7,18],[-15,10,24],[-14,7,12,15,31],[-13,7,17,20,22,23,36],[-12,6,24,25,27,30,37],[-11,6,32,35,38],[-10,5,37],[-9,5,37],[-8,4,38],[-7,4,37],[-6,4,37],[-5,3,37],[-4,3,37],[-3,2,37],[-2,2,36],[-1,-1,36],[0,-1,35],[1,0,35],[2,0,34],[3,-1,34],[4,-1,34],[5,-1,33],[6,-1,33],[7,-1,32],[8,-1,32],[9,-1,31],[10,0,31],[11,13,31],[12,19,30],[13,22,30],[14,23,29],[15,28,29]], null) },
    e: { obj: "ponte_m1e_e", ...P([53, -106], [233, -25], [168, 107.5],
      [[-18,6,7],[-17,6,9],[-16,6,11],[-15,6,13],[-14,6,8,10,15],[-13,6,10,12,17],[-12,5,19],[-11,5,14,16,21],[-10,4,23],[-9,4,19,20,25],[-8,3,21,22,27],[-7,3,24,25,29],[-6,2,25,26,30],[-5,2,30],[-4,1,31],[-3,1,30],[-2,0,29],[-1,-2,29],[0,-2,28],[1,-2,28],[2,-2,27],[3,-2,27],[4,-2,26],[5,-2,26],[6,-1,25],[7,-1,25],[8,-1,25],[9,-1,24],[10,-1,24],[11,8,23],[12,10,23],[13,17,23]], "TR") },
  },
  m1f: { // §9.249: sesto angolo (quasi orizzontale, in su)
    item: "ponte_m1",
    joins: { sc: [180.3, -96.5], cc: [231.4, -34.2], ce: [234.3, -42.5] },
    s: { obj: "ponte_m1f_s", ...P([-57.5, -130.5], [120, -215.5], [172.5, -105.5],
      [[-31,14,16],[-30,12,16],[-29,10,16],[-28,8,12,14,16],[-27,6,10,12,16],[-26,4,16],[-25,2,6,8,17],[-24,0,4,6,17],[-23,-2,2,3,17],[-22,-4,0,2,18],[-21,-6,18],[-20,-8,-4,-3,19],[-19,-8,-6,-5,19],[-18,-8,20],[-17,-8,20],[-16,-8,21],[-15,-7,21],[-14,-7,24],[-13,-6,23],[-12,-6,23],[-11,-5,24],[-10,-5,24],[-9,-4,23],[-8,-4,23],[-7,-4,23],[-6,-3,23],[-5,-3,23],[-4,-2,23],[-3,-2,18,21,22],[-2,-1,13],[-1,-1,6],[0,0,1]], "LB") },
    c: { obj: "ponte_m1f_c", ...P([-59.5, -119.5], [173, -149.5], [225.5, -42],
      [[-23,19,22],[-22,13,22],[-21,7,22],[-20,0,14,15,17,20,22],[-19,-7,8,10,12,14,22],[-18,-8,2,5,23],[-17,-7,-2,0,23],[-16,-6,24],[-15,-8,24],[-14,-8,24],[-13,-8,25],[-12,-8,25],[-11,-8,26],[-10,-8,26],[-9,-8,27],[-8,-8,27],[-7,-7,28],[-6,-7,30],[-5,-6,30],[-4,-6,30],[-3,-5,30],[-2,-5,30],[-1,-5,30],[0,-4,30],[1,-4,30],[2,-3,30],[3,-3,30],[4,-2,30],[5,-2,26],[6,-1,15],[7,-1,10],[8,0,6],[9,2,3]], null) },
    e: { obj: "ponte_m1f_e", ...P([-58.5, -102.5], [119, -80], [166.5, 20],
      [[-18,-8,-7],[-17,-8,-3],[-16,-8,2],[-15,-8,-6,-4,9],[-14,-8,-4,-2,-1,2,14],[-13,-8,2,3,5,8,16],[-12,-8,10,14,16],[-11,-8,16],[-10,-8,16],[-9,-8,16],[-8,-8,17],[-7,-8,17],[-6,-8,18],[-5,-7,18],[-4,-7,19],[-3,-6,19],[-2,-6,20],[-1,-5,20],[0,-5,20],[1,-4,21],[2,-4,21],[3,-4,23],[4,-3,24],[5,-3,24],[6,-2,24],[7,-2,22],[8,-1,15],[9,-1,6],[10,1,2]], "TR") },
  },
  m2: { // §9.250: stile 2 (pietra), primo angolo (in su a destra)
    item: "ponte_m2", edge: STONE,
    joins: { sc: [71.6, -79.8], cc: [55.4, -29.4], ce: [55.1, -29.5] },
    s: { obj: "ponte_m2_s", ...P([-118, -68], [-41, -145], [74, -76],
      [[-21,-6,-5],[-20,-8,-4],[-19,-8,-4],[-18,-9,-3],[-17,-10,-2],[-16,-11,0],[-15,-12,2],[-14,-13,3],[-13,-14,5],[-12,-15,7],[-11,-16,8,10,12],[-10,-16,12],[-9,-16,12],[-8,-14,12],[-7,-12,12,13,14],[-6,-10,14],[-5,-9,13],[-4,-7,11],[-3,-5,9],[-2,-3,8],[-1,-1,6],[0,0,4],[1,1,3]], "LB") },
    c: { obj: "ponte_m2_c", ...P([-112, -65], [-59, -97], [55, -31],
      [[-15,-9,-7],[-14,-10,-7],[-13,-12,-7],[-12,-14,-6],[-11,-16,-4],[-10,-15,-2],[-9,-15,-1],[-8,-16,1],[-7,-16,3],[-6,-16,4],[-5,-16,6,8,10],[-4,-16,10],[-3,-14,10],[-2,-12,10],[-1,-10,10],[0,-9,11],[1,-7,10],[2,-5,9],[3,-4,7,8,9],[4,-2,5],[5,0,4],[6,1,3]], null) },
    e: { obj: "ponte_m2_e", ...P([-118, -69], [-29, -79], [85, -11],
      [[-13,-7,-4],[-12,-13,-3],[-11,-15,-3],[-10,-15,-2],[-9,-15,0],[-8,-15,1],[-7,-15,3],[-6,-15,4],[-5,-15,6],[-4,-13,8],[-3,-12,13],[-2,-10,14],[-1,-8,14],[0,-6,13],[1,-5,12],[2,-3,10],[3,-1,8],[4,1,6],[5,2,4]], "TR") },
  },
  m2b: { // §9.250: stile 2 (pietra), secondo angolo (in su, ripido)
    item: "ponte_m2", edge: STONE,
    joins: { sc: [30.3, -92.1], cc: [20.8, -41.7], ce: [18.9, -40.8] },
    s: { obj: "ponte_m2b_s", ...P([-173, -26], [-145, -120], [24, -93],
      [[-17,-19,-18],[-16,-20,-18],[-15,-20,-13],[-14,-21,-7,4,5],[-13,-21,-1,3,5],[-12,-21,5],[-11,-21,5],[-10,-22,5],[-9,-22,7],[-8,-22,6],[-7,-23,6],[-6,-23,5],[-5,-23,5],[-4,-23,4],[-3,-19,3],[-2,-13,3],[-1,-6,2],[0,0,2]], "LB") },
    c: { obj: "ponte_m2b_c", ...P([-173, -27], [-156, -70], [17, -42],
      [[-11,-21,-19],[-10,-21,-19],[-9,-22,-16],[-8,-22,-10],[-7,-23,-4,2,4],[-6,-23,4],[-5,-23,5],[-4,-23,4],[-3,-24,6],[-2,-24,5],[-1,-24,5],[0,-24,4],[1,-24,4],[2,-19,3],[3,-13,3],[4,-7,1],[5,-2,2]], null) },
    e: { obj: "ponte_m2b_e", ...P([-174, -28], [-146, -62], [22, -35],
      [[-10,-20,-18],[-9,-21,-18],[-8,-22,-15],[-7,-23,-9],[-6,-23,-3,2,5],[-5,-23,5],[-4,-23,6],[-3,-23,5],[-2,-24,5],[-1,-24,4],[0,-24,4],[1,-17,4],[2,-10,3],[3,-4,2],[4,1,2]], "TR") },
  },
  m2c: { // §9.250: stile 2 (pietra), terzo angolo (in giu', ripido)
    item: "ponte_m2", edge: STONE,
    joins: { sc: [22.2, 33.9], cc: [19.4, 42.7], ce: [19.3, 42.7] },
    s: { obj: "ponte_m2c_s", ...P([157, -25], [192, 8], [33, 31],
      [[-6,20,21],[-5,20,22],[-4,19,23],[-3,14,24],[-2,-3,-1,8,25],[-1,-3,0,2,25],[0,-4,26],[1,-3,26],[2,-3,27],[3,-2,26],[4,-2,25],[5,-1,22],[6,0,15],[7,0,8],[8,0,2]], "LB") },
    c: { obj: "ponte_m2c_c", ...P([168, -27], [187, 16], [15, 43],
      [[-6,21,22],[-5,21,23],[-4,20,23],[-3,14,24],[-2,-2,0,7,24],[-1,-2,0,2,25],[0,-3,25],[1,-3,26],[2,-3,26],[3,-2,27],[4,-2,26],[5,-2,25],[6,0,25],[7,0,21],[8,0,15],[9,0,9],[10,0,3]], null) },
    e: { obj: "ponte_m2c_e", ...P([173, -27], [193, 66], [25, 92],
      [[-6,21,22],[-5,21,23],[-4,19,23],[-3,13,24],[-2,-2,0,7,24],[-1,-2,1,2,25],[0,-3,25],[1,-3,25],[2,-3,25],[3,-3,26],[4,-2,26],[5,-2,26],[6,-2,26],[7,-1,27],[8,-1,25],[9,0,20],[10,0,13],[11,1,5]], "TR") },
  },
  m2d: { // §9.250: stile 2 (pietra), quarto angolo (in giu' a destra)
    item: "ponte_m2", edge: STONE,
    joins: { sc: [78.0, 17.0], cc: [55.1, 30.7], ce: [51.5, 32.9] },
    s: { obj: "ponte_m2d_s", ...P([109, -62], [190, -50], [82, 14],
      [[-11,13,16],[-10,13,21,22,23],[-9,13,24],[-8,12,24],[-7,11,24],[-6,9,24],[-5,7,24],[-4,5,24],[-3,4,24],[-2,2,23],[-1,-3,22],[0,-3,20],[1,-3,18],[2,-3,16],[3,-2,15],[4,0,13],[5,2,11],[6,4,9],[7,5,7],[8,6,7]], "LB") },
    c: { obj: "ponte_m2d_c", ...P([114, -66], [166, -34], [52, 31],
      [[-11,14,15],[-10,14,17],[-9,14,19],[-8,12,21],[-7,11,22],[-6,9,22],[-5,7,22],[-4,5,22],[-3,4,22],[-2,2,22],[-1,-3,0,1,22],[0,-3,22],[1,-3,20],[2,-3,18],[3,-3,16],[4,-3,15],[5,-3,13],[6,-3,0,1,11],[7,2,9],[8,3,8],[9,3,6],[10,4,5]], null) },
    e: { obj: "ponte_m2d_e", ...P([116, -69], [193, 10], [76, 77],
      [[-11,14,16],[-10,14,17],[-9,14,18],[-8,12,19],[-7,10,20],[-6,9,21],[-5,7,22],[-4,5,23],[-3,4,24],[-2,2,25],[-1,-3,25],[0,-3,26],[1,-4,25],[2,-4,23],[3,-4,21],[4,-4,19],[5,-4,18],[6,-1,16],[7,0,14],[8,2,12],[9,3,10],[10,5,9],[11,7,8]], "TR") },
  },
  m2e: { // §9.250: stile 2 (pietra), quinto angolo (quasi orizzontale, in giu'; §9.251)
    item: "ponte_m2", edge: STONE,
    joins: { sc: [110.2, -18.1], cc: [73.6, 11.0], ce: [72.1, 16.2] },
    s: { obj: "ponte_m2e_s", ...P([39, -83], [150, -103], [109, -17],
      [[-16,16,18],[-15,12,19],[-14,7,19],[-13,4,19],[-12,5,19],[-11,4,19],[-10,4,19],[-9,4,19],[-8,3,18],[-7,3,18],[-6,2,17],[-5,2,17],[-4,1,16],[-3,1,16],[-2,0,15],[-1,0,15],[0,-2,14],[1,-2,14],[2,-2,13],[3,0,13],[4,7,13],[5,11,13]], "LB") },
    c: { obj: "ponte_m2e_c", ...P([40, -86], [114, -73], [73, 12],
      [[-14,5,7],[-13,5,12],[-12,5,15],[-11,4,15],[-10,4,15],[-9,4,15],[-8,3,15],[-7,3,15],[-6,2,15],[-5,2,14],[-4,1,14],[-3,1,13],[-2,0,13],[-1,0,12],[0,-2,12],[1,-2,12],[2,-2,11],[3,-2,11],[4,-2,10],[5,-2,10],[6,-2,1,3,9],[7,-1,0,6,9],[8,6,9]], null) },
    e: { obj: "ponte_m2e_e", ...P([42, -92], [147, -40], [107, 46],
      [[-14,5,8],[-13,4,9],[-12,5,11],[-11,4,13],[-10,4,15],[-9,4,17],[-8,3,19],[-7,3,19],[-6,2,19],[-5,2,19],[-4,1,18],[-3,1,18],[-2,0,17],[-1,0,17],[0,-2,16],[1,-2,16],[2,-2,15],[3,-2,15],[4,-2,14],[5,-2,14],[6,-2,13],[7,4,13],[8,8,13]], "TR") },
  },
  m2f: { // §9.250: stile 2 (pietra), sesto angolo (quasi orizzontale, in su)
    item: "ponte_m2", edge: STONE,
    joins: { sc: [104.2, -52.2], cc: [72.6, -12.3], ce: [74.8, -7.6] },
    s: { obj: "ponte_m2f_s", ...P([-41, -89], [65, -136], [103, -49],
      [[-20,6,9],[-19,4,9],[-18,2,9],[-17,0,9],[-16,-2,9],[-15,-4,10],[-14,-6,10],[-13,-6,11],[-12,-6,11],[-11,-6,12],[-10,-5,12],[-9,-5,12],[-8,-4,13],[-7,-4,14],[-6,-3,15],[-5,-3,15],[-4,-2,15],[-3,-2,14],[-2,-1,14],[-1,-1,15],[0,0,15],[1,0,9],[2,0,4]], "LB") },
    c: { obj: "ponte_m2f_c", ...P([-39, -85], [36, -94], [72, -13],
      [[-15,0,5],[-14,-5,5],[-13,-6,5],[-12,-6,5],[-11,-6,5],[-10,-6,6],[-9,-6,6],[-8,-6,7],[-7,-6,7],[-6,-5,8],[-5,-5,8],[-4,-4,9],[-3,-4,9],[-2,-3,11],[-1,-3,11],[0,-2,11],[1,-2,10],[2,-2,10],[3,-1,10],[4,0,10],[5,0,4,8,11],[6,0,3],[7,1,3]], null) },
    e: { obj: "ponte_m2f_e", ...P([-39, -88], [66, -69], [103, 12],
      [[-15,-4,-3],[-14,-6,0],[-13,-6,5],[-12,-6,9],[-11,-6,9],[-10,-6,9],[-9,-6,9],[-8,-6,10],[-7,-5,10],[-6,-5,11],[-5,-4,11],[-4,-4,11],[-3,-3,12],[-2,-3,12],[-1,-2,13],[0,-2,13],[1,-1,15],[2,-1,15],[3,-1,16],[4,0,15],[5,0,10],[6,0,2]], "TR") },
  },
};
// i pezzi di tutti gli stili: oggetto -> pezzo
export const MOD_PIECES = new Map();
for (const S of Object.values(MOD_STYLES)) for (const k of ["s", "c", "e"]) { S[k].edge = S.edge || null; MOD_PIECES.set(S[k].obj, S[k]); }
export const MOD_ITEMS = [...new Set(Object.values(MOD_STYLES).map((S) => S.item))]; // (§9.247: piu' angoli per casella)
// la ringhiera di destra di ogni pezzo (rivers.js BRIDGE_RAILS)
export const MOD_RAILS = Object.fromEntries([...MOD_PIECES.keys()].map((o) => [o, o + "_bala"]));
// tutti i ponti con la balaustra a parte, e tutti quelli cotti nel suolo sopra i fiumi
export const ALL_RAILS = { ...BRIDGE_RAILS, ...MOD_RAILS };
export const BAKED_BRIDGES = [...PAINTED_BRIDGES, ...MOD_PIECES.keys()];

// la parte percorribile: il piano fra le due ringhiere (da BACK a FRONT
// della larghezza, dalla ringhiera di dietro a quella davanti); alle due
// estremita' a terra (ends: il lato L-B della rampa d'ingresso, T-R di
// quella d'uscita) un po' oltre, perche' tocchi il terreno
const BACK = 0.12, FRONT = 0.82, REACH = 20, JOIN = 12;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const unit = (v) => { const l = dhypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
function walkLocal(p) {
  const w = sub(p.B, p.L), go = unit(sub(p.T, p.L)), [bk, fr] = p.edge || [BACK, FRONT];
  let a = add(p.L, w, bk), b = add(p.T, w, bk), c = add(p.T, w, fr), d = add(p.L, w, fr);
  // (e alle giunture coi pezzi accanto JOIN px oltre: i disegni a mano non
  // combaciano al pixel, e fra i due piani restava una fessura con un pezzo
  // della parete del pezzo dietro, che chiudeva il passaggio)
  const back = p.ends === "LB" ? REACH : JOIN, front = p.ends === "TR" ? REACH : JOIN;
  a = add(a, go, -back); d = add(d, go, -back);
  b = add(b, go, front); c = add(c, go, front);
  return [a, b, c, d];
}
for (const p of MOD_PIECES.values()) p.walk = walkLocal(p);

const at = (i, q) => q.map(([x, y]) => [i.x + x, i.y + y]);
export const modWalk = (i) => at(i, MOD_PIECES.get(i.object).walk);
// le celle (8 px) della sagoma del pezzo i, nel mondo: f(x, y) col centro di ognuna
export function modShape(i, f) {
  for (const [ky, ...runs] of MOD_PIECES.get(i.object).cells) {
    for (let r = 0; r < runs.length; r += 2) for (let kx = runs[r]; kx < runs[r + 1]; kx++) f(i.x + (kx + 0.5) * 8, i.y + (ky + 0.5) * 8);
  }
}
export function modPieces(w) {
  const out = [];
  for (const o of MOD_PIECES.keys()) for (const i of w.all(o)) out.push(i);
  return out;
}

function inside(px, py, q) {
  let ins = false;
  for (let a = 0, b = q.length - 1; a < q.length; b = a++) {
    const [xa, ya] = q[a], [xb, yb] = q[b];
    if ((ya > py) !== (yb > py) && px < ((xb - xa) * (py - ya)) / (yb - ya) + xa) ins = !ins;
  }
  return ins;
}
// le celle (C px) dentro il poligono q: f(indice)
function cells(q, C, gw, gh, f) {
  const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
  for (let cy = Math.max(0, Math.floor(Math.min(...ys) / C)); cy <= Math.min(gh - 1, Math.floor(Math.max(...ys) / C)); cy++) {
    for (let cx = Math.max(0, Math.floor(Math.min(...xs) / C)); cx <= Math.min(gw - 1, Math.floor(Math.max(...xs) / C)); cx++) {
      if (inside((cx + 0.5) * C, (cy + 0.5) * C, q)) f(cy * gw + cx);
    }
  }
}
// rivers.js riverCells (w.clearWalk): niente acqua dove si cammina sui pezzi
export function clearWalk(w, grid, C, gw, gh) {
  for (const i of modPieces(w)) cells(modWalk(i), C, gw, gh, (k) => { grid[k] = 0; });
}
// L'ostacolo dei ponti modulari: le celle (8 px, come l'acqua) del disegno
// dei pezzi (la sagoma, non l'involucro convesso: quello sporgeva oltre le
// estremita' a terra e chiudeva le rampe) fuori dalla parte percorribile (di
// tutti i pezzi: dove un pezzo copre l'altro si cammina). Una volta, poi da
// w._modCells; null senza ponti.
export const MOD_CELL = 8;
export function modCells(w) {
  if (w._modCells !== undefined) return w._modCells;
  const list = modPieces(w);
  if (!list.length) return (w._modCells = null);
  const C = MOD_CELL, gw = Math.ceil(w.roomW / C), gh = Math.ceil(w.roomH / C), grid = new Uint8Array(gw * gh);
  for (const i of list) {
    modShape(i, (x, y) => {
      const cx = Math.floor(x / C), cy = Math.floor(y / C);
      if (cx >= 0 && cy >= 0 && cx < gw && cy < gh) grid[cy * gw + cx] = 1;
    });
  }
  for (const i of list) cells(modWalk(i), C, gw, gh, (k) => { grid[k] = 0; });
  return (w._modCells = { C, gw, gh, grid });
}

// ---------------------------------------------------------- l'editor

// [§9.245] Il ponte sul fiume dove si clicca: lungo la direzione del ponte
// (quella dei moduli), dal punto (x, y) avanti e indietro finche' c'e'
// acqua (wet(x, y), su tre righe parallele lungo la larghezza), poi la
// rampa d'ingresso con il piede a terra MARGIN px prima dell'acqua, quanti
// moduli servono perche' il piede della rampa d'uscita cada MARGIN px dopo,
// il tutto centrato sull'acqua. Senza acqua: un modulo, centrato sul punto.
// Restituisce le voci dei pezzi, da dietro in avanti (l'ordine in cui si
// disegnano nel suolo).
const MARGIN = 30, MAX_MODULES = 30, STEP = 6, SPAN = 2400; // (§9.250: i moduli di pietra sono corti)
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
export function modLayout(style, x, y, wet) {
  const S = MOD_STYLES[style], s = S.s, c = S.c, e = S.e;
  // [§9.248, segnalazione dell'autore: "ci sono dei gap tra un modulo e
  // l'altro"] di quanto si sposta l'origine da un pezzo al seguente: non dai
  // punti di mezzo dei bordi del piano (gli angoli presi a mano: le ringhiere
  // facevano uno scalino), ma da tools/23_ponti.py, coi due vincoli insieme:
  // il bordo d'attacco del piano (L-B, la linea nera) sul bordo d'uscita (T-R)
  // del pezzo prima, la ringhiera di destra sulla stessa retta di quella del
  // pezzo prima (le ringhiere sono piu' lunghe del piano: si sovrappongono)
  const jSC = S.joins.sc, jCC = S.joins.cc, jCE = S.joins.ce;
  const sLow = mid(s.L, s.B), eLow = mid(e.T, e.R);
  const tv = unit(jCC), wv = sub(c.B, c.L);
  // da piede a piede, con n moduli
  const span = (n) => { const v = add(add(add(jSC, jCC, n - 1), jCE), sub(eLow, sLow)); return v[0] * tv[0] + v[1] * tv[1]; };
  const wetAt = (t) => [-0.25, 0, 0.25].some((f) => wet(x + t * tv[0] + f * wv[0], y + t * tv[1] + f * wv[1]));
  // l'acqua piu' vicina al punto, poi fin dove arriva (buchi di un passo si saltano)
  let t0 = null;
  for (let d = 0; d <= SPAN && t0 === null; d += STEP) { if (wetAt(d)) t0 = d; else if (wetAt(-d)) t0 = -d; }
  // i pezzi con n moduli e il piede della rampa d'ingresso a `start`
  const place = (n, start) => {
    const foot = [x + start * tv[0], y + start * tv[1]], os = sub(foot, sLow), cs = [];
    let o = add(os, jSC);
    for (let k = 0; k < n; k++) { cs.push(o); o = add(o, jCC); }
    return { os, cs, oe: add(cs[cs.length - 1], jCE) };
  };
  // i bordi a terra delle due rampe (L-B dell'ingresso, T-R dell'uscita),
  // un po' fuori: asciutti?
  const dry = (L) => {
    const edge = (o, a, b, out) => [0, 0.25, 0.5, 0.75, 1].every((f) => {
      const p = add(add(o, add(a, sub(b, a), f)), tv, out);
      return !wet(p[0], p[1]);
    });
    return edge(L.os, s.L, s.B, -12) && edge(L.oe, e.T, e.R, 12);
  };
  let n = 1, start, cross = Infinity;
  if (t0 === null) start = -span(1) / 2;
  else {
    let ta = t0, tb = t0;
    while (ta - STEP > -SPAN && (wetAt(ta - STEP) || wetAt(ta - 2 * STEP))) ta -= STEP;
    while (tb + STEP < SPAN && (wetAt(tb + STEP) || wetAt(tb + 2 * STEP))) tb += STEP;
    const need = tb - ta + 2 * MARGIN;
    cross = (tb - ta) * dhypot(tv[0], tv[1] / ISO); // (§9.247: sul terreno, per confrontare gli angoli)
    while (n < MAX_MODULES && span(n) < need) n++;
    start = (ta + tb) / 2 - span(n) / 2;
    // (le rampe sono storte rispetto alla riva: finche' un'estremita' e'
    // nell'acqua, un modulo in piu')
    while (n < MAX_MODULES && !dry(place(n, start))) { n++; start = (ta + tb) / 2 - span(n) / 2; }
  }
  const { os, cs, oe } = place(n, start), out = [];
  const entry = (obj, p) => ({ object: obj, x: Math.round(p[0]), y: Math.round(p[1]), scale_x: 1, scale_y: 1, rotation: 0 });
  // ([§9.249] da dietro in avanti: se il ponte sale sullo schermo
  // l'uscita e' dietro, se scende e' davanti; nei disegni la parete di testa
  // che si vede e' quella dalla parte di chi guarda, e il pezzo accanto la copre)
  const seq = [entry(s.obj, os), ...cs.map((p) => entry(c.obj, p)), entry(e.obj, oe)];
  out.push(...(jCC[1] < 0 ? seq.reverse() : seq));
  out.cross = cross; out.n = n;
  return out;
}

// [§9.247] La casella `item` (piu' angoli dello stesso stile): l'angolo che
// passa il fiume nel tratto d'acqua piu' corto (misurato sul terreno),
// cioe' il piu' di traverso alla corrente; a pari tratto, meno moduli
export function modLayoutBest(item, x, y, wet) {
  let best = null;
  for (const [k, S] of Object.entries(MOD_STYLES)) {
    if (S.item !== item) continue;
    const L = modLayout(k, x, y, wet);
    if (!best || L.cross < best.cross - 1 || (Math.abs(L.cross - best.cross) <= 1 && L.n < best.n)) best = L;
  }
  return best || [];
}
