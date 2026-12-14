import type { AjustesAudio } from './audio';
import { CONFIG } from './config';
import { type GameState, nuevoEstado, SAVE_VERSION } from './state';

const KEY = 'backrooms-idle-save';

export function guardar(state: GameState): void {
  state.ultimoGuardado = Date.now();
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Almacenamiento no disponible (modo privado, iframe…): se juega sin guardar.
  }
}

export function cargar(): GameState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return nuevoEstado();
    const data = JSON.parse(raw) as Partial<GameState>;
    // Mezclamos con un estado nuevo para que los campos añadidos en versiones futuras existan.
    const s: GameState = { ...nuevoEstado(), ...data, version: SAVE_VERSION };
    // Partidas de la versión 1: todo lo caminado hasta ahora cuenta como histórico
    if (data.pasosHistoricos === undefined) s.pasosHistoricos = s.pasosTotales;
    return s;
  } catch {
    return nuevoEstado();
  }
}

export function borrar(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nada */
  }
}

// ---- Ajustes del jugador (aparte de la partida: sobreviven a "Borrar partida") ----


const KEY_AJUSTES = 'backrooms-idle-ajustes';

export function cargarAjustes(): AjustesAudio {
  const def: AjustesAudio = { silencio: false, volumen: CONFIG.audio.volumenGeneral };
  try {
    const raw = localStorage.getItem(KEY_AJUSTES);
    return raw ? { ...def, ...(JSON.parse(raw) as Partial<AjustesAudio>) } : def;
  } catch {
    return def;
  }
}

export function guardarAjustes(a: AjustesAudio): void {
  try {
    localStorage.setItem(KEY_AJUSTES, JSON.stringify(a));
  } catch {
    /* nada */
  }
}
