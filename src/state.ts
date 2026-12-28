import { CONFIG } from './config';

export type MejoraId = keyof typeof CONFIG.mejoras;
export const MEJORA_IDS = Object.keys(CONFIG.mejoras) as MejoraId[];

export interface GameState {
  version: number;
  /** ---- Se reinician con cada no-clip ---- */
  pasos: number;
  /** Pasos ganados en esta vuelta (sirven para calcular los fragmentos) */
  pasosTotales: number;
  cordura: number;
  agua: number;
  vagabundos: number;
  zapatos: number;
  /** Profundidad en el Nivel 3: cambios encontrados en esta vuelta */
  profundidad: number;

  /** ---- Permanentes ---- */
  /** Pasos de todas las vueltas */
  pasosHistoricos: number;
  clics: number;
  fragmentos: number;
  fragmentosTotales: number;
  noclips: number;
  /** Nivel en el que estás (0 = el vestíbulo). Se cambia cruzando la puerta. */
  nivel: number;
  /** Pasos dados desde que llegaste al nivel actual (sobreviven al No-clip) */
  pasosNivel: number;
  mejoras: Partial<Record<MejoraId, number>>;
  /** ids de mensajes/notas ya mostrados */
  vistos: string[];
  ultimoGuardado: number;
}

export const SAVE_VERSION = 2;

export function nuevoEstado(): GameState {
  return {
    version: SAVE_VERSION,
    pasos: 0,
    pasosTotales: 0,
    cordura: CONFIG.cordura.max,
    agua: 0,
    vagabundos: 0,
    zapatos: 0,
    profundidad: 0,
    pasosHistoricos: 0,
    clics: 0,
    fragmentos: 0,
    fragmentosTotales: 0,
    noclips: 0,
    nivel: 0,
    pasosNivel: 0,
    mejoras: {},
    vistos: [],
    ultimoGuardado: Date.now(),
  };
}
