// Escena del Nivel 1: un almacén de hormigón infinito dibujado en canvas (ver lienzo.ts),
// con la misma lógica que el pasillo del Nivel 0 (cada paso avanza y las filas se reciclan).
//
// Cada fila tiene columnas y tubos fluorescentes. Un tubo apagado se apaga DEL TODO:
// el tubo queda gris, desaparece su charco de luz en el suelo mojado y las columnas
// de alrededor se quedan a oscuras. El "director" es el mismo que el de luces.ts:
// con cordura alta casi nunca pasa nada; cerca de 0 quedan pocas luces y llegan apagones.
//
// Sin lógica del juego: quien la usa llama a actualizar(cordura) cada frame y darPaso()
// con cada paso, y se entera de los apagones con `alCambiarApagon`.
import { CONFIG } from './config';
import { Lienzo, mezcla } from './lienzo';

const L = CONFIG.luces;
const G = CONFIG.almacen;
const MOVIL = matchMedia('(pointer: coarse), (max-width: 899px)').matches;
const FILAS = MOVIL ? G.filasMovil : G.filas;

const HORMIGON = [84, 88, 82];
const TUBO_APAGADO = [52, 55, 53];
const LUZ = [236, 248, 255];

type Modo = 'on' | 'off' | 'flicker';

interface Tubo {
  /** 0 = encendido, 1 = apagado */
  osc: number;
  modo: Modo;
  hasta: number;
  sig: number;
  luego: 'on' | 'off';
}

const azar = (r: readonly [number, number]) => r[0] + Math.random() * (r[1] - r[0]);
const ahora = () => performance.now();
const TUBOS_POR_FILA = G.tubosX.length;


export class Almacen {
  alCambiarApagon: ((activo: boolean) => void) | null = null;

  private readonly l: Lienzo;
  /** Estado de cada tubo, por fila absoluta (las filas se reciclan al avanzar) */
  private readonly tubos = new Map<number, Tubo[]>();
  /** Avance de la cámara (px) y hacia dónde va */
  private avance = 0;
  private objetivo = 0;
  private ultimoFrame = ahora();
  private proximo = 0;
  private pendientes: { t: number; fn: () => void }[] = [];
  private enApagon = false;
  /** Proporción de tubos apagados que quiere el director (para las filas nuevas) */
  private ratioApagados = 0;
  private readonly reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(canvas: HTMLCanvasElement) {
    this.l = new Lienzo(canvas, G.fugaY);
  }

  get cantidad(): number {
    return FILAS * TUBOS_POR_FILA;
  }

  estados(): Modo[] {
    const fila0 = this.filaBase();
    const r: Modo[] = [];
    for (let k = 0; k < FILAS; k++) for (const t of this.fila(fila0 + k)) r.push(t.modo);
    return r;
  }

  /** Un paso: la cámara avanza `px` */
  darPaso(px: number = G.pasoM): void {
    this.objetivo += px;
  }

  // ---- Acciones sobre un tubo (i = posición entre los visibles, de cerca a lejos) ----

  parpadear(i: number, ms: number, luego: 'on' | 'off' = 'on'): void {
    const t = this.tuboVisible(i);
    if (t) this.parpadearTubo(t, ms, luego);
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
    for (const tubo of visibles) this.parpadearTubo(tubo, azar(L.apagon.apagarMs), 'off');
    // Las filas nuevas que entren también llegan apagadas mientras dure
    this.ratioApagados = 1;
    const lejosPrimero = [...visibles].reverse();
    lejosPrimero.forEach((tubo, k) =>
      this.pendientes.push({
        t: t + L.apagon.volverTrasMs + Math.floor(k / TUBOS_POR_FILA) * L.apagon.escalonMs,
        fn: () => this.parpadearTubo(tubo, azar(L.encenderMs), 'on'),
      }),
    );
    this.pendientes.push({ t: t + L.apagon.volverTrasMs, fn: () => (this.ratioApagados = 0) });
    this.proximo = t + L.apagon.pausaDirectorMs;
  }

  encenderTodo(): void {
    this.pendientes = [];
    this.ratioApagados = 0;
    for (const fila of this.tubos.values())
      for (const t of fila) {
        t.modo = 'on';
        t.osc = 0;
      }
    this.proximo = ahora() + L.apagon.pausaDirectorMs;
    this.revisarApagon();
  }

  actualizar(cordura: number): void {
    const t = ahora();
    const dt = Math.min((t - this.ultimoFrame) / 1000, 0.1);
    this.ultimoFrame = t;
    this.avance += (this.objetivo - this.avance) * Math.min(1, dt * G.suavizadoPaso);
    this.ejecutarPendientes(t);
    if (!this.reducido) this.director(t, cordura / CONFIG.cordura.max);
    for (const t2 of this.visibles()) this.avanzarTubo(t2, t);
    this.revisarApagon();
    this.dibujar();
  }

