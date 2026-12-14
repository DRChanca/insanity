import { RANKING } from './ranking.config.js';
import { PROTOCOL, cleanName, nameProblem, runDigest } from './ranking-rules.js';
import { rankingStyle } from './ranking-style.js';
import { UI } from './config.js';
import { view } from './view.js';
import { loadName, saveName } from './storage.js';

const periods = { day: 'Hodie', week: 'Hebdomas', all: 'Semper' };
const fmt = new Intl.NumberFormat('es-ES');
const nameErrors = {
  short: 'Scribe saltem tres litteras.',
  long: 'Agnomen duodecim litteras non excedit.',
  chars: 'Litteris Latinis, numeris, spatiis, punctis, apostrophis aut lineolis utere.',
  letter: 'Agnomen saltem unam litteram requirit.',
  banned: 'Aliud agnomen elige.',
};
const invalidName = error => Object.values(nameErrors).includes(error);
const configured = Boolean(RANKING.url && RANKING.key);
const debug = new URLSearchParams(location.search).has('debug');
const storageKey = 'insanity.ranking.v1';
const uuidPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
let profile;
let active;
let measuredPlayer;
let peakHeat = 0;
let ui;

function uuid() {
  // getRandomValues también funciona en la prueba por Wi-Fi sin HTTPS.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

function getProfile() {
  if (!profile) {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch {}
    profile = uuidPattern.test(saved?.device) && typeof saved.name === 'string'
      ? saved
      : { device: uuid(), name: '' };
    if (!profile.name) {
      const localName = loadName();
      if (localName) profile.name = localName;
    }
    saveProfile();
  }
  return profile;
}

function saveProfile() {
  try { localStorage.setItem(storageKey, JSON.stringify(profile)); } catch {}
  saveName(profile?.name || '');
}

async function rpc(method, args, write = false) {
  const url = new URL('/rest/v1/rpc/' + method, RANKING.url);
  const headers = { apikey: RANKING.key };
  const signal = new AbortController();
  const timeout = setTimeout(() => signal.abort(), 5500);
  try {
    if (write) headers['Content-Type'] = 'application/json';
    else url.search = new URLSearchParams(args);
    const response = await fetch(url, {
      headers, signal: signal.signal, cache: 'no-store', credentials: 'omit',
      method: write ? 'POST' : 'GET', body: write ? JSON.stringify(args) : undefined,
    });
    if (!response.ok) throw new Error('RPC ' + response.status);
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

async function loadBoard(run, period, refresh = false) {
  if (!configured || (!refresh && run.boards[period])) return;
  const entry = run.boards[period] = {};
  render(run);
  try {
    const args = { p_period: period, p_limit: 20 };
    if (profile.name) args.p_device = profile.device;
    const board = await rpc('get_ranking', args);
    if (!Array.isArray(board?.top)) throw new Error('Ordo imperfectus');
    entry.data = board;
  } catch {
    entry.failed = true;
  }
  if (run.boards[period] === entry) render(run);
}

function canSubmit(run) {
  return configured && !debug && run.score > 0;
}

async function publish(run, name) {
  if (run.sending) return;
  run.sending = true;
  run.error = '';
  run.retry = false;
  run.pendingName = name;
  const submit = canSubmit(run) && !run.saved;
  render(run);
  try {
    let answer;
    if (submit) {
      const payload = { ...run.payload, name };
      payload.digest = runDigest(payload);
      answer = await rpc('submit_score', { run: payload }, true);
    } else {
      answer = await rpc('set_name', { p_device: profile.device, p_name: name }, true);
    }
    if (answer.ok) {
      profile.name = answer.name || name;
      saveProfile();
      run.editing = false;
      run.quickEditing = false;
      if (ui) {
        ui.input.value = profile.name;
        ui.quickInput.value = profile.name;
      }
      if (submit) {
        run.saved = answer;
        if (answer.ranks?.day) run.today = answer.ranks.day;
      }
      if (active === run) {
        loadBoard(run, 'day', true);
        if (run.period !== 'day') loadBoard(run, run.period, true);
      }
    } else if (answer.reason === 'name') {
      run.error = nameErrors[answer.detail] || 'Aliud agnomen elige.';
      if (ui?.sheet.hidden) run.quickEditing = true;
      else run.editing = true;
    } else if (answer.reason === 'rate' || answer.reason === 'closed') {
      run.error = answer.reason === 'rate' ? 'Nimis multa missa. Postea iterum tempta.' : 'Missiones intermissae sunt.';
      run.retry = true;
    } else {
      run.error = 'Haec certatio in ordinem referri non potuit.';
    }
  } catch {
    run.error = 'Cum ordine mundi coniungi non potuit.';
    run.retry = true;
  } finally {
    run.sending = false;
    render(run);
    if (active === run && !run.boards.day) loadBoard(run, 'day');
  }
}

function buildUI() {
  const style = document.createElement('style');
  style.textContent = rankingStyle;
  document.head.append(style);
  const root = document.createElement('div');
  root.id = 'insanity-ranking';
  root.innerHTML = `
    <div class="ranking-inline">
      <p class="ranking-summary" role="status"></p>
      <form class="ranking-quick" hidden>
        <input type="text" class="ranking-quick-input" placeholder="Nomen tuum apici inscribe"
          autocomplete="nickname" autocapitalize="words" spellcheck="false" maxlength="24"
          aria-label="Nomen apicis" aria-describedby="ranking-quick-error" enterkeyhint="done">
        <button type="submit" class="ranking-quick-save">Serva</button>
      </form>
      <p id="ranking-quick-error" class="ranking-quick-error" role="alert" hidden></p>
      <div class="ranking-who" hidden>
        <span class="ranking-who-label"></span>
        <button type="button" class="ranking-who-edit">Muta nomen</button>
      </div>
    </div>
    <section class="ranking-sheet" aria-labelledby="insanity-ranking-title" hidden>
      <header>
        <h2 id="insanity-ranking-title">Ordo mundi</h2>
        <button type="button" class="ranking-close">Claude</button>
      </header>
      <p id="ranking-send-status" class="ranking-send-status" role="status"></p>
      <div class="ranking-tools">
        <button type="button" class="ranking-edit" hidden>Muta agnomen</button>
        <button type="button" class="ranking-resend" hidden>Iterum mitte</button>
      </div>
      <form class="ranking-form" hidden>
        <label for="insanity-ranking-name">Agnomen publicum</label>
        <div class="ranking-field">
          <input id="insanity-ranking-name" type="text" autocomplete="nickname" autocapitalize="words"
            spellcheck="false" maxlength="24" enterkeyhint="done" aria-describedby="insanity-ranking-name-help ranking-send-status">
          <button type="submit" class="ranking-save">Publica</button>
        </div>
        <p id="insanity-ranking-name-help">A tribus ad duodecim litteras. Proximi apices hoc agnomine mittentur.</p>
      </form>
      <div class="ranking-periods" role="group" aria-label="Tempus">
        <button type="button" data-period="day">Hodie</button>
        <button type="button" data-period="week">Hebdomas</button>
        <button type="button" data-period="all">Semper</button>
      </div>
      <p class="ranking-board-status" role="status"></p>
      <button type="button" class="ranking-reload" hidden>Renova ordinem</button>
      <table aria-label="Ordo" hidden>
        <thead><tr><th scope="col">Locus</th><th scope="col">Agnomen</th><th scope="col">Puncta</th></tr></thead>
        <tbody></tbody>
      </table>
      <p class="ranking-me" hidden></p>
    </section>
  `;
  document.body.append(root);
  const find = name => root.querySelector('.ranking-' + name);
  const elements = {
    root, inline: find('inline'), summary: find('summary'),
    quickForm: find('quick'), quickInput: find('quick-input'), quickSave: find('quick-save'), quickError: find('quick-error'),
    who: find('who'), whoLabel: find('who-label'), quickEdit: find('who-edit'),
    sheet: find('sheet'), close: find('close'),
    sendStatus: find('send-status'), edit: find('edit'), resend: find('resend'), form: find('form'),
    input: root.querySelector('.ranking-form input'), save: find('save'),
    periods: [...root.querySelectorAll('[data-period]')], boardStatus: find('board-status'),
    reload: find('reload'), table: root.querySelector('table'), rows: root.querySelector('tbody'), me: find('me'),
  };
  // Los controles HTML necesitan sus gestos nativos antes de que los cancele el mando del lienzo.
  for (const target of [elements.sheet, elements.inline]) {
    for (const event of ['pointerdown', 'pointerup', 'pointermove', 'pointercancel', 'touchstart', 'touchmove',
      'contextmenu', 'selectstart', 'dragstart', 'gesturestart', 'gesturechange', 'dblclick']) {
      target.addEventListener(event, e => e.stopPropagation());
    }
  }
  for (const field of [elements.quickInput, elements.input]) {
    field.addEventListener('input', () => {
      if (!invalidName(active.error)) return;
      active.error = '';
      render(active);
    });
  }
  elements.quickEdit.addEventListener('click', () => {
    active.quickEditing = true;
    active.error = '';
    elements.quickInput.value = profile.name;
    render(active);
    elements.quickInput.focus();
  });
  elements.quickForm.addEventListener('submit', e => {
    e.preventDefault();
    const name = cleanName(elements.quickInput.value);
    const problem = nameProblem(name);
    if (problem) {
      active.error = nameErrors[problem];
      active.quickEditing = true;
      render(active);
      elements.quickInput.focus();
      return;
    }
    elements.quickInput.value = name;
    elements.input.value = name;
    if (configured && !debug) {
      publish(active, name);
    } else {
      getProfile().name = name;
      saveProfile();
      active.quickEditing = false;
      active.editing = false;
      active.error = '';
      render(active);
    }
  });
  elements.close.addEventListener('click', closeRanking);
  elements.sheet.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.stopPropagation(); closeRanking(); }
  });
  elements.periods.forEach(button => button.addEventListener('click', () => {
    active.period = button.dataset.period;
    render(active);
    loadBoard(active, active.period);
  }));
  elements.edit.addEventListener('click', () => {
    active.editing = true;
    elements.input.value = profile.name;
    render(active);
    elements.input.focus();
  });
  elements.form.addEventListener('submit', e => {
    e.preventDefault();
    const name = cleanName(elements.input.value);
    const problem = nameProblem(name);
    if (problem) {
      active.error = nameErrors[problem];
      render(active);
      elements.input.focus();
      return;
    }
    elements.input.value = name;
    publish(active, name);
  });
  elements.resend.addEventListener('click', () => publish(active, active.pendingName || profile.name));
  elements.reload.addEventListener('click', () => loadBoard(active, active.period, true));
  return elements;
}

