// Bucle del Nivel 3 (sin DOM): el pasillo del acuario se repite cada CONFIG.acuario.largo metros.
// En algunas vueltas UNA pieza cambia. Si la enfocas, bajas un nivel de Profundidad; si enfocas algo
// que sigue igual, vuelves al principio del bucle. Con poca cordura aparecen cambios falsos, que se
// delatan porque la imagen vuelve a la normalidad un instante cada poco.
import { CONFIG } from './config';

const B = CONFIG.acuario.bucle;

/** Lo que puede cambiar en el pasillo */
export const PIEZAS = ['salida', 'grieta', 'banco', 'cartel'] as const;
export type Pieza = (typeof PIEZAS)[number];

export interface Vuelta {
  /** Pieza que de verdad ha cambiado en esta vuelta */
  cambio: Pieza | null;
  /** Pieza que parece cambiada, pero no lo está */
  falso: Pieza | null;
}

export type FinEnfoque = 'acierto' | 'falso' | 'fallo';

export class Bucle {
  private readonly vueltas = new Map<number, Vuelta>();
  /** Vueltas seguidas sin cambio: a las `maxSinCambio` toca uno seguro */
  private sinCambio = 0;
  private ultimo: Pieza | null = null;

  /** La vuelta k. Se decide la primera vez que se ve, y ya no cambia mientras la recorres */
  vuelta(k: number, cordura: number): Vuelta {
    let v = this.vueltas.get(k);
    if (!v) this.vueltas.set(k, (v = this.crear(k, cordura)));
    return v;
  }

  enfocar(k: number, pieza: Pieza): FinEnfoque {
    const v = this.vueltas.get(k);
    if (v?.cambio === pieza) return 'acierto';
    return v?.falso === pieza ? 'falso' : 'fallo';
  }

  /** Olvida desde la vuelta k: se volverán a decidir (al volver al principio) */
  olvidarDesde(k: number): void {
    for (const j of this.vueltas.keys()) if (j >= k) this.vueltas.delete(j);
  }

  /** Obliga a que cambie una pieza en la vuelta k (depuración) */
  forzar(k: number, pieza: Pieza): void {
    this.vueltas.set(k, { cambio: pieza, falso: null });
  }

  private crear(k: number, cordura: number): Vuelta {
    this.vueltas.delete(k - 3);
    // La primera vuelta es siempre normal: enseña cómo es el pasillo
    if (k <= 0) return { cambio: null, falso: null };
    if (this.sinCambio >= B.maxSinCambio || Math.random() < B.probCambio) {
      this.sinCambio = 0;
      return { cambio: (this.ultimo = this.alAzar(this.ultimo)), falso: null };
    }
    this.sinCambio++;
    const miente = cordura < B.umbralFalsos && Math.random() < B.probFalso;
    return { cambio: null, falso: miente ? this.alAzar(null) : null };
  }

  /** Una pieza al azar, distinta de la última que cambió */
  private alAzar(salvo: Pieza | null): Pieza {
    const xs = PIEZAS.filter((p) => p !== salvo);
    return xs[Math.floor(Math.random() * xs.length)];
  }
}
