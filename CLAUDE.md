# Regole per le sessioni su questo repository

- **Versione a ogni nuova PR.** La versione in basso a sinistra nella
  schermata principale (`VERSION` in `game/src/menu.js`) e' `0.AANN`: `AA`
  l'anno (26 per il 2026), `NN` un progressivo a due cifre. A ogni nuova PR
  si alza il progressivo di 1 (0.2601 -> 0.2602 -> 0.2603), nella PR
  stessa, una volta sola anche se la PR ha piu' commit. Con l'anno nuovo il
  progressivo riparte da 01 (0.2701). (STUDIO.md §9.73)
- Il diario delle decisioni e delle verifiche e' `STUDIO.md` (una voce
  numerata per richiesta); convenzioni e struttura sono nel `README.md`.
- **Solo l'editor, niente Tiled.** Le mappe del gioco sono `mappe/*.dvmap`
  (si aprono e si salvano con l'editor del gioco); `node tools/24_dvmap.mjs
  --all` rifa' `scenari/`, che la CI controlla. Tiled e i suoi tool sono
  stati tolti: le funzioni nuove per le mappe vanno nell'editor.
  (STUDIO.md §9.270, §9.271)
