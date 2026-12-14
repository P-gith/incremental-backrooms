// Audio ambiental del Nivel 0 con Web Audio API.
//
// música ─► lowpass ─► ganancia música ─► corte ─┐
//                                               ├─► general ─► altavoces
// ráfagas de estática ─► ganancia de ráfaga ────┘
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
  musica: AudioBufferSourceNode | null;
  estatica: AudioBuffer | null;
}

let nodos: Nodos | null = null;
let ajustes: AjustesAudio = { silencio: false, volumen: A.volumenGeneral };
let ultimaActualizacion = 0;
/** Momentos (en el reloj de audio) del próximo corte y del final del corte en curso */
let proximoCorte = Infinity;
let corteHasta = 0;
/** Lo mismo para las ráfagas de estática */
let proximaRafaga = Infinity;
let rafagaHasta = 0;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const azar = (min: number, max: number) => min + Math.random() * (max - min);

function volumenGeneral(): number {
  return ajustes.silencio ? 0 : ajustes.volumen;
}

/** Descarga y decodifica un archivo. Devuelve null si no existe o no se puede decodificar. */
async function cargarBuffer(ctx: AudioContext, ruta: string): Promise<AudioBuffer | null> {
  try {
    const res = await fetch(import.meta.env.BASE_URL + ruta);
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

    const corte = ctx.createGain();
    corte.connect(general);
    const musicaGain = ctx.createGain();
    musicaGain.gain.value = A.musica.volumen;
    musicaGain.connect(corte);
    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.frequency.value = A.musica.filtroMaxHz;
    filtro.connect(musicaGain);

    const n: Nodos = { ctx, general, musicaGain, filtro, corte, musica: null, estatica: null };
    nodos = n;
    void cargarBuffer(ctx, A.archivos.musica).then((buf) => {
      if (buf) n.musica = sonarEnBucle(ctx, buf, filtro);
    });
    void cargarBuffer(ctx, A.archivos.estatica).then((buf) => {
      n.estatica = buf;
    });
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

  // ---- Cortes de música (cada uno viene con su ráfaga de estática) ----
  const enCorte = ahora < corteHasta;
  if (t <= 0) {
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
  return [
    `Audio: ${ctx.state}${musica ? '' : ' · música sin cargar'}`,
    `música ${n(musicaGain.gain.value)} · ${Math.round(filtro.frequency.value)} Hz`,
    `velocidad ${musica ? n(musica.playbackRate.value) : '–'}`,
    !estatica
      ? 'estática sin cargar'
      : ahora < rafagaHasta
        ? `ESTÁTICA (${n(rafagaHasta - ahora, 1)} s)`
        : `próxima estática ${proximaRafaga === Infinity ? '–' : n(proximaRafaga - ahora, 0) + ' s'}`,
    ahora < corteHasta
      ? `CORTE (${n(corteHasta - ahora, 1)} s)`
      : `próximo corte ${proximoCorte === Infinity ? '–' : n(proximoCorte - ahora, 0) + ' s'}`,
  ].join('\n');
}
