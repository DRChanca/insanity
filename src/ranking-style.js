export const rankingStyle = `
  #insanity-ranking {
    --paper: #f6f1e3;
    --ink: #0a1d66;
    --rule: #a7adc0;
    position: fixed;
    inset: 0;
    z-index: 3;
    color: var(--ink);
    font: 16px "Times New Roman", Times, Georgia, serif;
    pointer-events: none;
  }
  #insanity-ranking [hidden] { display: none !important; }
  #insanity-ranking .ranking-summary {
    position: absolute;
    top: var(--ranking-summary-y);
    left: 50%;
    transform: translateX(-50%);
    max-width: calc(100vw - 24px);
    margin: 0;
    padding: 3px 8px;
    border-block: 1px solid var(--ink);
    background: var(--paper);
    width: max-content;
    text-align: center;
    font: bold 11px/1.3 Arial, sans-serif;
  }
  #insanity-ranking .ranking-sheet {
    box-sizing: border-box;
    position: absolute;
    top: max(8px, calc(env(safe-area-inset-top) + 6px));
    left: 50%;
    transform: translateX(-50%);
    width: min(390px, var(--ranking-width));
    max-height: var(--ranking-sheet-height);
    overflow: auto;
    overscroll-behavior: contain;
    padding: 10px 15px 13px;
    border: 3px double var(--ink);
    background: var(--paper);
    pointer-events: auto;
    touch-action: pan-y;
  }
  #insanity-ranking h2 { margin: 0; font: bold 25px/1.13 "Times New Roman", Times, Georgia, serif; }
  #insanity-ranking header { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
  #insanity-ranking button, #insanity-ranking input {
    box-sizing: border-box;
    min-height: 44px;
    border: 1px solid var(--ink);
    border-radius: 0;
    background: var(--paper);
    color: inherit;
    font: inherit;
  }
  #insanity-ranking button { cursor: pointer; padding: 0 8px; }
  #insanity-ranking button:disabled { opacity: .63; cursor: default; }
  #insanity-ranking button:focus-visible, #insanity-ranking input:focus-visible {
    outline: 2px solid var(--ink);
    outline-offset: -3px;
  }
  #insanity-ranking button[aria-pressed="true"], #insanity-ranking .ranking-save { color: var(--paper); background: var(--ink); }
  #insanity-ranking .ranking-save:focus-visible { outline-color: var(--paper); }
  #insanity-ranking .ranking-tools { display: flex; flex-wrap: wrap; gap: 8px; }
  #insanity-ranking p { margin: 8px 0; }
  #insanity-ranking .ranking-field { display: flex; gap: 6px; margin-top: 5px; }
  #insanity-ranking input { flex: 1; min-width: 0; padding: 0 5px; -webkit-user-select: text; user-select: text; }
  #insanity-ranking .ranking-periods {
    margin-top: 10px;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 4px;
  }
  #insanity-ranking table { margin-top: 6px; border-collapse: collapse; width: 100%; }
  #insanity-ranking th, #insanity-ranking td { padding: 5px; border-bottom: 1px solid var(--rule); text-align: left; }
  #insanity-ranking th { font: bold 11px Arial, sans-serif; text-transform: uppercase; }
  #insanity-ranking td:first-child { width: 2em; }
  #insanity-ranking td:last-child, #insanity-ranking th:last-child { text-align: right; font-variant-numeric: tabular-nums; }
  #insanity-ranking tr[data-me] { background: #e4e6eb; font-weight: bold; }
`;
