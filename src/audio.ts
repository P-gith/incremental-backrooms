// Audio ambiental con Web Audio API.
//
// pista del nivel ─► ganancia pista ─► lowpass ─► ganancia música ─► corte ─► susto ─┐
//                                                                                   ├─► general ─► altavoces
// ráfagas de estática ─► ganancia de ráfaga ────────────────────────────────────────┤
// golpe del susto (una vez) ─► ganancia del golpe ──────────────────────────────────┘
//
// Cada nivel tiene su pista (CONFIG.audio.musicaPorNivel); al cambiar de nivel se
// funden. El susto es un golpe único al caer la cordura muy bajo; mientras suena,
// la música se agacha.
//
// La música suena en bucle; la estática no: cada ráfaga es un trozo suelto del
// archivo que entra y sale. La cordura decide cuánto y cada cuánto suena cada cosa. Si el navegador no tiene Web Audio
// o faltan los archivos, todo esto se queda callado sin romper el juego.
import { CONFIG } from './config';

const A = CONFIG.audio;

export interface AjustesAudio {
  silencio: boolean;
  volumen: number;
}

interface Nodos {
  ctx: AudioContext;
  general: GainNode;
  musicaGain: GainNode;
  filtro: BiquadFilterNode;
  corte: GainNode;
  /** Agacha la música mientras suena el susto */
  agache: GainNode;
  musica: AudioBufferSourceNode | null;
  estatica: AudioBuffer | null;
}

type PistaNivel = { ruta: string; volumen: number };
const PISTAS = A.musicaPorNivel as Record<number, PistaNivel>;
const SUSTOS = A.susto.archivos;

/** Nivel cuya música debería sonar (lo fija musicaNivel desde el bucle) */
let nivelPedido = 0;
/** Ruta de la pista que suena (o se está cargando) */
let pistaActual: string | null = null;
let pistaGain: GainNode | null = null;
/** Buffers ya decodificados, por ruta (null = no se pudo cargar) */
const buffers = new Map<string, Promise<AudioBuffer | null>>();
/** Susto: armado = puede sonar la próxima vez que la cordura caiga bajo el umbral */
let sustoArmado = true;
let ultimoSusto = -Infinity;
let sustoHasta = 0;

let nodos: Nodos | null = null;
let ajustes: AjustesAudio = { silencio: false, volumen: A.volumenGeneral };
let ultimaActualizacion = 0;
/** Momentos (en el reloj de audio) del próximo corte y del final del corte en curso */
let proximoCorte = Infinity;
let corteHasta = 0;
/** Lo mismo para las ráfagas de estática */
let proximaRafaga = Infinity;
let rafagaHasta = 0;
/** Apagón total de luces: estática sostenida y música cortada */
let apagon: { gain: GainNode; src: AudioBufferSourceNode | null } | null = null;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const azar = (min: number, max: number) => min + Math.random() * (max - min);

function volumenGeneral(): number {
  return ajustes.silencio ? 0 : ajustes.volumen;
}

/** Descarga y decodifica un archivo. Devuelve null si no existe o no se puede decodificar. */
async function cargarBuffer(ctx: AudioContext, ruta: string): Promise<AudioBuffer | null> {
  try {
    const res = await fetch(import.meta.env.BASE_URL + encodeURI(ruta));
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await ctx.decodeAudioData(await res.arrayBuffer());
  } catch (e) {
    console.warn(`[audio] No se pudo cargar ${ruta}; el juego sigue sin ese sonido.`, e);
    return null;
  }
}

function sonarEnBucle(ctx: AudioContext, buffer: AudioBuffer, destino: AudioNode): AudioBufferSourceNode {
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  src.connect(destino);
  src.start();
  return src;
}

function buffer(ctx: AudioContext, ruta: string): Promise<AudioBuffer | null> {
  let b = buffers.get(ruta);
  if (!b) buffers.set(ruta, (b = cargarBuffer(ctx, ruta)));
  return b;
}

function pistaDe(nivel: number): PistaNivel {
  return PISTAS[nivel] ?? PISTAS[0];
}

