export const rankingStyle = `
  #insanity-ranking {
    --paper: #f6f1e3;
    --ink: #0a1d66;
    --rule: #a7adc0;
    position: fixed;
    inset: var(--ranking-offset, 0) 0 auto;
    height: var(--ranking-visible, 100%);
    z-index: 3;
    color: var(--ink);
    font: 16px "Times New Roman", Times, Georgia, serif;
    pointer-events: none;
  }
  #insanity-ranking [hidden] { display: none !important; }
  #insanity-ranking .ranking-inline {
    position: absolute;
    top: var(--ranking-summary-y);
    left: 50%;
    transform: translateX(-50%);
    width: min(330px, var(--ranking-width));
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    pointer-events: auto;
  }
  #insanity-ranking[data-keyboard] .ranking-inline {
    top: auto;
    bottom: 8px;
    background: var(--paper);
    border: 3px double var(--ink);
    box-sizing: border-box;
    padding: 6px;
  }
  #insanity-ranking p.ranking-summary {
    box-sizing: border-box;
    max-width: 100%;
    margin: 0;
    padding: 2px 8px;
    border-block: 1px solid var(--ink);
    background: var(--paper);
    width: max-content;
    text-align: center;
    font: bold 11px/1.2 Arial, sans-serif;
  }
  #insanity-ranking .ranking-summary:empty { display: none; }
  #insanity-ranking .ranking-quick {
    display: flex;
    width: 100%;
    gap: 6px;
  }
  #insanity-ranking .ranking-quick .ranking-quick-save { color: var(--paper); background: var(--ink); padding: 0 12px; font-weight: bold; }
  #insanity-ranking p.ranking-quick-error {
    margin: 0;
    font: bold 11px/1.25 Arial, sans-serif;
    color: #8c1812;
    background: var(--paper);
    padding: 2px 6px;
  }
  #insanity-ranking .ranking-who-label { overflow-wrap: anywhere; }
  #insanity-ranking .ranking-who {
    max-width: 100%;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 8px;
    background: var(--paper);
    padding: 2px 8px;
    border: 1px solid var(--rule);
    font: italic 14px/1.2 "Times New Roman", Times, Georgia, serif;
  }
  #insanity-ranking .ranking-who-edit { padding: 0 8px; font: bold 11px Arial, sans-serif; }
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
  #insanity-ranking header {
    position: sticky;
    top: -10px;
    background: var(--paper);
    padding-block: 4px;
    display: flex; justify-content: space-between; align-items: center; gap: 8px; }
  #insanity-ranking button, #insanity-ranking input {
    box-sizing: border-box;
    min-height: 44px;
    border: 1px solid var(--ink);
    border-radius: 0;
    background: var(--paper);
    color: inherit;
    font: inherit;
  }
  #insanity-ranking button { min-width: 44px; cursor: pointer; padding: 0 8px; }
  #insanity-ranking button:disabled { opacity: .63; cursor: default; }
  #insanity-ranking button:focus-visible, #insanity-ranking input:focus-visible {
    outline: 2px solid var(--ink);
    outline-offset: -3px;
  }
  #insanity-ranking button[aria-pressed="true"], #insanity-ranking .ranking-save { color: var(--paper); background: var(--ink); }
  #insanity-ranking button[aria-pressed="true"]:focus-visible, #insanity-ranking .ranking-quick-save:focus-visible, #insanity-ranking .ranking-save:focus-visible { outline-color: var(--paper); }
  #insanity-ranking .ranking-tools { display: flex; flex-wrap: wrap; gap: 8px; }
  #insanity-ranking p { margin: 8px 0; }
  #insanity-ranking .ranking-field { display: flex; gap: 6px; margin-top: 5px; }
  #insanity-ranking input { flex: 1; min-width: 0; padding: 0 5px; -webkit-user-select: text; user-select: text; }
  #insanity-ranking .ranking-periods {
    margin-top: 10px;
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    gap: 4px;
  }
  #insanity-ranking table { margin-top: 6px; border-collapse: collapse; width: 100%; }
  #insanity-ranking th, #insanity-ranking td { padding: 5px; border-bottom: 1px solid var(--rule); text-align: left; }
  #insanity-ranking th { font: bold 11px Arial, sans-serif; text-transform: uppercase; }
  #insanity-ranking td:nth-child(2) { overflow-wrap: anywhere; }
  #insanity-ranking td:first-child { width: 2em; }
  #insanity-ranking td:last-child, #insanity-ranking th:last-child { text-align: right; font-variant-numeric: tabular-nums; }
  #insanity-ranking tr[data-me] { background: #e4e6eb; font-weight: bold; }
`;
