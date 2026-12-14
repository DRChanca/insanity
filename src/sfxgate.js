// Puerta de sonido del combate (DESIGN «Ampliación 2»). Con la horda, decenas de figuras repiten las mismas
// presencias (pasos del Trono, aleteos, altas): cada llamada crea nodos de Web Audio aunque el reparto de
// voces la descarte después. Aquí se limita la cadencia por nombre antes de llegar al motor, y toda llamada
// es defensiva: un nombre que el audio todavía no define, o un fallo del motor, no rompe la partida.
// Los nombres nuevos del combate están en docs/HOOKS.md («Combate → audio»).
import * as SFX from './audio/sfx.js';

// Separación mínima en segundos entre dos disparos del mismo nombre.
const GAP = {
  alta_A: 0.14, alta_B: 0.14, alta_C: 0.2, alta_D: 0.2, c_paso: 0.16, c_tanido: 0.3, d_aleteo: 0.18, d_chillido: 0.12,
  b_aviso: 0.08, b_carrera: 0.1, b_descanso: 0.18, resbalon: 0.12, policia_alta: 0.12, puerta: 0.08,
  botin_marca: 0.5, botin_suelta: 0.08, botin_aviso: 0.35, botin_caduca: 0.15,
  poder_acometida: 0.15, poder_aura: 0.22, poder_lanza: 0.09, poder_espejo: 0.06,
  bestial_matanza_salto: 0.04, bestial_matanza_golpe: 0.04,
  horda_marcha: 0.4, horda_estampida: 0.4, horda_corro: 0.4,
  multikill: 0.09, racha_hito: 0.45, botin_iman: 0.14, botin_fin_iman: 0.2, botin_nova: 0.25,
  infierno_viento: 0.35, infierno_granizo: 0.08, infierno_roca: 0.18,
  infierno_fuego: 0.16, infierno_geiser: 0.2, infierno_hielo: 0.14,
  inferno_granizo: 0.08, inferno_canto: 0.18, inferno_fire: 0.16,
  inferno_styx: 0.2, inferno_phlegethon: 0.2, inferno_latigo: 0.16,
  boss_entra: 1.0, boss_aviso: 0.18, boss_ataque: 0.1, boss_golpe: 0.065,
  boss_rafaga: 0.1, boss_rayo: 0.12, boss_embestida: 0.14, boss_fisura: 0.14,
  boss_fase: 0.8, boss_muerte: 1.5, victoria: 1.5,
};
const last = new Map();
const clock = () => (typeof performance !== 'undefined' ? performance.now() / 1000 : Date.now() / 1000);

export function resetGate() { last.clear(); }

export function sfx(name, o) {
  const g = GAP[name];
  if (g) { const t = clock(); if (t - (last.get(name) ?? -9) < g) return null; last.set(name, t); }
  try { return SFX.snd ? SFX.snd(name, o) : null; } catch (_) { return null; }
}
// Pila de bajas (AUDIO 4.2): una llamada por tanda, nunca una por baja.
export function killStack(stack, frenzy) { try { if (SFX.killStack) SFX.killStack(stack, frenzy); } catch (_) { /* el sonido nunca bloquea */ } }
// Mismo nombre que la entrada original, para sustituir la importación sin tocar el resto del módulo.
export const snd = sfx;
