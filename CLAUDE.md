# Regole per le sessioni su questo repository

- **Versione a ogni nuova PR.** La versione in basso a sinistra nella
  schermata principale (`VERSION` in `game/src/menu.js`) e' `0.AANN`: `AA`
  l'anno (26 per il 2026), `NN` un progressivo a due cifre. A ogni nuova PR
  si alza il progressivo di 1 (0.2601 -> 0.2602 -> 0.2603), nella PR
  stessa, una volta sola anche se la PR ha piu' commit. Con l'anno nuovo il
  progressivo riparte da 01 (0.2701). (STUDIO.md §9.73)
- Il diario delle decisioni e delle verifiche e' `STUDIO.md` (una voce
  numerata per richiesta); convenzioni e struttura sono nel `README.md`.
- **Solo l'editor, non Tiled.** Le mappe e le funzioni nuove si fanno
  nell'editor del gioco; il kit di Tiled e i tool che lo usano (11, 12, 16)
  restano per le mappe gia' fatte ma non si estendono piu'. (STUDIO.md §9.270)
