import { CONFIG } from './config';

export interface GameState {
  version: number;
  pasos: number;
  pasosTotales: number;
  cordura: number;
  agua: number;
  vagabundos: number;
  zapatos: number;
  clics: number;
  /** ids de mensajes/notas ya mostrados */
  vistos: string[];
  ultimoGuardado: number;
}

export const SAVE_VERSION = 1;

export function nuevoEstado(): GameState {
  return {
    version: SAVE_VERSION,
    pasos: 0,
    pasosTotales: 0,
    cordura: CONFIG.cordura.max,
    agua: 0,
    vagabundos: 0,
    zapatos: 0,
    clics: 0,
    vistos: [],
    ultimoGuardado: Date.now(),
  };
}
