// Todos los números de balance en un solo sitio, para ajustarlos fácil.

import { L } from './idioma';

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

  /**
   * Puerta al Nivel 1: aparece en cada vuelta al llegar a `pasosAparece` (antes del No-clip).
   * Solo se abre con `noclipsNecesarios` No-clips hechos y durante un apagón total.
   */
  puerta: {
    pasosAparece: 15_000,
    noclipsNecesarios: 3,
    /**
     * Apagones del Nivel 0 (que no tiene escena con focos): solo con la puerta a la vista y
     * la cordura por debajo del umbral. El intervalo se acorta hasta la mitad con cordura 0.
     */
    apagon: {
      umbralCordura: 20,
      /** Segundos entre apagones: [mín, máx] */
      intervaloS: [12, 30],
      /** Duración de la oscuridad: [mín, máx] en ms */
      duracionMs: [3500, 6000],
      /** Parpadeo de aviso antes de quedar a oscuras */
      avisoMs: 700,
    },
  },

  /** Mapa a medio dibujar: un hito se dibuja al llegar a esta fracción de sus pasos */
  mapa: {
    revelarAl: 0.5,
  },

  /** Audio ambiental (Web Audio API). Volúmenes de 0 a 1. */
  audio: {
    archivos: {
      estatica: 'audio/nivel0-estatica.mp3',
    },
    /**
     * Música de fondo de cada nivel. `volumen` iguala pistas grabadas a distinto nivel
     * (se multiplica por musica.volumen). Un nivel sin entrada usa la del Nivel 0.
     */
    musicaPorNivel: {
      0: { ruta: 'audio/nivel0-ambientacion.mp3', volumen: 1 },
      1: { ruta: 'audio/nivel 1 - ambientacion - propuesta 1.mp3', volumen: 1.3 },
      2: { ruta: 'audio/nivel2 ambiente.mp3', volumen: 1 },
      // Dura 6,6 s y no está cortado en bucle: el final se funde con el principio (cruceS)
      3: { ruta: 'audio/nivel3 ambiente.mp3', volumen: 1.3, cruceS: 0.8 },
    },
    /** Al cambiar de nivel, la pista vieja se va y la nueva entra con este fundido (s) */
    fundidoCambioS: 2.5,
    /**
     * Susto: un golpe de sonido único cuando la cordura cae por debajo de `umbral`.
     * No se repite hasta que la cordura vuelve a subir por encima de `rearme`
     * y han pasado `esperaMinS`. Solo suena en los niveles con archivo.
     */
    susto: {
      archivos: {
        1: 'audio/nivel 1 - jumpscare.mp3',
      } as Partial<Record<number, string>>,
      umbral: 10,
      rearme: 30,
      esperaMinS: 90,
      volumen: 0.9,
      /** La música baja a este factor mientras suena el susto, y vuelve con este fundido (s) */
      musicaDurante: 0.15,
      fundidoVuelta: 1.5,
    },
    /**
     * Monstruo del Nivel 2: su sonido suena en bucle mientras ronda, más fuerte y más nítido
     * cuanto más cerca está (ver CONFIG.monstruo). `bucleHastaS`: el archivo acaba en silencio.
     */
    monstruo: {
      archivo: 'audio/nivel 2 - mounstro.mp3',
      bucleHastaS: 5.5,
      /** Volumen lejos (apenas se intuye) y encima */
      volumenLejos: 0.06,
      volumenEncima: 1,
      /** Lowpass: lejos suena tras las paredes, encima suena limpio */
      filtroLejosHz: 500,
      filtroEncimaHz: 12_000,
      /** La música se agacha hasta este factor cuando lo tienes encima */
      musicaEncima: 0.25,
      /** Golpe si te mueves con él encima: volumen y duración */
      golpeVolumen: 1.4,
      golpeS: 1.6,
      suavizado: 0.6,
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
    /** Apagón total de luces (ver CONFIG.luces): la música se corta y sube la estática */
    apagon: {
      /** Volumen de la estática mientras dura el apagón */
      volumenEstatica: 0.55,
      /** Constantes de tiempo (s): entrada de la estática, salida y vuelta de la música */
      ataque: 0.04,
      caida: 0.5,
      fundidoVuelta: 0.6,
    },
  },

  /**
   * Escena de fondo de cada nivel: imagen normal, capa oscura y focos.
   * Posición de cada foco en la imagen (0–1) y su tamaño aparente (s: 1 = cerca, 0.1 = fondo).
   * `fija`: el director nunca la apaga sola (mantiene visible el punto de fuga).
   * Un nivel sin entrada aquí usa el fondo de CSS (el Nivel 0).
   */
  niveles: {
    1: {
      nombre: L('NIVEL 1 · "ZONA HABITABLE"', 'LEVEL 1 · "HABITABLE ZONE"'),
      imagen: 'img/nivel1.jpg',
      imagenOscura: 'img/nivel1-oscuro.jpg',
      focos: [
        { x: 0.504, y: 0.03, s: 1 },
        { x: 0.06, y: 0.11, s: 1 },
        { x: 0.91, y: 0.19, s: 1 },
        { x: 0.252, y: 0.25, s: 0.75 },
        { x: 0.805, y: 0.3, s: 0.6 },
        { x: 0.357, y: 0.32, s: 0.45 },
        { x: 0.411, y: 0.36, s: 0.3 },
        { x: 0.723, y: 0.375, s: 0.3 },
        { x: 0.448, y: 0.385, s: 0.18, fija: true },
        { x: 0.578, y: 0.38, s: 0.15, fija: true },
      ],
    },
  },

  /**
   * Las escenas se dibujan en un canvas del tamaño de la pantalla. En pantallas muy densas (móviles)
   * se limita la resolución: se nota poco con el filtro VHS y ahorra memoria y batería.
   */
  rendimiento: {
    densidadMaxMovil: 1.5,
    densidadMaxEscritorio: 2,
  },

  /** Pasillo del Nivel 0 (pasillo.ts). Medidas en metros; el ojo está en y = 0 y la y crece hacia abajo */
  pasillo: {
    /** Altura del punto de fuga en pantalla (0–1). La puerta del HUD se coloca contando con 0.44 */
    fugaY: 0.44,
    anchoMedio: 1.6,
    suelo: 1.1,
    techo: -1.2,
    zocalo: 0.1,
    /** Distancia a la que se dibuja lo más cercano y a la que está la pared del fondo */
    cerca: 0.35,
    fondo: 10,
    nieblaDesde: 1.5,
    rodajas: 40,
    /** Separación de las rayas del papel, placas del techo, juntas de la moqueta y luces */
    rayas: 0.16,
    placas: 0.6,
    moqueta: 0.4,
    separacionLuces: 1.8,
    anchoLuz: 0.22,
    largoLuz: 0.55,
    /** Cuánto avanza cada paso y lo rápido que se llega (más = más brusco) */
    pasoM: 0.45,
    suavizadoPaso: 7,
  },

  /**
   * Nivel 1 como almacén infinito dibujado en canvas (almacen.ts), que avanza como el pasillo del Nivel 0.
   * `activo: false` vuelve a la foto con focos (luces.ts + CONFIG.niveles[1]). Medidas en metros.
   */
  almacen: {
    activo: true,
    fugaY: 0.45,
    filas: 10,
    filasMovil: 8,
    separacion: 3,
    /** Distancia de la fila más cercana */
    distanciaCerca: 3.2,
    sueloY: 1.53,
    techoY: -2.2,
    columnasX: [-7.67, -2.67, 2.67, 7.67],
    anchoColumna: 0.27,
    tubosX: [-5.13, 0, 5.13],
    anchoTubo: 0.07,
    largoTubo: 1.4,
    /** Charco de luz: [radio a lo ancho, radio en profundidad] */
    charco: [3.3, 2.5],
    pasoM: 0.6,
    suavizadoPaso: 7,
  },

  /**
   * Nivel 2 · "Sala de calderas": pasillo estrecho de hormigón con tuberías (tuberias.ts).
   * Medidas en metros, igual que CONFIG.pasillo. Los focos usan el director de CONFIG.luces.
   */
  tuberias: {
    nombre: L('NIVEL 2 · "SALA DE CALDERAS"', 'LEVEL 2 · "BOILER ROOM"'),
    fugaY: 0.45,
    anchoMedio: 1.25,
    suelo: 1.45,
    techo: -1.35,
    cerca: 0.35,
    fondo: 24,
    rodajas: 48,
    rodajasMovil: 36,
    /** Pilastras de la pared izquierda: cada cuánto, cuánto sobresalen y su grosor */
    pilastras: { separacion: 3.6, saliente: 0.28, grosor: 0.55 },
    /** Juntas de los bloques de hormigón (altura) */
    bloque: 0.32,
    /** Tuberías: y = altura del centro, r = radio, pared = 'izq' | 'der', color [r, g, b] */
    tubos: [
      { y: 1.05, r: 0.22, pared: 'der', color: [96, 92, 66] },
      { y: 0.55, r: 0.2, pared: 'der', color: [104, 84, 58] },
      { y: -0.2, r: 0.06, pared: 'der', color: [112, 58, 30] },
      { y: -0.45, r: 0.035, pared: 'der', color: [180, 184, 184] },
      { y: -0.7, r: 0.06, pared: 'der', color: [112, 58, 30] },
      { y: -1.05, r: 0.17, pared: 'der', color: [86, 90, 84] },
      { y: -1.2, r: 0.09, pared: 'izq', color: [104, 56, 32] },
    ],
    /** Abrazaderas de las tuberías */
    abrazaderas: 2.4,
    /** Fluorescentes del techo, pegados a la pared derecha */
    luces: { separacion: 4.5, x: 0.55, largo: 1.1, ancho: 0.09, filas: 6 },
    pasoM: 0.5,
    suavizadoPaso: 7,
  },

  /**
   * Monstruo del Nivel 2. Solo ronda con la cordura bajo `umbralCordura`; cuanto más baja, más a menudo.
   * Fases: lejos → cerca (aviso) → encima (no puedes dar un paso) → se va.
   * Solo cuentan tus clics de caminar: los vagabundos no le importan.
   */
  monstruo: {
    umbralCordura: 40,
    /** Segundos entre visitas justo bajo el umbral; con cordura 0 se acorta a la mitad */
    intervaloS: [35, 70],
    lejosMs: [5000, 8000],
    cercaMs: [3500, 5000],
    encimaMs: [3500, 5500],
    seVaMs: 3500,
    /** Cordura que quita si das un paso con él encima */
    castigo: 30,
    /** Cordura que devuelve si aguantas quieto */
    premio: 8,
  },

  /**
   * Nivel 2: con poca cordura los controles se desvanecen (siguen ahí: se pueden pulsar a ciegas).
   * Cada uno empieza a irse en `desde` y desaparece del todo en `hasta` (cordura).
   */
  desvanecer: [
    { sel: '#btn-zap', desde: 75, hasta: 50 },
    { sel: '#btn-vag', desde: 65, hasta: 40 },
    { sel: '#noclip-wrap', desde: 55, hasta: 30 },
    { sel: '.menu', desde: 50, hasta: 25 },
    { sel: '.contador', desde: 45, hasta: 18 },
    { sel: '#btn-caminar', desde: 40, hasta: 14 },
    { sel: '.cordura-label', desde: 32, hasta: 8 },
    { sel: '.barra', desde: 32, hasta: 8 },
    { sel: '.drenaje', desde: 32, hasta: 8 },
    { sel: '#btn-agua', desde: 20, hasta: 2 },
  ],

  /** Pasillo oscuro: la salida del Nivel 1 al 2. Aparece tras estos pasos dados en el Nivel 1 */
  pasilloOscuro: {
    pasosNivel1: 30_000,
  },

  /** Escaleras inundadas: la salida del Nivel 2 al 3. Aparecen tras estos pasos dados en el Nivel 2 */
  escaleras: {
    pasosNivel2: 60_000,
  },

  /**
   * Nivel 3 · "Acuario sin peces": pasillo que se repite (acuario.ts dibuja, bucle.ts decide los cambios).
   * Medidas en metros, igual que CONFIG.pasillo.
   */
  acuario: {
    nombre: L('NIVEL 3 · "ACUARIO SIN PECES"', 'LEVEL 3 · "FISHLESS AQUARIUM"'),
    fugaY: 0.45,
    anchoMedio: 1.4,
    suelo: 1.4,
    techo: -1.3,
    /** Esquinas en ángulo entre pared y techo */
    chaflan: 0.4,
    cerca: 0.35,
    fondo: 26,
    rodajas: 40,
    rodajasMovil: 28,
    /** Largo del bucle y de cada panel de hormigón (largo debe ser múltiplo par de panel) */
    largo: 18,
    panel: 2.25,
    /** Ventanales de la pared izquierda y ventana alta de la derecha: [desde, hasta] dentro del bucle */
    ventanales: [
      [1, 5.2],
      [7, 11.2],
      [13, 17.2],
    ],
    ventanaAlta: [13.4, 15],
    /** Grosor del muro hasta el cristal */
    hueco: 0.28,
    pasoM: 0.6,
    suavizadoPaso: 7,
    /** Distancia a la que se puede enfocar una pieza */
    enfoque: { cerca: 1.3, lejos: 11 },
    bucle: {
      /** Probabilidad de que una vuelta traiga un cambio; tras `maxSinCambio` sin ninguno, es seguro */
      probCambio: 0.55,
      maxSinCambio: 2,
      /** Con la cordura bajo el umbral, una vuelta sin cambios puede traer uno falso */
      umbralFalsos: 35,
      probFalso: 0.6,
      /** El cambio falso se delata: cada `falsoCadaMs` la pieza vuelve a la normalidad `falsoParpadeoMs` */
      falsoCadaMs: 1700,
      falsoParpadeoMs: 220,
    },
    profundidad: {
      max: 15,
      /** Cada nivel de Profundidad suma esto a tus pasos (clic y vagabundos) mientras estás aquí */
      bonusPorNivel: 0.2,
    },
    /** Cordura que recuperas al acertar y que pierdes al fallar */
    premio: 6,
    castigo: 12,
    /** Aquí todo está limpio y en calma: la cordura baja más despacio */
    factorDrenaje: 0.7,
    /** Más hondo: menos luz, y el suelo se inunda a partir de `aguaDesde` */
    oscuroPorNivel: 0.04,
    oscuroMax: 0.5,
    aguaDesde: 2,
    aguaPorNivel: 0.04,
    aguaMax: 0.36,
    /** Los tanques se apagan y el sonido ambiental calla. Solo con poca cordura */
    apagon: { umbralCordura: 20, intervaloS: [18, 40] as [number, number], duracionMs: 2800 },
  },

  /** Niveles con imagen: cada paso acerca la cámara; al pasar de `maximo` la cinta salta y vuelve a 1 */
  escenaPasos: {
    acercamiento: 0.008,
    maximo: 1.2,
    /** Goteras en los charcos: una cada [mín, máx] ms */
    goteo: { intervaloMs: [1800, 5000] },
  },

  /** Tiempos de las luces (en ms) y del director que las hace fallar según la cordura */
  luces: {
    /** Parpadeo previo a apagarse / encenderse: [mín, máx] */
    apagarMs: [200, 500],
    encenderMs: [400, 1300],
    /** Cada cuánto cambia de intensidad un foco mientras parpadea */
    cambioParpadeoMs: [30, 140],
    /** Suavizado por frame hacia apagado / encendido (los fluorescentes cambian casi de golpe) */
    suavizadoApagar: 0.5,
    suavizadoEncender: 0.35,
    director: {
      /** Tiempo entre decisiones: [mín, máx] × factor (factorMin con cordura 0, factorMax con 100) */
      intervaloMs: [1500, 5500],
      factorMin: 0.4,
      factorMax: 2,
      /** Focos apagados objetivo = (1 − cordura)^exponente × focos no fijos */
      exponente: 1.4,
      /** Probabilidad de un parpadeo suelto: base + extra × (1 − cordura) */
      probParpadeo: 0.25,
      probParpadeoExtra: 0.6,
      parpadeoMs: [150, 850],
    },
    apagon: {
      /** Por debajo de esta cordura el director puede provocar un apagón total */
      umbralCordura: 20,
      /** Probabilidad en cada decisión con cordura 0 (escala hasta 0 en el umbral) */
      probConCordura0: 0.1,
      /** Parpadeo antes de quedar todo a oscuras */
      apagarMs: [80, 330],
      /** Las luces vuelven de atrás hacia delante, una cada escalonMs */
      volverTrasMs: 2600,
      escalonMs: 280,
      /** El director descansa este tiempo tras un apagón */
      pausaDirectorMs: 6000,
    },
    fondo: {
      /** Brillo de la escena (1 = la imagen tal cual). Es la vista principal: el HUD va encima */
      brillo: 0.9,
      desenfoquePx: 0,
      /** Al entrar al nivel, la escena se ve sin HUD este tiempo */
      introMs: 2500,
      transicionMs: 1500,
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
