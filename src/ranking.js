import { RANKING } from './ranking.config.js';
import { PROTOCOL, cleanName, nameProblem, runDigest } from './ranking-rules.js';
import { rankingStyle } from './ranking-style.js';
import { UI } from './config.js';
import { view } from './view.js';
import { loadName, saveName } from './storage.js';

const periods = { day: 'Hoy', week: 'Semana', all: 'Siempre' };
const fmt = new Intl.NumberFormat('es-ES');
const nameErrors = {
  short: 'Escribe al menos 3 caracteres.',
  long: 'El alias admite hasta 12 caracteres.',
  chars: 'Usa letras latinas, cifras, espacios, puntos, apóstrofos o guiones.',
  letter: 'El alias necesita al menos una letra.',
  banned: 'Elige otro alias.',
};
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
    if (!Array.isArray(board?.top)) throw new Error('Ranking incompleto');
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
      run.error = nameErrors[answer.detail] || 'Elige otro alias.';
      if (ui?.sheet.hidden) run.quickEditing = true;
      else run.editing = true;
    } else if (answer.reason === 'rate' || answer.reason === 'closed') {
      run.error = answer.reason === 'rate' ? 'Demasiados envíos. Inténtalo más tarde.' : 'Los envíos están en pausa.';
      run.retry = true;
    } else {
      run.error = 'Esta partida no se ha podido clasificar.';
    }
  } catch {
    run.error = 'No se pudo conectar con el ranking.';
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
        <input type="text" class="ranking-quick-input" placeholder="Pon tu nombre para el récord"
          autocomplete="nickname" autocapitalize="words" spellcheck="false" maxlength="24"
          aria-label="Nombre para el récord">
        <button type="submit" class="ranking-quick-save">Guardar</button>
      </form>
      <p class="ranking-quick-error" role="alert" hidden></p>
      <div class="ranking-who" hidden>
        <span class="ranking-who-label"></span>
        <button type="button" class="ranking-who-edit">Cambiar nombre</button>
      </div>
    </div>
    <section class="ranking-sheet" aria-labelledby="insanity-ranking-title" hidden>
      <header>
        <h2 id="insanity-ranking-title">Ranking global</h2>
        <button type="button" class="ranking-close">Cerrar</button>
      </header>
      <p class="ranking-send-status" role="status"></p>
      <div class="ranking-tools">
        <button type="button" class="ranking-edit" hidden>Cambiar alias</button>
        <button type="button" class="ranking-resend" hidden>Volver a enviar</button>
      </div>
      <form class="ranking-form" hidden>
        <label for="insanity-ranking-name">Alias público</label>
        <div class="ranking-field">
          <input id="insanity-ranking-name" type="text" autocomplete="nickname" autocapitalize="words"
            spellcheck="false" maxlength="24" aria-describedby="insanity-ranking-name-help">
          <button type="submit" class="ranking-save">Publicar</button>
        </div>
        <p id="insanity-ranking-name-help">De 3 a 12 caracteres. Tus próximas marcas se enviarán con este alias.</p>
      </form>
      <div class="ranking-periods" role="group" aria-label="Periodo">
        <button type="button" data-period="day">Hoy</button>
        <button type="button" data-period="week">Semana</button>
        <button type="button" data-period="all">Siempre</button>
      </div>
      <p class="ranking-board-status" role="status"></p>
      <button type="button" class="ranking-reload" hidden>Actualizar clasificación</button>
      <table aria-label="Clasificación" hidden>
        <thead><tr><th scope="col">Puesto</th><th scope="col">Alias</th><th scope="col">Puntos</th></tr></thead>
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
  const standing = row => `puesto ${fmt.format(row.rank)} de ${fmt.format(row.total)}`;
  const summary = today
    ? 'Hoy · Tu mejor marca · ' + standing(today)
    : leader ? `Hoy · ${leader.name} lidera con ${fmt.format(leader.score)} puntos` : '';
  const status = !configured ? 'Ranking no disponible.'
    : run.sending ? 'Enviando al ranking…'
    : run.error ? run.error
    : debug ? 'Modo de depuración · partida sin envío.'
    : run.score <= 0 ? 'La clasificación empieza a partir de 1 punto.'
    : run.saved?.improved?.day ? 'Nueva mejor marca de hoy.'
    : run.saved ? 'Partida registrada.'
    : 'Firma tu partida para clasificarte.';
  ui.summary.textContent = run.error || run.sending ? status : summary || status;
  ui.inline.hidden = !ui.sheet.hidden;
  if (!ui.inline.hidden) {
    const hasName = Boolean(profile?.name);
    const showQuick = !hasName || Boolean(run.quickEditing);
    ui.quickForm.hidden = !showQuick;
    ui.quickInput.disabled = ui.quickSave.disabled = Boolean(run.sending);
    ui.quickInput.placeholder = run.result?.newBest ? '¡Nuevo récord! Pon tu nombre' : 'Pon tu nombre para el récord';
    ui.quickSave.textContent = canSubmit(run) && !run.saved ? 'Publicar' : 'Guardar';
    ui.quickError.hidden = !showQuick || !run.error;
    ui.quickError.textContent = showQuick && run.error ? run.error : '';
    ui.who.hidden = showQuick;
    if (!showQuick) ui.whoLabel.textContent = 'Récord a nombre de ' + profile.name;
  }
  if (ui.sheet.hidden) return;
  ui.sendStatus.textContent = status;
  ui.form.hidden = !run.editing;
  ui.input.disabled = ui.save.disabled = run.sending;
  ui.save.textContent = canSubmit(run) && !run.saved ? 'Publicar' : 'Guardar';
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
    : entry?.failed ? 'No se pudo cargar la clasificación.'
    : board ? 'Aún no hay marcas en este periodo.' : 'Cargando clasificación…';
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
  if (board?.me) ui.me.textContent = `${periods[run.period]} · Tu mejor marca · ${standing(board.me)} · ${fmt.format(board.me.score)} puntos`;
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
  const size = [view.cssW, view.cssH, view.T, view.B].join('/');
  if (size !== ui.size) {
    const retryTop = view.cssH - (view.B + UI.primary.dy + UI.primary.h / 2) * view.k;
    const panelTop = Math.max(8, view.T * view.k + 6);
    ui.root.style.setProperty('--ranking-width', Math.max(200, view.cssW - 16) + 'px');
    ui.root.style.setProperty('--ranking-sheet-height', Math.max(108, Math.min(view.cssH * 0.67, retryTop - panelTop - 8)) + 'px');
    ui.root.style.setProperty('--ranking-summary-y', Math.round(view.cssH * 0.60) + 5 + 'px');
    ui.size = size;
  }
}