/** Pone la pista del nivel pedido, fundiéndola con la anterior */
function ponerPista(n: Nodos, fundido: number): void {
  const pista = pistaDe(nivelPedido);
  if (pista.ruta === pistaActual) return;
  pistaActual = pista.ruta;
  const ahora = n.ctx.currentTime;
  // Fuera la vieja
  if (pistaGain && n.musica) {
    const [g, src] = [pistaGain, n.musica];
    g.gain.cancelScheduledValues(ahora);
    g.gain.setTargetAtTime(0, ahora, fundido / 4);
    src.stop(ahora + fundido * 1.5);
    src.onended = () => g.disconnect();
  }
  n.musica = null;
  pistaGain = null;
  // Dentro la nueva (cuando termine de cargar, si sigue siendo la que toca)
  void buffer(n.ctx, pista.ruta).then((buf) => {
    if (!buf || pistaActual !== pista.ruta || nodos !== n) return;
    const g = n.ctx.createGain();
    const t = n.ctx.currentTime;
    g.gain.setValueAtTime(0, t);
    g.gain.setTargetAtTime(pista.volumen, t, fundido > 0 ? fundido / 4 : 0.01);
    g.connect(n.filtro);
    n.musica = sonarEnBucle(n.ctx, buf, g);
    pistaGain = g;
  });
}

/**
 * Qué nivel suena. Se puede llamar cada frame: solo hace algo cuando el nivel cambia.
 * Antes de iniciarAudio solo lo apunta.
 */
export function musicaNivel(nivel: number): void {
  if (nivel === nivelPedido) return;
  nivelPedido = nivel;
  if (nodos) ponerPista(nodos, A.fundidoCambioS);
}

let alSusto: (() => void) | null = null;
/** `fn` se llama cada vez que suena el susto (para que la imagen también dé el golpe) */
export function alSonarSusto(fn: () => void): void {
  alSusto = fn;
}

/**
 * Golpe del susto. Sin `forzar`, solo suena si hay archivo para el nivel y ha pasado la espera.
 * Devuelve true si sonó.
 */
export function sustoAudio(forzar = false): boolean {
  const n = nodos;
  if (!n || n.ctx.state !== 'running') return false;
  const S = A.susto;
  const ruta = SUSTOS[nivelPedido] ?? (forzar ? Object.values(SUSTOS)[0] : undefined);
  if (!ruta) return false;
  const ahora = n.ctx.currentTime;
  if (!forzar && ahora - ultimoSusto < S.esperaMinS) return false;
  ultimoSusto = ahora;
  sustoArmado = false;
  void buffer(n.ctx, ruta).then((buf) => {
    if (!buf || nodos !== n) return;
    const t = n.ctx.currentTime;
    const g = n.ctx.createGain();
    g.gain.value = S.volumen;
    g.connect(n.general);
    const src = n.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(g);
    src.start(t);
    alSusto?.();
    src.onended = () => g.disconnect();
    sustoHasta = t + buf.duration;
    // La música se agacha de golpe y vuelve al acabar
    n.agache.gain.cancelScheduledValues(t);
    n.agache.gain.setValueAtTime(S.musicaDurante, t);
    n.agache.gain.setTargetAtTime(1, t + buf.duration * 0.7, S.fundidoVuelta);
  });
  return true;
}

/** Una ráfaga de estática: un trozo al azar del archivo que entra y sale suavemente */
function rafagaEstatica(n: Nodos, inicio: number, duracion: number, volumen: number): void {
  if (!n.estatica) return;
  const E = A.estatica;
  const gain = n.ctx.createGain();
  gain.gain.setValueAtTime(0, inicio);
  gain.gain.setTargetAtTime(volumen, inicio, E.ataque);
  gain.gain.setTargetAtTime(0, inicio + duracion, E.caida);
  gain.connect(n.general);
  const src = n.ctx.createBufferSource();
  src.buffer = n.estatica;
  src.loop = true; // por si la ráfaga dura más que el archivo
  src.connect(gain);
  src.start(inicio, Math.random() * n.estatica.duration);
  src.stop(inicio + duracion + E.caida * 6);
  src.onended = () => gain.disconnect();
  rafagaHasta = Math.max(rafagaHasta, inicio + duracion);
}

