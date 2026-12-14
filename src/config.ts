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

  /** Prestigio 1: atravesar la pared */
  noclip: {
    /** Pasos totales de esta vuelta necesarios para poder atravesar */
    pasosMin: 20_000,
    /** Fragmentos ganados = floor(sqrt(pasosTotales / divisor)). 20k → 3, 50k → 5, 200k → 10 */
    divisor: 2_000,
  },

  /** Mapa a medio dibujar: un hito se dibuja al llegar a esta fracción de sus pasos */
  mapa: {
    revelarAl: 0.5,
  },

  /** Audio ambiental (Web Audio API). Volúmenes de 0 a 1. */
  audio: {
    archivos: {
      musica: 'audio/nivel0-ambientacion.mp3',
      estatica: 'audio/nivel0-estatica.mp3',
    },
    /** Volumen general por defecto (el jugador lo cambia con el deslizador) */
    volumenGeneral: 0.8,
    /** Cada cuántos ms se recalcula el audio desde el bucle principal */
    intervaloMs: 250,
    /** Por debajo de esta cordura empieza la degradación */
    umbral: 50,
    /** Constante de tiempo (s) de setTargetAtTime: cuanto mayor, más lenta la transición */
    suavizado: 0.8,
    musica: {
      /** Volumen con la cordura alta */
      volumen: 0.3,
      /** Volumen con cordura 0 (baja a medida que sube la estática) */
      volumenMin: 0.08,
      /** Lowpass: de totalmente abierto a "a través de las paredes" */
      filtroMaxHz: 20_000,
      filtroMinHz: 800,
      /** Velocidad de reproducción con cordura 0 (1 = normal) */
      velocidadMin: 0.92,
    },
    /** La estática no suena en bucle: llega en ráfagas sueltas por debajo del umbral */
    estatica: {
      /** Volumen de cada ráfaga justo bajo el umbral y con cordura 0 */
      volumenMin: 0.2,
      volumenMax: 0.6,
      /** Segundos medios entre ráfagas justo bajo el umbral y con cordura 0 */
      intervaloEnUmbralS: 30,
      intervaloEnCeroS: 6,
      /** Variación aleatoria del intervalo (±50 %) */
      variacion: 0.5,
      /** Duración de cada ráfaga; con cordura 0 llegan a durar hasta duracionMaxS */
      duracionMinS: 1,
      duracionMaxS: 4,
      /** Constantes de tiempo (s) de entrada y salida de cada ráfaga */
      ataque: 0.08,
      caida: 0.3,
      /** Volumen extra de la ráfaga que acompaña a un corte de música */
      extraEnCorte: 0.12,
    },
    cortes: {
      /** Segundos medios entre cortes justo bajo el umbral y con cordura 0 */
      intervaloEnUmbralS: 60,
      intervaloEnCeroS: 15,
      /** Variación aleatoria del intervalo (±40 %) */
      variacion: 0.4,
      /** Duración del silencio */
      duracionMinS: 2,
      duracionMaxS: 6,
      /** Constante de tiempo (s) del fundido al volver */
      fundidoVuelta: 0.25,
    },
  },

  /** Mejoras permanentes (se compran con Fragmentos de Realidad y sobreviven al no-clip) */
  mejoras: {
    /** +valor × nivel de pasos (clic y vagabundos) */
    memoria: { costoBase: 1, crecimiento: 2, max: 10, valor: 0.25 },
    /** −valor × nivel de drenaje de cordura */
    piel: { costoBase: 2, crecimiento: 2, max: 5, valor: 0.1 },
    /** +valor × nivel de agua encontrada */
    olfato: { costoBase: 1, crecimiento: 2, max: 5, valor: 0.5 },
    /** −valor × nivel de coste de los vagabundos */
    mapa: { costoBase: 2, crecimiento: 2, max: 5, valor: 0.06 },
    /** +valor vagabundos al empezar cada vuelta, por nivel */
    ecos: { costoBase: 3, crecimiento: 2, max: 5, valor: 2 },
  },
} as const;
