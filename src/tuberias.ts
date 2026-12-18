// Escena del Nivel 2: un pasillo estrecho de hormigón lleno de tuberías, dibujado en canvas
// (ver lienzo.ts). Pared izquierda de bloques con pilastras, pared derecha forrada de tubos
// oxidados, fluorescentes en el techo pegados a la derecha. Cada paso avanza y todo se recicla.
//
// Los fluorescentes los lleva el mismo "director" que el almacén del Nivel 1 (CONFIG.luces):
// con cordura alta casi nunca fallan; cerca de 0 quedan pocos y llegan apagones.
// Además, `presencia(x)` (0–1) es el monstruo acercándose: las luces del fondo se apagan
// como si algo se las comiera de lejos hacia ti, y la imagen tiembla.
//
// Misma interfaz que Almacen: actualizar(cordura) cada frame, darPaso() con cada paso, `alCambiarApagon`.
import { CONFIG } from './config';
import { Lienzo, mezcla } from './lienzo';

const L = CONFIG.luces;
const T = CONFIG.tuberias;
const MOVIL = matchMedia('(pointer: coarse), (max-width: 899px)').matches;
const RODAJAS = MOVIL ? T.rodajasMovil : T.rodajas;
const FILAS = T.luces.filas;

const NEGRO = [5, 5, 5];
const SUELO = [104, 101, 92];
const TECHO = [46, 46, 43];
const PARED_IZQ = [100, 102, 95];
const PARED_DER = [82, 82, 76];
const LUZ = [236, 246, 255];
const APAGADO = [58, 60, 58];

type Modo = 'on' | 'off' | 'flicker';

interface Foco {
  /** 0 = encendido, 1 = apagado */
  osc: number;
  modo: Modo;
  hasta: number;
  sig: number;
  luego: 'on' | 'off';
}

const azar = (r: readonly [number, number]) => r[0] + Math.random() * (r[1] - r[0]);
const ahora = () => performance.now();
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

export class Tuberias {
  alCambiarApagon: ((activo: boolean) => void) | null = null;

  private readonly l: Lienzo;
  /** Estado de cada fluorescente, por índice absoluto (se reciclan al avanzar) */
  private readonly focos = new Map<number, Foco>();
  private avance = 0;
  private objetivo = 0;
  private ultimoFrame = ahora();
  private proximo = 0;
  private pendientes: { t: number; fn: () => void }[] = [];
  private enApagon = false;
  private ratioApagados = 0;
  /** El monstruo: 0 = no está, 1 = encima */
  private cerca = 0;
  private readonly reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(canvas: HTMLCanvasElement) {
    this.l = new Lienzo(canvas, T.fugaY);
  }

  get cantidad(): number {
    return FILAS;
  }

  estados(): Modo[] {
    return this.visibles().map((f) => f.modo);
  }

  darPaso(m: number = T.pasoM): void {
    this.objetivo += m;
  }

  /** Lo cerca que está el monstruo (0–1): apaga las luces del fondo y hace temblar la imagen */
  presencia(x: number): void {
    this.cerca = clamp01(x);
  }

  parpadear(i: number, ms: number, luego: 'on' | 'off' = 'on'): void {
    const f = this.visibles()[i];
    if (f) this.parpadearFoco(f, ms, luego);
  }

  apagar(i: number): void {
    this.parpadear(i, azar(L.apagarMs), 'off');
  }

  encender(i: number): void {
    this.parpadear(i, azar(L.encenderMs), 'on');
  }

  /** Todo a oscuras; las luces vuelven después, de atrás hacia delante */
  apagon(): void {
    const t = ahora();
    this.pendientes = [];
    const visibles = this.visibles();
    for (const f of visibles) this.parpadearFoco(f, azar(L.apagon.apagarMs), 'off');
    this.ratioApagados = 1;
    [...visibles].reverse().forEach((f, k) =>
      this.pendientes.push({
        t: t + L.apagon.volverTrasMs + k * L.apagon.escalonMs,
        fn: () => this.parpadearFoco(f, azar(L.encenderMs), 'on'),
      }),
    );
    this.pendientes.push({ t: t + L.apagon.volverTrasMs, fn: () => (this.ratioApagados = 0) });
    this.proximo = t + L.apagon.pausaDirectorMs;
  }

  encenderTodo(): void {
    this.pendientes = [];
    this.ratioApagados = 0;
    for (const f of this.focos.values()) {
      f.modo = 'on';
      f.osc = 0;
    }
    this.proximo = ahora() + L.apagon.pausaDirectorMs;
    this.revisarApagon();
  }