function render(run) {
  if (active !== run) return;
  const dayBoard = run.boards.day?.data;
  const today = dayBoard ? dayBoard.me : run.today;
  const leader = dayBoard?.top[0];
  const standing = row => `locus ${fmt.format(row.rank)} ex ${fmt.format(row.total)}`;
  const summary = today
    ? 'Hodie · Apex tuus · ' + standing(today)
    : leader ? `Hodie · ${leader.name} ducit cum ${fmt.format(leader.score)} punctis` : '';
  const status = !configured ? 'Ordo mundi non praesto est.'
    : run.sending ? 'Ad ordinem mittitur…'
    : run.error ? run.error
    : debug ? 'Modus probationis · certatio non mittitur.'
    : run.score <= 0 ? 'Ordo ab uno puncto incipit.'
    : run.saved?.improved?.day ? 'Novus apex hodiernus.'
    : run.saved ? 'Certatio inscripta.'
    : 'Certationem tuam subscribe ut in ordinem referaris.';
  ui.summary.textContent = run.error || run.sending ? status : summary || status;
  ui.inline.hidden = !ui.sheet.hidden;
  if (!ui.inline.hidden) {
    const hasName = Boolean(profile?.name);
    const showQuick = !hasName || Boolean(run.quickEditing);
    ui.quickForm.hidden = !showQuick;
    ui.quickInput.disabled = ui.quickSave.disabled = Boolean(run.sending);
    ui.quickInput.placeholder = 'Nomen · 3–12 litterae';
    ui.quickSave.textContent = canSubmit(run) && !run.saved ? 'Publica' : 'Serva';
    ui.quickError.hidden = !showQuick || !run.error;
    ui.summary.hidden = !ui.quickError.hidden;
    ui.quickInput.setAttribute('aria-invalid', String(invalidName(run.error)));
    ui.quickError.textContent = showQuick && run.error ? run.error : '';
    ui.who.hidden = showQuick;
    if (!showQuick) ui.whoLabel.textContent = 'Apex nomine ' + profile.name;
  }
  if (ui.sheet.hidden) return;
  ui.sendStatus.textContent = status;
  ui.form.hidden = !run.editing;
  ui.input.disabled = ui.save.disabled = run.sending;
  ui.input.setAttribute('aria-invalid', String(invalidName(run.error)));
  ui.save.textContent = canSubmit(run) && !run.saved ? 'Publica' : 'Serva';
  ui.edit.hidden = !configured || debug || !profile.name || run.editing || run.sending;
  ui.resend.hidden = !run.retry || run.editing || run.sending;
  ui.periods.forEach(button => {
    button.disabled = !configured;
    button.setAttribute('aria-pressed', String(button.dataset.period === run.period));
  });
  const entry = run.boards[run.period];
  const board = entry?.data;
  ui.reload.hidden = !entry?.failed;
  ui.boardStatus.textContent = !configured || board?.top.length ? ''
    : entry?.failed ? 'Ordo onerari non potuit.'
    : board ? 'Nulli adhuc apices hoc tempore.' : 'Ordo oneratur…';
  ui.boardStatus.hidden = !ui.boardStatus.textContent;
  ui.table.hidden = !board?.top.length;
  if (ui.renderedBoard !== board) {
    ui.rows.replaceChildren();
    for (const item of board?.top || []) {
      const row = ui.rows.insertRow();
      if (item.me) row.dataset.me = '';
      row.insertCell().textContent = item.rank;
      row.insertCell().textContent = item.name;
      row.insertCell().textContent = fmt.format(item.score);
    }
    ui.renderedBoard = board;
  }
  ui.me.hidden = !board?.me;
  if (board?.me) ui.me.textContent = `${periods[run.period]} · Apex tuus · ${standing(board.me)} · ${fmt.format(board.me.score)} puncta`;
}