  // ---- Interno ----

  private filaBase(): number {
    return Math.floor(this.avance / G.separacion);
  }

  private fila(r: number): Tubo[] {
    let f = this.tubos.get(r);
    if (!f) {
      f = Array.from({ length: TUBOS_POR_FILA }, () => {
        const off = Math.random() < this.ratioApagados;
        return { osc: off ? 1 : 0, modo: off ? 'off' : 'on', hasta: 0, sig: 0, luego: 'on' } as Tubo;
      });
      this.tubos.set(r, f);
      // Las filas que ya quedaron detrás se olvidan
      for (const k of this.tubos.keys()) if (k < r - FILAS * 2) this.tubos.delete(k);
    }
    return f;
  }

  private visibles(): Tubo[] {
    const base = this.filaBase();
    const r: Tubo[] = [];
    for (let k = 0; k < FILAS; k++) r.push(...this.fila(base + k));
    return r;
  }

  private tuboVisible(i: number): Tubo | undefined {
    return this.visibles()[i];
  }

  private parpadearTubo(t: Tubo, ms: number, luego: 'on' | 'off'): void {
    t.modo = 'flicker';
    t.hasta = ahora() + ms;
    t.luego = luego;
    t.sig = 0;
  }

  private ejecutarPendientes(t: number): void {
    if (!this.pendientes.length) return;
    const listos = this.pendientes.filter((p) => p.t <= t);
    this.pendientes = this.pendientes.filter((p) => p.t > t);
    for (const p of listos) p.fn();
  }

  private avanzarTubo(f: Tubo, t: number): void {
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
    c = Math.min(1, Math.max(0, c));
    this.proximo = t + azar(D.intervaloMs) * (D.factorMin + c * (D.factorMax - D.factorMin));

    const umbral = L.apagon.umbralCordura / CONFIG.cordura.max;
    if (c < umbral && Math.random() < L.apagon.probConCordura0 * (1 - c / umbral)) {
      this.apagon();
      return;
    }

    const todos = this.visibles();
    const apagados = todos.filter((f) => f.modo === 'off');
    const encendidos = todos.filter((f) => f.modo === 'on');
    this.ratioApagados = (1 - c) ** D.exponente;
    const objetivo = Math.round(this.ratioApagados * todos.length);
    const alAzar = <T>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

    if (apagados.length < objetivo && encendidos.length) this.parpadearTubo(alAzar(encendidos), azar(L.apagarMs), 'off');
    else if (apagados.length > objetivo) this.parpadearTubo(alAzar(apagados), azar(L.encenderMs), 'on');
    else if (Math.random() < D.probParpadeo + (1 - c) * D.probParpadeoExtra && encendidos.length) {
      this.parpadearTubo(alAzar(encendidos), azar(D.parpadeoMs), 'on');
    }
  }