/** Crea el AudioContext. Llamar desde un gesto del jugador (el primer clic en Caminar). */
export function iniciarAudio(): void {
  if (nodos) {
    if (nodos.ctx.state === 'suspended' && !document.hidden) void nodos.ctx.resume();
    return;
  }
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;
  try {
    const ctx = new Ctx();
    const general = ctx.createGain();
    general.gain.value = volumenGeneral();
    general.connect(ctx.destination);

    const agache = ctx.createGain();
    agache.connect(general);
    const corte = ctx.createGain();
    corte.connect(agache);
    const musicaGain = ctx.createGain();
    musicaGain.gain.value = A.musica.volumen;
    musicaGain.connect(corte);
    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.frequency.value = A.musica.filtroMaxHz;
    filtro.connect(musicaGain);

    const n: Nodos = { ctx, general, musicaGain, filtro, corte, agache, musica: null, estatica: null };
    nodos = n;
    ponerPista(n, 0);
    void buffer(ctx, A.archivos.estatica).then((buf) => {
      n.estatica = buf;
    });
    // El susto del nivel se precarga para que suene en el momento justo
    for (const ruta of Object.values(SUSTOS)) if (ruta) void buffer(ctx, ruta);
    void ctx.resume();
  } catch (e) {
    console.warn('[audio] Web Audio no disponible; el juego sigue en silencio.', e);
    nodos = null;
  }
}

export function aplicarAjustes(nuevos: AjustesAudio): void {
  ajustes = { ...nuevos };
  if (!nodos) return;
  nodos.general.gain.setTargetAtTime(volumenGeneral(), nodos.ctx.currentTime, 0.05);
}

/** Pausa el audio con la pestaña oculta (el bucle del juego también se para) */
export function pausarAudio(pausar: boolean): void {
  if (!nodos) return;
  void (pausar ? nodos.ctx.suspend() : nodos.ctx.resume());
}

/**
 * Ajusta el audio a la cordura actual. Se puede llamar cada frame:
 * solo recalcula cada CONFIG.audio.intervaloMs.
 */
export function actualizarAudio(cordura: number, ahoraMs: number): void {
  if (!nodos || nodos.ctx.state !== 'running') return;
  if (ahoraMs - ultimaActualizacion < A.intervaloMs) return;
  ultimaActualizacion = ahoraMs;

  const { ctx, musicaGain, filtro, corte, musica } = nodos;
  const ahora = ctx.currentTime;
  const E = A.estatica;
  const k = A.suavizado;
  /** 0 = cordura en el umbral o más; 1 = cordura 0 */
  const t = clamp01((A.umbral - cordura) / A.umbral);

  // ---- Susto: una vez por bajada, se rearma al recuperar cordura ----
  if (cordura >= A.susto.rearme) sustoArmado = true;
  else if (sustoArmado && cordura < A.susto.umbral) sustoAudio();

  // ---- Cortes de música (cada uno viene con su ráfaga de estática) ----
  const enCorte = ahora < corteHasta;
  if (apagon) {
    // Durante un apagón la música ya está cortada: no se programan cortes ni ráfagas encima
  } else if (t <= 0) {
    proximoCorte = Infinity;
    proximaRafaga = Infinity;
  } else {
    if (proximoCorte === Infinity) proximoCorte = ahora + intervaloCorte(t);
    if (!enCorte && ahora >= proximoCorte) {
      const dur = azar(A.cortes.duracionMinS, A.cortes.duracionMaxS);
      corte.gain.cancelScheduledValues(ahora);
      corte.gain.setValueAtTime(0, ahora); // brusco a propósito
      corte.gain.setTargetAtTime(1, ahora + dur, A.cortes.fundidoVuelta);
      corteHasta = ahora + dur;
      proximoCorte = corteHasta + intervaloCorte(t);
      rafagaEstatica(nodos, ahora, dur, volumenRafaga(t) + E.extraEnCorte);
    }

    // ---- Ráfagas sueltas de estática ----
    if (proximaRafaga === Infinity) proximaRafaga = ahora + intervalo(E.intervaloEnUmbralS, E.intervaloEnCeroS, E.variacion, t);
    if (ahora >= proximaRafaga) {
      if (ahora >= rafagaHasta) {
        const dur = azar(E.duracionMinS, lerp(E.duracionMinS * 2, E.duracionMaxS, t));
        rafagaEstatica(nodos, ahora, dur, volumenRafaga(t));
      }
      proximaRafaga = rafagaHasta + intervalo(E.intervaloEnUmbralS, E.intervaloEnCeroS, E.variacion, t);
    }
  }

  // ---- Música: baja, se apaga tras las paredes y se ralentiza ----
  musicaGain.gain.setTargetAtTime(lerp(A.musica.volumen, A.musica.volumenMin, t), ahora, k);
  // Interpolación exponencial: el oído percibe la frecuencia en escala logarítmica
  const hz = A.musica.filtroMaxHz * (A.musica.filtroMinHz / A.musica.filtroMaxHz) ** t;
  filtro.frequency.setTargetAtTime(hz, ahora, k);
  musica?.playbackRate.setTargetAtTime(lerp(1, A.musica.velocidadMin, t), ahora, k);
}