  actualizar(cordura: number): void {
    const t = ahora();
    const dt = Math.min((t - this.ultimoFrame) / 1000, 0.1);
    this.ultimoFrame = t;
    this.avance += (this.objetivo - this.avance) * Math.min(1, dt * T.suavizadoPaso);
    this.ejecutarPendientes(t);
    if (!this.reducido) this.director(t, cordura / CONFIG.cordura.max);
    for (const f of this.visibles()) this.avanzarFoco(f, t);
    this.revisarApagon();
    this.dibujar(t);
  }

  // ---- Interno: luces ----

  private base(): number {
    return Math.floor(this.avance / T.luces.separacion);
  }

  private foco(k: number): Foco {
    let f = this.focos.get(k);
    if (!f) {
      const off = Math.random() < this.ratioApagados;
      f = { osc: off ? 1 : 0, modo: off ? 'off' : 'on', hasta: 0, sig: 0, luego: 'on' };
      this.focos.set(k, f);
      for (const j of this.focos.keys()) if (j < k - FILAS * 2) this.focos.delete(j);
    }
    return f;
  }

  /** Focos de cerca a lejos, con su distancia a la cámara */
  private conDistancia(): { f: Foco; d: number }[] {
    const b = this.base();
    const r: { f: Foco; d: number }[] = [];
    for (let k = 0; k < FILAS + 1; k++) {
      const d = (b + k + 0.5) * T.luces.separacion - this.avance;
      if (d > 0) r.push({ f: this.foco(b + k), d });
    }
    return r.slice(0, FILAS);
  }

  private visibles(): Foco[] {
    return this.conDistancia().map((x) => x.f);
  }

  private parpadearFoco(f: Foco, ms: number, luego: 'on' | 'off'): void {
    f.modo = 'flicker';
    f.hasta = ahora() + ms;
    f.luego = luego;
    f.sig = 0;
  }

  private ejecutarPendientes(t: number): void {
    if (!this.pendientes.length) return;
    const listos = this.pendientes.filter((p) => p.t <= t);
    this.pendientes = this.pendientes.filter((p) => p.t > t);
    for (const p of listos) p.fn();
  }

  private avanzarFoco(f: Foco, t: number): void {
    if (f.modo === 'flicker') {
      if (t >= f.hasta) f.modo = f.luego;
      else {
        if (t >= f.sig) {
          f.osc = Math.random() < 0.55 ? 1 : Math.random() * 0.3;
          f.sig = t + azar(L.cambioParpadeoMs);
        }
        return;
      }
    }
    const apagado = f.modo === 'off';
    f.osc += ((apagado ? 1 : 0) - f.osc) * (apagado ? L.suavizadoApagar : L.suavizadoEncender);
  }

  private revisarApagon(): void {
    const todo = this.visibles().every((f) => f.modo === 'off' || (f.modo === 'flicker' && f.luego === 'off'));
    if (todo === this.enApagon) return;
    this.enApagon = todo;
    this.alCambiarApagon?.(todo);
  }

  private director(t: number, c: number): void {
    if (t < this.proximo) return;
    const D = L.director;
    c = clamp01(c);
    this.proximo = t + azar(D.intervaloMs) * (D.factorMin + c * (D.factorMax - D.factorMin));
    // Con el monstruo cerca el director no provoca apagones: ya da bastante miedo
    const umbral = L.apagon.umbralCordura / CONFIG.cordura.max;
    if (this.cerca === 0 && c < umbral && Math.random() < L.apagon.probConCordura0 * (1 - c / umbral)) {
      this.apagon();
      return;
    }
    const todos = this.visibles();
    const apagados = todos.filter((f) => f.modo === 'off');
    const encendidos = todos.filter((f) => f.modo === 'on');
    this.ratioApagados = (1 - c) ** D.exponente;
    const objetivo = Math.round(this.ratioApagados * todos.length);
    const alAzar = <X>(xs: X[]) => xs[Math.floor(Math.random() * xs.length)];
    if (apagados.length < objetivo && encendidos.length) this.parpadearFoco(alAzar(encendidos), azar(L.apagarMs), 'off');
    else if (apagados.length > objetivo) this.parpadearFoco(alAzar(apagados), azar(L.encenderMs), 'on');
    else if (Math.random() < D.probParpadeo + (1 - c) * D.probParpadeoExtra && encendidos.length) {
      this.parpadearFoco(alAzar(encendidos), azar(D.parpadeoMs), 'on');
    }
  }

  // ---- Interno: dibujo ----

  /** 0 = sin niebla, 1 = negro */
  private niebla(d: number): number {
    return clamp01((d - 2) / (T.fondo - 2)) ** 0.7;
  }

  /** Cuánta luz llega a la distancia d: luz ambiente más la de cada fluorescente cercano */
  private luzEn(d: number, focos: { luz: number; d: number }[]): number {
    let s = 0.07;
    for (const f of focos) {
      const z = (d - f.d) / 2.1;
      s += f.luz * 0.85 * Math.exp(-z * z);
    }
    return Math.min(1.15, s) * (1 - this.niebla(d));
  }

