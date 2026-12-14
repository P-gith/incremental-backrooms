import { CONFIG } from './config';
import type { GameState } from './state';

// ---- Fórmulas ----

export function costoVagabundo(s: GameState): number {
  return Math.floor(CONFIG.vagabundo.costoBase * CONFIG.vagabundo.crecimiento ** s.vagabundos);
}

export function costoZapatos(s: GameState): number {
  return Math.floor(CONFIG.zapatos.costoBase * CONFIG.zapatos.crecimiento ** s.zapatos);
}

export function pasosPorClic(s: GameState): number {
  return 1 + s.zapatos * CONFIG.zapatos.bonusPorNivel;
}

/** Multiplicador por cordura: en pánico todo rinde la mitad */
export function multCordura(s: GameState): number {
  return s.cordura <= CONFIG.cordura.umbralPanico ? 0.5 : 1;
}

export function pasosPorSegundo(s: GameState): number {
  return s.vagabundos * CONFIG.vagabundo.pps * multCordura(s);
}

export function drenajeCordura(s: GameState): number {
  return CONFIG.cordura.drenajeBase + s.vagabundos * CONFIG.cordura.drenajePorVagabundo;
}

// ---- Acciones ----

function ganarPasos(s: GameState, n: number): void {
  s.pasos += n;
  s.pasosTotales += n;
}

/** Devuelve true si encontró agua en este clic */
export function caminar(s: GameState): boolean {
  s.clics++;
  ganarPasos(s, pasosPorClic(s) * multCordura(s));
  if (Math.random() < CONFIG.agua.probPorClic) {
    s.agua++;
    return true;
  }
  return false;
}

export function beberAgua(s: GameState): boolean {
  if (s.agua < 1 || s.cordura >= CONFIG.cordura.max) return false;
  s.agua--;
  s.cordura = Math.min(CONFIG.cordura.max, s.cordura + CONFIG.agua.curacion);
  return true;
}

export function comprarVagabundo(s: GameState): boolean {
  const c = costoVagabundo(s);
  if (s.pasos < c) return false;
  s.pasos -= c;
  s.vagabundos++;
  return true;
}

export function comprarZapatos(s: GameState): boolean {
  const c = costoZapatos(s);
  if (s.pasos < c) return false;
  s.pasos -= c;
  s.zapatos++;
  return true;
}

// ---- Tiempo ----

/** Avanza la simulación dt segundos */
export function tick(s: GameState, dt: number): void {
  ganarPasos(s, pasosPorSegundo(s) * dt);
  s.cordura = Math.max(0, s.cordura - drenajeCordura(s) * dt);

  // Los vagabundos encuentran agua de forma acumulativa (fracciones)
  s.agua += s.vagabundos * CONFIG.agua.porVagabundoPorSeg * dt;
}

/** Simula el tiempo fuera y devuelve los pasos ganados */
export function progresoOffline(s: GameState): { segundos: number; pasos: number } {
  const ahora = Date.now();
  const segundos = Math.min(
    (ahora - s.ultimoGuardado) / 1000,
    CONFIG.maxOfflineHours * 3600,
  );
  if (segundos < 30) return { segundos: 0, pasos: 0 };
  const antes = s.pasosTotales;
  // En trozos para que la cordura afecte a la producción correctamente
  let restante = segundos;
  while (restante > 0) {
    const paso = Math.min(10, restante);
    tick(s, paso);
    restante -= paso;
  }
  return { segundos, pasos: s.pasosTotales - antes };
}
