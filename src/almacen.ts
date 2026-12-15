// Escena del Nivel 1: un almacén de hormigón infinito hecho con planos 3D de CSS,
// con la misma lógica que el pasillo del Nivel 0 (cada paso avanza y las filas se reciclan).
//
// Cada fila tiene columnas y tubos fluorescentes. Un tubo apagado se apaga DEL TODO:
// el tubo queda gris, desaparece su charco de luz en el suelo mojado y las columnas
// de alrededor se quedan a oscuras. El "director" es el mismo que el de luces.ts:
// con cordura alta casi nunca pasa nada; cerca de 0 quedan pocas luces y llegan apagones.
//
// Sin lógica del juego: quien la usa llama a actualizar(cordura) cada frame y avanzar()
// con cada paso, y se entera de los apagones con `alCambiarApagon`.
import { CONFIG } from './config';

const L = CONFIG.luces;
const G = CONFIG.almacen;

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

  private readonly raiz: HTMLElement;
  private readonly filas: HTMLElement[] = [];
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

  constructor(contenedor: HTMLElement) {
    this.raiz = contenedor;
    contenedor.replaceChildren();
    const mundo = document.createElement('div');
    mundo.className = 'a-mundo';
    for (let k = 0; k < G.filas; k++) {
      const fila = document.createElement('div');
      fila.className = 'a-fila';
      fila.innerHTML =
        G.columnasX
          .map(
            (x) => `<i class="a-col" style="--x:${x}px"></i><i class="a-col-lado ${x > 0 ? 'izq' : 'der'}" style="--x:${x}px"></i>`,
          )
          .join('') +
        G.tubosX
          .map(
            (x, j) =>
              `<i class="a-charco" style="--x:${x}px;--on:var(--l${j})"></i><i class="a-tubo" style="--x:${x}px;--on:var(--l${j})"></i><i class="a-halo" style="--x:${x}px;--on:var(--l${j})"></i>`,
          )
          .join('');
      this.filas.push(fila);
      mundo.append(fila);
    }
    contenedor.append(mundo);
    this.raiz.style.setProperty('--suelo-y', G.sueloY + 'px');
    this.raiz.style.setProperty('--techo-y', G.techoY + 'px');
  }

  get cantidad(): number {
    return G.filas * TUBOS_POR_FILA;
  }

  estados(): Modo[] {
    const fila0 = this.filaBase();
    const r: Modo[] = [];
    for (let k = 0; k < G.filas; k++) for (const t of this.fila(fila0 + k)) r.push(t.modo);
    return r;
  }

  /** Un paso: la cámara avanza `px` */
  darPaso(px: number = G.pasoPx): void {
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
      for (const k of this.tubos.keys()) if (k < r - G.filas * 2) this.tubos.delete(k);
    }
    return f;
  }

  private visibles(): Tubo[] {
    const base = this.filaBase();
    const r: Tubo[] = [];
    for (let k = 0; k < G.filas; k++) r.push(...this.fila(base + k));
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

  /** Último valor escrito de cada propiedad: no se toca el DOM si no cambia (menos trabajo por frame) */
  private escrito = new WeakMap<HTMLElement, Map<string, string>>();
  private poner(el: HTMLElement, prop: string, valor: string): void {
    let m = this.escrito.get(el);
    if (!m) this.escrito.set(el, (m = new Map()));
    if (m.get(prop) === valor) return;
    m.set(prop, valor);
    if (prop === 'transform') el.style.transform = valor;
    else el.style.setProperty(prop, valor);
  }

  private dibujar(): void {
    const base = this.filaBase();
    const local = this.avance - base * G.separacion;
    let total = 0;
    const luzFila: number[] = [];
    for (let k = 0; k < G.filas; k++) {
      const on = this.fila(base + k).map((t) => 1 - t.osc);
      luzFila.push(on.reduce((a, b) => a + b, 0) / on.length);
      total += luzFila[k];
      const el = this.filas[k];
      const z = -k * G.separacion + local + G.zCerca;
      // Niebla: lo lejano se funde con el negro
      const lejania = Math.min(1, Math.max(0, -z / (G.filas * G.separacion)));
      const vis = Math.max(0, 1 - lejania * 1.05) ** 1.4;
      this.poner(el, 'transform', `translate3d(0, 0, ${z.toFixed(1)}px)`);
      this.poner(el, '--vis', vis.toFixed(2));
      on.forEach((v, j) => this.poner(el, '--l' + j, v.toFixed(2)));
    }
    // Las columnas reciben la luz de su fila y de las vecinas
    for (let k = 0; k < G.filas; k++) {
      const vecinas = (luzFila[k] * 2 + (luzFila[k - 1] ?? luzFila[k]) + (luzFila[k + 1] ?? luzFila[k])) / 4;
      this.poner(this.filas[k], '--lf', vecinas.toFixed(2));
    }
    this.poner(this.raiz, '--amb', (0.06 + 0.94 * (total / G.filas)).toFixed(2));
  }
}
