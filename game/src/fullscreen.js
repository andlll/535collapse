// Schermo intero (Fase 4). L'API Fullscreen, col prefisso webkit per
// Safari. Ripiego: dove non e' permessa (iframe di un portale senza
// allowfullscreen, Safari su iPhone) il pulsante resta spento, e il gioco
// riempie comunque la finestra o la cornice del portale.
//
// [§9.307] La cornice (index.html, window.dvShell): ogni room e' una pagina
// nuova (location.search = ...), e il browser esce dallo schermo intero a
// ogni cambio di pagina. Percio' il gioco gira in un iframe a tutta pagina
// dentro una pagina che non cambia mai, e lo schermo intero si chiede per
// quella: le room cambiano dentro l'iframe e lo schermo intero resta.

// la cornice, se il gioco ci gira dentro (stessa origine: index.html)
function shell() {
  try { return window.parent !== window && window.parent.dvShell ? window.parent : null; } catch (e) { return null; }
}

const doc = () => (shell() || window).document;

export function fullscreenAvailable() {
  try { return !!(doc().fullscreenEnabled || doc().webkitFullscreenEnabled); } catch (e) { return false; }
}

export function isFullscreen() {
  try { return !!(doc().fullscreenElement || doc().webkitFullscreenElement); } catch (e) { return false; }
}

// Va chiamata subito dopo un clic (il browser chiede un gesto dell'utente;
// il gesto nell'iframe vale anche per la cornice)
export async function toggleFullscreen() {
  const d = doc(), el = d.documentElement;
  try {
    if (isFullscreen()) await (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    else await (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
    return true;
  } catch (e) {
    return false; // rifiutato (nessun gesto recente, permesso negato)
  }
}

// entrata e uscita dallo schermo intero (anche con Esc). Nella cornice
// l'evento lo inoltra lei all'iframe ("dvfullscreenchange"): un ascoltatore
// messo dall'iframe sul documento della cornice terrebbe in vita la pagina
// del gioco anche dopo il cambio di room.
export function onFullscreenChange(fn) {
  if (shell()) { window.addEventListener("dvfullscreenchange", fn); return; }
  for (const ev of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(ev, fn);
}

// [§9.307] l'indirizzo della pagina in cima segue quello del gioco (dopo un
// history.replaceState dell'iframe; i cambi di pagina li vede da se')
export function shellSync() {
  const s = shell();
  if (s) s.dvShell.sync();
}