  private dibujar(): void {
    const { l } = this;
    const c = l.ctx;
    l.medir();
    const base = this.filaBase();
    const local = this.avance - base * G.separacion;

    // Luz de cada fila (media de sus tubos) y luz ambiente
    const luzFila: number[] = [];
    for (let k = 0; k < FILAS; k++) {
      const on = this.fila(base + k).map((t) => 1 - t.osc);
      luzFila.push(on.reduce((a, b) => a + b, 0) / on.length);
    }
    const amb = 0.06 + 0.94 * (luzFila.reduce((a, b) => a + b, 0) / FILAS);

    // Fondo: techo oscuro, negro en el horizonte, suelo mojado
    const g = c.createLinearGradient(0, 0, 0, l.H);
    const tono = (v: number) => Math.round(v * amb);
    g.addColorStop(0, `rgb(${tono(13)},${tono(15)},${tono(15)})`);
    g.addColorStop(0.3, `rgb(${tono(21)},${tono(24)},${tono(23)})`);
    g.addColorStop(0.45, '#050606');
    g.addColorStop(0.52, `rgb(${tono(10)},${tono(12)},${tono(11)})`);
    g.addColorStop(0.8, `rgb(${tono(20)},${tono(23)},${tono(22)})`);
    g.addColorStop(1, `rgb(${tono(26)},${tono(29)},${tono(28)})`);
    c.fillStyle = g;
    c.fillRect(0, 0, l.W, l.H);

    const { sueloY: yf, techoY: yc, anchoColumna: cw } = G;
    for (let k = FILAS - 1; k >= 0; k--) {
      const d = G.distanciaCerca + k * G.separacion - local;
      if (d < 0.3) continue;
      const lejania = Math.min(1, Math.max(0, d / (FILAS * G.separacion)));
      const vis = Math.max(0, 1 - lejania * 1.05) ** 1.4;
      if (vis < 0.01) continue;
      const tubos = this.fila(base + k);
      const lf = (luzFila[k] * 2 + (luzFila[k - 1] ?? luzFila[k]) + (luzFila[k + 1] ?? luzFila[k])) / 4;

      // Charcos de luz en el suelo mojado, con el reflejo del tubo
      G.tubosX.forEach((x, j) => {
        const a = (1 - tubos[j].osc) * vis;
        if (a < 0.01) return;
        const cerca = Math.max(0.3, d - G.charco[1]);
        const pc = l.p(x, yf, d);
        const pn = l.p(x, yf, cerca);
        const pf = l.p(x, yf, d + G.charco[1]);
        const rx = (G.charco[0] * l.f) / d;
        const ry = Math.max(1, (pn.y - pf.y) / 2);
        const cy = (pn.y + pf.y) / 2;
        c.save();
        c.translate(pc.x, cy);
        c.scale(1, ry / rx);
        const rg = c.createRadialGradient(0, 0, 0, 0, 0, rx);
        rg.addColorStop(0, `rgba(150,168,165,${(0.3 * a).toFixed(3)})`);
        rg.addColorStop(0.45, `rgba(150,168,165,${(0.07 * a).toFixed(3)})`);
        rg.addColorStop(1, 'rgba(150,168,165,0)');
        c.fillStyle = rg;
        c.fillRect(-rx, -rx, rx * 2, rx * 2);
        c.scale(0.06, 1);
        const rr = c.createRadialGradient(0, 0, 0, 0, 0, rx);
        rr.addColorStop(0, `rgba(225,242,250,${(0.4 * a).toFixed(3)})`);
        rr.addColorStop(1, 'rgba(225,242,250,0)');
        c.fillStyle = rr;
        c.fillRect(-rx, -rx, rx * 2, rx * 2);
        c.restore();
      });

      // Tubos: apagados son un tubo gris, sin brillo ni halo
      G.tubosX.forEach((x, j) => {
        const on = 1 - tubos[j].osc;
        const lt = G.largoTubo / 2;
        if (d - lt < 0.3) return;
        if (on > 0.01) {
          const ph = l.p(x, yc + 0.35, d);
          const r = (0.9 * l.f) / d;
          const hg = c.createRadialGradient(ph.x, ph.y, 0, ph.x, ph.y, r);
          hg.addColorStop(0, `rgba(215,235,250,${(0.22 * on * vis).toFixed(3)})`);
          hg.addColorStop(1, 'rgba(215,235,250,0)');
          c.fillStyle = hg;
          c.fillRect(ph.x - r, ph.y - r, r * 2, r * 2);
        }
        const col = TUBO_APAGADO.map((v, i) => v + (LUZ[i] - v) * on);
        l.poligono(
          [[x - G.anchoTubo, yc + 0.04, d - lt], [x + G.anchoTubo, yc + 0.04, d - lt], [x + G.anchoTubo, yc + 0.04, d + lt], [x - G.anchoTubo, yc + 0.04, d + lt]],
          mezcla([3, 4, 4], col, vis),
        );
      });

      // Columnas: cara que mira al centro y cara frontal, con la luz de su fila
      const luz = vis * (0.03 + 0.85 * lf);
      const luzLado = vis * (0.04 + 0.6 * lf);
      for (const x of G.columnasX) {
        if (d - cw < 0.3) continue;
        const xi = x > 0 ? x - cw : x + cw;
        l.poligono([[xi, yc, d - cw], [xi, yf, d - cw], [xi, yf, d + cw], [xi, yc, d + cw]], mezcla([3, 4, 4], HORMIGON, luzLado * 0.8));
        const a = l.p(x - cw, yc, d - cw);
        const b = l.p(x + cw, yf, d - cw);
        const cg = c.createLinearGradient(a.x, 0, b.x, 0);
        cg.addColorStop(0, mezcla([3, 4, 4], [60, 63, 59], luz));
        cg.addColorStop(0.45, mezcla([3, 4, 4], [80, 83, 77], luz));
        cg.addColorStop(1, mezcla([3, 4, 4], [54, 57, 53], luz));
        c.fillStyle = cg;
        c.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
        // La base, mojada y más oscura
        const base2 = l.p(x - cw, yf - 0.5, d - cw);
        c.fillStyle = 'rgba(0,0,0,0.3)';
        c.fillRect(a.x, base2.y, b.x - a.x, b.y - base2.y);
      }
    }
  }
}
