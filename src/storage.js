// localStorage con reserva en memoria durante la sesión si el almacenamiento falla.
import { KEYS } from './config.js';

const mem = new Map();

function get(key) {
  if (mem.has(key)) return mem.get(key);
  try { return window.localStorage.getItem(key); } catch (e) { return null; }
}
function set(key, value) {
  mem.set(key, String(value));
  try { window.localStorage.setItem(key, String(value)); } catch (e) { /* queda en memoria */ }
}

// Máximo entero decimal; inválido equivale a cero.
export function loadBest() {
  const v = get(KEYS.best);
  return v !== null && /^\d+$/.test(v) ? Number(v) : 0;
}
export function saveBest(n) {
  const v = Math.max(loadBest(), Math.floor(n));
  set(KEYS.best, String(v));
  return v;
}
export const introSeen = () => get(KEYS.intro) === '1';
export const markIntro = () => set(KEYS.intro, '1');
// '1' encendido, '0' apagado; ausente o inválido equivale a encendido.
export const loadAudioPref = () => get(KEYS.audio) !== '0';
export const saveAudioPref = on => set(KEYS.audio, on ? '1' : '0');
export const loadName = () => get(KEYS.name) || '';
export const saveName = name => set(KEYS.name, name || '');
