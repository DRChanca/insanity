// Mando flotante de un pulgar y botones (DESIGN «Espacio y entrada»).
// Primer puntero libre fuera de botones fija el origen; se captura su identificador. Los demás dedos
// (segundo dedo, palma) no mueven nada; sólo pueden pulsar botones. Se escucha en toda la ventana:
// en escritorio y tableta el lienzo es una columna y el pulgar puede empezar en el margen.
import { UI } from './config.js';
import { view, toLogical } from './view.js';
import { clamp } from './util.js';

export const joy = { id: null, active: false, ox: 0, oy: 0, x: 0, y: 0, dx: 0, dy: 0, mag: 0 };
let buttons = [];          // [{id, x, y, w, h}] centrados
const presses = new Map(); // pointerId → id del botón
const fired = [];
export let enabled = true;

export function setButtons(list) { buttons = list; }
export const pressedId = () => { for (const v of presses.values()) return v; return null; };
export function takeFired() { return fired.length ? fired.shift() : null; }
export function setEnabled(v) { if (enabled === v) return; enabled = v; if (!v) release(); }

// Zona de toque: el rectángulo dibujado, ampliado hasta 44 × 44 px CSS como mínimo.
function hit(p) {
  const min = 22 / view.k;
  let nearest = null, distance = Infinity;
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    const dx = Math.abs(p.x - b.x), dy = Math.abs(p.y - b.y);
    if (dx > Math.max(b.w / 2, min) || dy > Math.max(b.h / 2, min)) continue;
    if (dx <= b.w / 2 && dy <= b.h / 2) return b.id;
    if (dy < distance) { nearest = b.id; distance = dy; }
  }
  return nearest;
}

function update(p) {
  let dx = p.x - joy.ox, dy = p.y - joy.oy;
  const d = Math.hypot(dx, dy), m = UI.joy.ring;
  if (d > m) { dx *= m / d; dy *= m / d; }
  joy.x = joy.ox + dx; joy.y = joy.oy + dy;
  const len = Math.min(d, m);
  joy.mag = clamp((len - UI.joy.dead) / UI.joy.span, 0, 1);
  joy.dx = d > 0 ? dx / len : 0; joy.dy = d > 0 ? dy / len : 0;
}

export function release() { joy.id = null; joy.active = false; joy.mag = 0; joy.dx = joy.dy = 0; }
// Limpiar punteros en cambios de estado (salvo paseo → combate).
export function clearPointers() { release(); presses.clear(); fired.length = 0; }

// Gancho de gesto: se llama de forma síncrona dentro del gesto (desbloqueo de audio).
let onGesture = null;
export function setGestureHook(fn) { onGesture = fn; }

export function initInput(canvas) {
  // Los formularios de clasificación gestionan sus propios gestos y teclado.
  const outsideGame = e => e.target instanceof Element && e.target.closest('dialog, form, input, button, textarea, [role="dialog"], [contenteditable]');
  const opts = { passive: false };
  const capture = id => { try { canvas.setPointerCapture(id); } catch (_) { /* puntero ya liberado */ } };
  window.addEventListener('pointerdown', e => {
    if (outsideGame(e) || e.button > 0) return;                     // botón derecho o central del ratón
    if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
    if (e.cancelable) e.preventDefault();
    if (view.landscape) return;
    const p = toLogical(e.clientX, e.clientY), b = hit(p);
    if (b) { presses.set(e.pointerId, b); capture(e.pointerId); return; }
    if (!enabled || joy.id !== null) return;      // segundo dedo o palma: ignorar
    joy.id = e.pointerId; joy.active = true; joy.ox = p.x; joy.oy = p.y; update(p);
    capture(e.pointerId);
  }, opts);
  window.addEventListener('pointermove', e => {
    if (e.pointerId !== joy.id) return;
    if (e.cancelable) e.preventDefault();
    update(toLogical(e.clientX, e.clientY));
  }, opts);
  const end = (e, cancel) => {
    if (presses.has(e.pointerId)) {
      const id = presses.get(e.pointerId); presses.delete(e.pointerId);
      // Botones activados al soltar dentro si comenzaron dentro.
      if (!cancel && hit(toLogical(e.clientX, e.clientY)) === id) {
        if (onGesture) onGesture(id);
        fired.push(id);
      }
    }
    if (e.pointerId === joy.id) release();
  };
  window.addEventListener('pointerup', e => { if (!outsideGame(e) && e.cancelable) e.preventDefault(); end(e, false); }, opts);
  // Gesto del sistema (borde, barra de inicio, notificaciones), llamada o palma rechazada.
  window.addEventListener('pointercancel', e => end(e, true));
  canvas.addEventListener('lostpointercapture', e => end(e, true));
  window.addEventListener('blur', clearPointers);
  window.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || e.repeat || view.landscape || outsideGame(e)) return;
    const action = buttons.find(b => b.id === 'pause' || b.id === 'resume');
    if (!action) return;
    e.preventDefault();
    onGesture?.(action.id);
    fired.push(action.id);
  });
  // Sin desplazamiento, zum, doble toque, lupa, menú contextual ni selección.
  for (const t of ['contextmenu', 'selectstart', 'dragstart', 'gesturestart', 'gesturechange', 'dblclick'])
    document.addEventListener(t, e => { if (!outsideGame(e)) e.preventDefault(); }, opts);
  for (const t of ['touchstart', 'touchmove'])
    document.addEventListener(t, e => { if (!outsideGame(e) && e.cancelable) e.preventDefault(); }, opts);
}

export { view };