/**
 * Apagón total de luces: con `true` la música se corta de golpe y sube la estática;
 * con `false` la estática se va y la música vuelve con un fundido.
 */
export function apagonAudio(activo: boolean): void {
  if (!nodos || activo === (apagon !== null)) return;
  const n = nodos;
  const P = A.apagon;
  const ahora = n.ctx.currentTime;
  if (activo) {
    n.corte.gain.cancelScheduledValues(ahora);
    n.corte.gain.setValueAtTime(0, ahora);
    corteHasta = 0;
    const gain = n.ctx.createGain();
    gain.gain.setValueAtTime(0, ahora);
    gain.gain.setTargetAtTime(P.volumenEstatica, ahora, P.ataque);
    gain.connect(n.general);
    let src: AudioBufferSourceNode | null = null;
    if (n.estatica) {
      src = n.ctx.createBufferSource();
      src.buffer = n.estatica;
      src.loop = true;
      src.connect(gain);
      src.start(ahora, Math.random() * n.estatica.duration);
    }
    apagon = { gain, src };
  } else {
    const { gain, src } = apagon!;
    gain.gain.cancelScheduledValues(ahora);
    gain.gain.setTargetAtTime(0, ahora, P.caida);
    if (src) {
      src.stop(ahora + P.caida * 6);
      src.onended = () => gain.disconnect();
    } else gain.disconnect();
    n.corte.gain.cancelScheduledValues(ahora);
    n.corte.gain.setTargetAtTime(1, ahora, P.fundidoVuelta);
    apagon = null;
    // Que no llegue otro corte o ráfaga nada más volver
    proximoCorte = proximaRafaga = Infinity;
  }
}

/** Segundos hasta el siguiente evento: de `enUmbral` a `enCero` según t, con variación aleatoria */
function intervalo(enUmbral: number, enCero: number, variacion: number, t: number): number {
  return lerp(enUmbral, enCero, t) * azar(1 - variacion, 1 + variacion);
}

function intervaloCorte(t: number): number {
  return intervalo(A.cortes.intervaloEnUmbralS, A.cortes.intervaloEnCeroS, A.cortes.variacion, t);
}

function volumenRafaga(t: number): number {
  return lerp(A.estatica.volumenMin, A.estatica.volumenMax, t);
}

/** Resumen de los valores actuales, para el panel de depuración */
export function infoAudio(): string {
  if (!nodos) return 'Audio: sin iniciar (pulsa Caminar)';
  const { ctx, musicaGain, filtro, musica, estatica } = nodos;
  const n = (x: number, d = 2) => x.toFixed(d);
  const ahora = ctx.currentTime;
  const S = A.susto;
  const espera = S.esperaMinS - (ahora - ultimoSusto);
  return [
    `Audio: ${ctx.state}${musica ? '' : ' · música sin cargar'} · pista ${pistaActual ?? '–'}`,
    ahora < sustoHasta
      ? `SUSTO (${n(sustoHasta - ahora, 1)} s)`
      : !SUSTOS[nivelPedido]
        ? 'susto: este nivel no tiene'
        : `susto ${sustoArmado ? 'armado' : `desarmado (cordura ≥ ${S.rearme})`} · cae bajo ${S.umbral}` +
          (espera > 0 ? ` · espera ${n(espera, 0)} s` : ''),
    `música ${n(musicaGain.gain.value)} · ${Math.round(filtro.frequency.value)} Hz`,
    `velocidad ${musica ? n(musica.playbackRate.value) : '–'}`,
    !estatica
      ? 'estática sin cargar'
      : ahora < rafagaHasta
        ? `ESTÁTICA (${n(rafagaHasta - ahora, 1)} s)`
        : `próxima estática ${proximaRafaga === Infinity ? '–' : n(proximaRafaga - ahora, 0) + ' s'}`,
    apagon
      ? 'APAGÓN (música cortada, estática)'
      : ahora < corteHasta
      ? `CORTE (${n(corteHasta - ahora, 1)} s)`
      : `próximo corte ${proximoCorte === Infinity ? '–' : n(proximoCorte - ahora, 0) + ' s'}`,
  ].join('\n');
}
