// Base de las escenas dibujadas en canvas (pasillo del Nivel 0 y almacén del Nivel 1).
//
// Por qué canvas y no planos 3D de CSS: cada plano 3D es una capa en la memoria gráfica, del tamaño
// del plano × la densidad de la pantalla al cuadrado. En un iPhone eso eran cientos de MB y el navegador
// cerraba la pestaña. Un canvas es una sola imagen del tamaño de la pantalla y funciona en cualquier móvil.
//
// Mundo en "metros": x a la derecha, y hacia ABAJO (el ojo está en y = 0), d = distancia hacia delante.

import { CONFIG } from './config';

export interface Punto {
  x: number;
  y: number;
}

export class Lienzo {
  readonly ctx: CanvasRenderingContext2D;
  W = 0;
  H = 0;
  /** Punto de fuga y distancia focal (px de canvas) */
  cx = 0;
  cy = 0;
  f = 0;
  private readonly canvas: HTMLCanvasElement;
  private readonly fugaY: number;

  constructor(canvas: HTMLCanvasElement, fugaY: number) {
    this.canvas = canvas;
    this.fugaY = fugaY;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.medir();
  }

  /** Ajusta el canvas a su tamaño en pantalla. Devuelve true si cambió */
  medir(): boolean {
    const R = CONFIG.rendimiento;
    const movil = matchMedia('(pointer: coarse), (max-width: 899px)').matches;
    const dpr = Math.min(devicePixelRatio || 1, movil ? R.densidadMaxMovil : R.densidadMaxEscritorio);
    const w = Math.max(1, Math.round(this.canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
    if (w === this.W && h === this.H) return false;
    this.canvas.width = this.W = w;
    this.canvas.height = this.H = h;
    this.cx = w / 2;
    this.cy = h * this.fugaY;
    // Foco según la altura, pero sin que en pantallas apaisadas el pasillo se vea estrecho
    this.f = Math.max(h * 0.9, w * 0.62);
    return true;
  }

  p(x: number, y: number, d: number): Punto {
    const k = this.f / d;
    return { x: this.cx + x * k, y: this.cy + y * k };
  }

  /** Rellena el polígono de puntos del mundo [x, y, d] */
  poligono(pts: readonly (readonly [number, number, number])[], estilo: string | CanvasGradient): void {
    const c = this.ctx;
    c.beginPath();
    pts.forEach(([x, y, d], i) => {
      const q = this.p(x, y, d);
      if (i) c.lineTo(q.x, q.y);
      else c.moveTo(q.x, q.y);
    });
    c.closePath();
    c.fillStyle = estilo;
    c.fill();
  }
}

/** Mezcla un color [r, g, b] hacia otro: t = 0 → a, t = 1 → b */
export function mezcla(a: readonly number[], b: readonly number[], t: number, alfa = 1): string {
  const m = (i: number) => Math.round(a[i] + (b[i] - a[i]) * t);
  return alfa >= 1 ? `rgb(${m(0)},${m(1)},${m(2)})` : `rgba(${m(0)},${m(1)},${m(2)},${alfa.toFixed(3)})`;
}
