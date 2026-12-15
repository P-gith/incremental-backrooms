// Apagones del Nivel 0. El vestíbulo no tiene escena con focos (luces.ts), así que
// el apagón es un estado simple: aviso (parpadeo) → oscuridad → vuelve la luz.
// Sin DOM: quien lo usa se entera con `alCambiar` y pinta lo que toque.
import { CONFIG } from './config';

const P = CONFIG.puerta.apagon;
const azar = (r: readonly [number, number]) => r[0] + Math.random() * (r[1] - r[0]);

export type FaseApagon = 'luz' | 'aviso' | 'oscuro';

export class ApagonNivel0 {
  /** Se llama en cada cambio de fase */
  alCambiar: ((fase: FaseApagon) => void) | null = null;
  fase: FaseApagon = 'luz';
  /** Momento (ms) del próximo cambio; en 'luz', del próximo apagón (null = sin programar) */
  private siguiente: number | null = null;

  get aOscuras(): boolean {
    return this.fase === 'oscuro';
  }

  /**
   * Llamar una vez por frame. `posible`: se dan las condiciones (puerta a la vista, Nivel 0…).
   * Con la cordura bajo el umbral programa apagones; cuanto más baja, más seguidos.
   */
  actualizar(ahora: number, cordura: number, posible: boolean): void {
    if (this.fase === 'luz') {
      if (!posible || cordura >= P.umbralCordura) {
        this.siguiente = null;
        return;
      }
      const factor = 0.5 + 0.5 * (cordura / P.umbralCordura);
      this.siguiente ??= ahora + azar(P.intervaloS) * 1000 * factor;
      if (ahora >= this.siguiente) this.empezar(ahora);
      return;
    }
    if (!posible) {
      this.terminar();
      return;
    }
    if (this.siguiente !== null && ahora >= this.siguiente) {
      if (this.fase === 'aviso') this.cambiar('oscuro', ahora + azar(P.duracionMs));
      else this.terminar();
    }
  }

  /** Empieza un apagón ya (con su parpadeo de aviso) */
  empezar(ahora = performance.now()): void {
    if (this.fase !== 'luz') return;
    this.cambiar('aviso', ahora + P.avisoMs);
  }

  /** Vuelve la luz y se programa el siguiente apagón desde cero */
  terminar(): void {
    if (this.fase === 'luz') return;
    this.cambiar('luz', null);
  }

  private cambiar(fase: FaseApagon, siguiente: number | null): void {
    this.fase = fase;
    this.siguiente = siguiente;
    this.alCambiar?.(fase);
  }
}