function closeRanking() {
  if (!ui || ui.sheet.hidden) return;
  ui.sheet.hidden = true;
  if (active) render(active);
  if (ui.returnFocus?.isConnected) ui.returnFocus.focus({ preventScroll: true });
  ui.returnFocus = null;
}

export function openRanking(app) {
  if (active?.app !== app || view.landscape || !ui.sheet.hidden) return;
  ui.returnFocus = document.activeElement;
  ui.sheet.hidden = false;
  ui.sheet.scrollTop = 0;
  render(active);
  ui.close.focus({ preventScroll: true });
  if (active.boards[active.period]?.failed) loadBoard(active, active.period, true);
}

export function updateRanking(app, world) {
  if (world.player !== measuredPlayer) {
    measuredPlayer = world.player;
    peakHeat = 0;
  }
  peakHeat = Math.max(peakHeat, world.level || 0);
  if (world.phase !== 'result' || !app.result) {
    if (active) {
      closeRanking();
      ui.root.hidden = true;
      active = null;
    }
    return;
  }

  if (active?.result !== app.result) {
    const result = app.result;
    const score = Math.floor(result.score);
    const run = { app, result, score, boards: {}, period: 'day' };
    const { device, name } = getProfile();
    if (configured) {
      run.editing = canSubmit(run) && !name;
      run.payload = {
        v: PROTOCOL, rid: uuid(), device, score, kills: result.kills, agents: result.agents,
        time_ms: Math.round(result.time * 1000), heat: peakHeat,
      };
      if (result.rooms?.rooms?.length) run.payload.rooms = result.rooms.rooms.length;
    }
    ui ??= buildUI();
    closeRanking();
    ui.input.value = name || '';
    ui.quickInput.value = name || '';
    active = run;
    render(run);
    if (canSubmit(run) && profile.name) publish(run, profile.name);
    else loadBoard(run, 'day');
  }
  if (ui.root.hidden !== view.landscape) ui.root.hidden = view.landscape;
  const vv = window.visualViewport;
  const visible = Math.round(vv?.height ?? view.cssH);
  const offset = Math.round(vv?.offsetTop ?? 0);
  const size = [view.cssW, view.cssH, view.T, view.B, visible, offset].join('/');
  if (size !== ui.size) {
    const retryTop = view.cssH - (view.B + UI.primary.dy + UI.primary.h / 2) * view.k;
    const panelTop = Math.max(8, view.T * view.k + 6);
    const keyboard = visible < view.cssH - 80;
    ui.root.toggleAttribute('data-keyboard', keyboard);
    ui.root.style.setProperty('--ranking-visible', visible + 'px');
    ui.root.style.setProperty('--ranking-offset', offset + 'px');
    ui.root.style.setProperty('--ranking-width', Math.max(200, view.cssW - 16) + 'px');
    const sheetBottom = keyboard ? visible - 8 : Math.min(view.cssH * 0.67 + panelTop, retryTop - 8);
    ui.root.style.setProperty('--ranking-sheet-height', Math.max(108, sheetBottom - panelTop) + 'px');
    if (keyboard && document.activeElement === ui.input) ui.input.scrollIntoView({ block: 'center' });
    ui.root.style.setProperty('--ranking-summary-y', Math.round(view.cssH * 0.60) + 5 + 'px');
    ui.size = size;
  }
}
