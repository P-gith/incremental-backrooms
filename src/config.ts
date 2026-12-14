// Todos los números de balance en un solo sitio, para ajustarlos fácil.

export const CONFIG = {
  /** Cada cuántos ms se guarda la partida automáticamente */
  autosaveMs: 10_000,
  /** Máximo de horas de progreso offline que se cuentan */
  maxOfflineHours: 8,

  cordura: {
    max: 100,
    /** Pérdida base por segundo */
    drenajeBase: 0.08,
    /** Pérdida extra por segundo por cada vagabundo */
    drenajePorVagabundo: 0.015,
    /** Por debajo de esto empieza a fallar la interfaz */
    umbralGlitch: 35,
    /** Por debajo de esto la producción cae a la mitad */
    umbralPanico: 10,
  },

  agua: {
    /** Probabilidad de encontrar agua por cada clic */
    probPorClic: 0.04,
    /** Agua que encuentra cada vagabundo por segundo (en promedio) */
    porVagabundoPorSeg: 0.004,
    /** Cordura que recupera cada botella */
    curacion: 25,
  },

  vagabundo: {
    costoBase: 15,
    crecimiento: 1.15,
    /** Pasos por segundo de cada vagabundo */
    pps: 0.5,
  },

  zapatos: {
    costoBase: 40,
    crecimiento: 1.6,
    /** Pasos extra por clic por nivel */
    bonusPorNivel: 1,
  },
} as const;
