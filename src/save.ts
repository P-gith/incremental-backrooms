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
    return { ...nuevoEstado(), ...data, version: SAVE_VERSION };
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
