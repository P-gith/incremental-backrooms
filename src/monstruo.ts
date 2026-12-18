// Monstruo del Nivel 2. Nunca se ve: se oye acercarse por las tuberías.
// Fases: ausente → lejos → cerca (aviso) → encima → se va → ausente.
// Mientras está encima, dar un paso (clic de caminar) se castiga; si aguantas quieto, se va y te alivia.
// Sin DOM ni audio: quien lo usa se entera con `alCambiar` y lee `cercania()` para el sonido y la escena.
import { CONFIG } from './config';

const M = CONFIG.monstruo;
const azar = (r: readonly [number, number]) => r[0] + Math.random() * (r[1] - r[0]);

export type FaseMonstruo = 'ausente' | 'lejos' | 'cerca' | 'encima' | 'se-va';
/** Cómo acabó una visita: aguantaste quieto o te moviste */
export type FinVisita = 'superado' | 'castigo';

/** Cercanía al empezar y al acabar cada fase (0 = no se oye, 1 = encima) */
const TRAMOS: Record<FaseMonstruo, [number, number]> = {
  ausente: [0, 0],
  lejos: [0, 0.35],
  cerca: [0.35, 0.8],
  encima: [0.9, 1],
  'se-va': [0.6, 0],
};

export class Monstruo {
  /** Se llama en cada cambio de fase; al pasar a 'se-va' dice cómo acabó la visita */
  alCambiar: ((fase: FaseMonstruo, fin?: FinVisita) => void) | null = null;
  fase: FaseMonstruo = 'ausente';
  private inicio = 0;
  private fin = 0;
  /** Momento de la próxima visita (null = sin programar) */
  private proxima: number | null = null;

  /** 0 = no está, 1 = lo tienes encima. Para el volumen y la escena */
  cercania(ahora = performance.now()): number {
    const [a, b] = TRAMOS[this.fase];
    if (this.fase === 'ausente') return 0;
    const t = Math.min(1, Math.max(0, (ahora - this.inicio) / Math.max(1, this.fin - this.inicio)));
    return a + (b - a) * t;
  }

  /**
   * Llamar cada frame. `posible`: estás en el Nivel 2 y no hay nada en pausa.
   * Con la cordura bajo el umbral programa visitas; cuanto más baja, más seguidas.
   */
  actualizar(ahora: number, cordura: number, posible: boolean): void {
    if (!posible) {
      if (this.fase !== 'ausente') this.cambiar('ausente', ahora, 0);
      this.proxima = null;
      return;
    }
    if (this.fase === 'ausente') {
      if (cordura >= M.umbralCordura) {
        this.proxima = null;
        return;
      }
      const factor = 0.5 + 0.5 * (cordura / M.umbralCordura);
      this.proxima ??= ahora + azar(M.intervaloS) * 1000 * factor;
      if (ahora >= this.proxima) this.venir(ahora);
      return;
    }
    if (ahora < this.fin) return;
    if (this.fase === 'lejos') this.cambiar('cerca', ahora, azar(M.cercaMs));
    else if (this.fase === 'cerca') this.cambiar('encima', ahora, azar(M.encimaMs));
    else if (this.fase === 'encima') this.irse(ahora, 'superado');
    else this.cambiar('ausente', ahora, 0);
  }

  /** Empieza una visita ya (también para el panel de depuración) */
  venir(ahora = performance.now()): void {
    if (this.fase !== 'ausente') return;
    this.cambiar('lejos', ahora, azar(M.lejosMs));
  }

  /**
   * Has dado un paso. Devuelve true si te ha oído (estaba encima): la visita acaba con castigo.
   * En las demás fases caminar no pasa nada (aún).
   */
  moverse(ahora = performance.now()): boolean {
    if (this.fase !== 'encima') return false;
    this.irse(ahora, 'castigo');
    return true;
  }

  private irse(ahora: number, fin: FinVisita): void {
    this.cambiar('se-va', ahora, M.seVaMs, fin);
  }

  private cambiar(fase: FaseMonstruo, ahora: number, dur: number, fin?: FinVisita): void {
    this.fase = fase;
    this.inicio = ahora;
    this.fin = ahora + dur;
    if (fase === 'ausente') this.proxima = null;
    this.alCambiar?.(fase, fin);
  }
}