  /** Lo que el monstruo apaga: las luces más allá de esta distancia se van */
  private comidaPorMonstruo(d: number, t: number): number {
    if (this.cerca <= 0) return 1;
    const corte = T.fondo * (1 - 0.92 * this.cerca);
    const base = clamp01((corte - d) / 3);
    // Cerca del corte, las luces tiemblan
    const temblor = d > corte - 4 ? 0.6 + 0.4 * Math.sin(t / 37 + d * 13) : 1;
    return base * temblor;
  }

  private dibujar(t: number): void {
    const { l } = this;
    const c = l.ctx;
    l.medir();
    const { anchoMedio: hw, suelo: yf, techo: yc, fondo, cerca } = T;

    // Temblor de cámara con el monstruo cerca
    const cx0 = l.cx;
    const cy0 = l.cy;
    if (this.cerca > 0.3 && !this.reducido) {
      const k = (this.cerca - 0.3) * l.H * 0.006;
      l.cx += Math.sin(t / 23) * k + (Math.random() - 0.5) * k;
      l.cy += Math.cos(t / 31) * k;
    }

    const focos = this.conDistancia().map(({ f, d }) => ({
      d,
      luz: (1 - f.osc) * this.comidaPorMonstruo(d, t),
    }));
    const tono = (base: readonly number[], d: number, extra = 1) =>
      mezcla(NEGRO, base, clamp01(this.luzEn(d, focos) * extra));

    c.fillStyle = mezcla(NEGRO, NEGRO, 0);
    c.fillRect(0, 0, l.W, l.H);

    // Todo lo que se dibuja, ordenado de lejos a cerca
    const capas: { d: number; fn: () => void }[] = [];
    const N = RODAJAS;
    for (let i = 0; i < N; i++) {
      const d1 = cerca * (fondo / cerca) ** (i / N);
      const d2 = cerca * (fondo / cerca) ** ((i + 1) / N) * 1.01;
      const dm = (d1 + d2) / 2;
      capas.push({
        d: dm,
        fn: () => {
          l.poligono([[-hw, yf, d1], [hw, yf, d1], [hw, yf, d2], [-hw, yf, d2]], tono(SUELO, dm, 0.95));
          l.poligono([[-hw, yc, d1], [hw, yc, d1], [hw, yc, d2], [-hw, yc, d2]], tono(TECHO, dm, 0.8));
          // Pared izquierda: bloques de hormigón en franjas, la parte baja más húmeda
          l.poligono([[-hw, yc, d1], [-hw, yf, d1], [-hw, yf, d2], [-hw, yc, d2]], tono(PARED_IZQ, dm, 0.85));
          for (let y = yc + T.bloque; y < yf; y += T.bloque * 2) {
            const y2 = Math.min(yf, y + T.bloque);
            l.poligono([[-hw, y, d1], [-hw, y2, d1], [-hw, y2, d2], [-hw, y, d2]], tono(PARED_IZQ, dm, y > 0.5 ? 0.62 : 0.76));
          }
          l.poligono([[hw, yc, d1], [hw, yf, d1], [hw, yf, d2], [hw, yc, d2]], tono(PARED_DER, dm, 0.7));
          // Tuberías: cilindros, con la cara de arriba iluminada y la de abajo en sombra
          for (const tb of T.tubos) this.tubo(tb, d1, d2, (base, k) => tono(base, dm, k));
        },
      });
    }

    // Pilastras de la pared izquierda: cara frontal y cara que mira al pasillo
    const P = T.pilastras;
    for (const d of this.repetir(P.separacion)) {
      const xi = -hw + P.saliente;
      capas.push({
        d: d - 0.001,
        fn: () => {
          l.poligono([[xi, yc, d], [xi, yf, d], [xi, yf, d + P.grosor], [xi, yc, d + P.grosor]], tono(PARED_IZQ, d, 0.95));
          l.poligono([[-hw, yc, d], [xi, yc, d], [xi, yf, d], [-hw, yf, d]], tono(PARED_IZQ, d, 0.7));
          // Zócalo húmedo
          l.poligono([[xi, yf - 0.35, d], [xi, yf, d], [xi, yf, d + P.grosor], [xi, yf - 0.35, d + P.grosor]], tono(PARED_IZQ, d, 0.55));
        },
      });
    }

    // Abrazaderas de las tuberías gruesas
    for (const d of this.repetir(T.abrazaderas, 0.7)) {
      capas.push({
        d: d - 0.002,
        fn: () => {
          for (const tb of T.tubos) {
            if (tb.r < 0.1) continue;
            const x = tb.pared === 'der' ? hw - tb.r - 0.03 : -hw + tb.r + 0.03;
            const e = tb.r * 1.12;
            l.poligono([[x, tb.y - e, d], [x, tb.y + e, d], [x, tb.y + e, d + 0.09], [x, tb.y - e, d + 0.09]], tono(tb.color, d, 0.42));
          }
        },
      });
    }

    // Fluorescentes y su charco de luz en el suelo
    const F = T.luces;
    for (const { d, luz } of focos) {
      if (d - F.largo / 2 < cerca || d > fondo) continue;
      const n = this.niebla(d);
      capas.push({
        d: d + 2.5,
        fn: () => {
          if (luz < 0.02) return;
          const pc = l.p(F.x * 0.3, yf, d);
          const rx = (2.2 * l.f) / d;
          const ry = Math.max(1, rx * (yf / d) * 0.9);
          c.save();
          c.translate(pc.x, pc.y);
          c.scale(1, ry / rx);
          const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
          g.addColorStop(0, `rgba(200,212,205,${(0.16 * luz * (1 - n)).toFixed(3)})`);
          g.addColorStop(1, 'rgba(200,212,205,0)');
          c.fillStyle = g;
          c.fillRect(-rx, -rx, rx * 2, rx * 2);
          c.restore();
        },
      });
      capas.push({
        d: d - 0.003,
        fn: () => {
          const y = yc + 0.03;
          const a = d - F.largo / 2;
          const b = d + F.largo / 2;
          if (luz > 0.02) {
            const ph = l.p(F.x, y, d);
            const r = (1.1 * l.f) / d;
            const hg = c.createRadialGradient(ph.x, ph.y, 0, ph.x, ph.y, r);
            hg.addColorStop(0, `rgba(215,235,250,${(0.28 * luz * (1 - n)).toFixed(3)})`);
            hg.addColorStop(1, 'rgba(215,235,250,0)');
            c.fillStyle = hg;
            c.fillRect(ph.x - r, ph.y - r, r * 2, r * 2);
          }
          const col = APAGADO.map((v, i) => v + (LUZ[i] - v) * luz);
          for (const dx of [-F.ancho * 1.6, F.ancho * 1.6]) {
            const x = F.x + dx;
            l.poligono([[x - F.ancho, y, a], [x + F.ancho, y, a], [x + F.ancho, y, b], [x - F.ancho, y, b]], mezcla(NEGRO, col, 1 - n));
          }
        },
      });
    }

    capas.sort((a, b) => b.d - a.d);
    for (const capa of capas) capa.fn();

    // Fondo: negro donde se pierde la vista
    const a = l.p(-hw, yc, fondo);
    const b = l.p(hw, yf, fondo);
    c.fillStyle = '#030303';
    c.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);

    l.cx = cx0;
    l.cy = cy0;
  }

  /**
   * Un tramo de tubería entre d1 y d2: la mitad del cilindro que mira al pasillo, en franjas
   * con su propia luz (más luz arriba). Los tubos finos van en una sola franja.
   */
  private tubo(
    tb: (typeof T.tubos)[number],
    d1: number,
    d2: number,
    tono: (base: readonly number[], k: number) => string,
  ): void {
    const der = tb.pared === 'der';
    const xc = der ? T.anchoMedio - tb.r : -T.anchoMedio + tb.r;
    if (tb.r < 0.1) {
      this.l.poligono([[xc, tb.y - tb.r, d1], [xc, tb.y + tb.r, d1], [xc, tb.y + tb.r, d2], [xc, tb.y - tb.r, d2]], tono(tb.color, 0.95));
      return;
    }
    // Ángulo de la normal: de abajo (π/2) a arriba (3π/2) pasando por el lado que mira al pasillo
    const SEG = 5;
    for (let i = 0; i < SEG; i++) {
      const a0 = Math.PI / 2 + (Math.PI * i) / SEG;
      const a1 = Math.PI / 2 + (Math.PI * (i + 1)) / SEG;
      const am = (a0 + a1) / 2;
      const sx = der ? 1 : -1;
      const x0 = xc + sx * tb.r * Math.cos(a0);
      const y0 = tb.y + tb.r * Math.sin(a0);
      const x1 = xc + sx * tb.r * Math.cos(a1);
      const y1 = tb.y + tb.r * Math.sin(a1);
      const luz = 0.38 + 0.9 * Math.max(0, -Math.sin(am)) + 0.15 * Math.max(0, -Math.cos(am));
      this.l.poligono([[x0, y0, d1], [x1, y1, d1], [x1, y1, d2], [x0, y0, d2]], tono(tb.color, luz));
    }
  }

  /** Distancias de algo que se repite cada `s` metros (de cerca a lejos) */
  private repetir(s: number, desfase = 0): number[] {
    const r: number[] = [];
    const o = (((this.avance + desfase) % s) + s) % s;
    for (let d = s - o; d < T.fondo; d += s) if (d > T.cerca) r.push(d);
    return r;
  }
}
