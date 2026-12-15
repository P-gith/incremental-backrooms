// Iluminación de la escena de fondo de un nivel (portado de docs/demo-luces.html).
//
// Se dibuja la imagen normal y encima, por cada foco apagado, un trozo de la capa
// oscura con forma de su charco de luz. Cada foco puede estar encendido, apagado o
// parpadeando hacia uno de los dos estados. El "director" decide los fallos según
// la cordura: con cordura alta casi nunca pasa nada; cerca de 0 solo quedan las
// luces fijas del fondo y, a veces, un apagón total.
//
// Sin DOM fuera del canvas: la clase no sabe nada del juego ni del audio. Quien la
// usa se entera de los apagones con `alCambiarApagon`.
import { CONFIG } from './config';

const L = CONFIG.luces;

/** Un foco tal como se define en CONFIG.niveles */
export interface DefFoco {
  /** Posición en la imagen, de 0 a 1 */
  x: number;
  y: number;
  /** Tamaño aparente: 1 = cerca, 0.1 = al fondo */
  s: number;
  /** El director nunca la apaga sola */
  fija?: boolean;
}

/** Lo que hace falta para montar la escena de un nivel */
export interface DefEscena {
  imagen: string;
  imagenOscura: string;
  focos: readonly DefFoco[];
}

type Modo = 'on' | 'off' | 'flicker';

interface Foco extends DefFoco {
  /** Cuánta oscuridad tiene encima: 0 = encendido, 1 = apagado */
  osc: number;
  modo: Modo;
  /** Fin del parpadeo en curso y próximo cambio de intensidad */
  hasta: number;
  sig: number;
  /** Cómo queda al terminar de parpadear */
  luego: 'on' | 'off';
}

const azar = (rango: readonly [number, number]) => rango[0] + Math.random() * (rango[1] - rango[0]);
const ahora = () => performance.now();

export class Iluminacion {
  /** Se llama con true al quedar todo a oscuras y con false al volver la primera luz */
  alCambiarApagon: ((activo: boolean) => void) | null = null;

  private readonly ctx: CanvasRenderingContext2D;
  private readonly mascara: CanvasRenderingContext2D;
  private readonly focos: Foco[];
  private readonly W: number;
  private readonly H: number;
  /** Momento de la próxima decisión del director */
  private proximo = 0;
  /** Cambios programados (vuelta de las luces tras un apagón, etc.) */
  private pendientes: { t: number; fn: () => void }[] = [];
  private enApagon = false;
  private readonly reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;

  private readonly normal: CanvasImageSource;
  private readonly oscura: CanvasImageSource;

  constructor(canvas: HTMLCanvasElement, normal: CanvasImageSource, oscura: CanvasImageSource, focos: readonly DefFoco[]) {
    this.normal = normal;
    this.oscura = oscura;
    this.W = canvas.width;
    this.H = canvas.height;
    this.ctx = canvas.getContext('2d')!;
    const mk = document.createElement('canvas');
    mk.width = this.W;
    mk.height = this.H;
    this.mascara = mk.getContext('2d')!;
    this.focos = focos.map((f) => ({ ...f, osc: 0, modo: 'on', hasta: 0, sig: 0, luego: 'on' }));
  }

  get cantidad(): number {
    return this.focos.length;
  }

  /** Estado de cada foco, para depurar */
  estados(): Modo[] {
    return this.focos.map((f) => f.modo);
  }

  // ---- Acciones sobre un foco ----

  /** Parpadea `ms` milisegundos y luego queda encendido (o apagado, si se indica) */
  parpadear(i: number, ms: number, luego: 'on' | 'off' = 'on'): void {
    const f = this.focos[i];
    if (!f) return;
    f.modo = 'flicker';
    f.hasta = ahora() + ms;
    f.luego = luego;
    f.sig = 0;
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
    this.focos.forEach((_, i) => this.parpadear(i, azar(L.apagon.apagarMs), 'off'));
    const orden = this.focos.map((f, i) => ({ s: f.s, i })).sort((a, b) => a.s - b.s);
    orden.forEach(({ i }, k) =>
      this.pendientes.push({ t: t + L.apagon.volverTrasMs + k * L.apagon.escalonMs, fn: () => this.encender(i) }),
    );
    this.proximo = t + L.apagon.pausaDirectorMs;
  }

  /** Enciende todo y deja descansar al director (por ejemplo, al entrar al nivel) */
  encenderTodo(): void {
    this.pendientes = [];
    for (const f of this.focos) {
      f.modo = 'on';
      f.osc = 0;
    }
    this.proximo = ahora() + L.apagon.pausaDirectorMs;
    this.revisarApagon();
  }

  /** Llamar una vez por frame: el director decide según la cordura (0–100), y se redibuja */
  actualizar(cordura: number): void {
    const t = ahora();
    this.ejecutarPendientes(t);
    if (!this.reducido) this.director(t, cordura / CONFIG.cordura.max);
    this.avanzar(t);
    this.revisarApagon();
    this.dibujar();
  }

  // ---- Interno ----

  private ejecutarPendientes(t: number): void {
    if (!this.pendientes.length) return;
    const listos = this.pendientes.filter((p) => p.t <= t);
    this.pendientes = this.pendientes.filter((p) => p.t > t);
    for (const p of listos) p.fn();
  }

  private avanzar(t: number): void {
    for (const f of this.focos) {
      if (f.modo === 'flicker') {
        if (t >= f.hasta) f.modo = f.luego;
        else {
          if (t >= f.sig) {
            f.osc = Math.random() < 0.55 ? 1 : Math.random() * 0.3;
            f.sig = t + azar(L.cambioParpadeoMs);
          }
          continue;
        }
      }
      const apagado = f.modo === 'off';
      f.osc += ((apagado ? 1 : 0) - f.osc) * (apagado ? L.suavizadoApagar : L.suavizadoEncender);
    }
  }

  /** Apagón = todos los focos apagados o yendo a apagarse */
  private revisarApagon(): void {
    const todo = this.focos.every((f) => f.modo === 'off' || (f.modo === 'flicker' && f.luego === 'off'));
    if (todo === this.enApagon) return;
    this.enApagon = todo;
    this.alCambiarApagon?.(todo);
  }

  private director(t: number, c: number): void {
    if (t < this.proximo) return;
    const D = L.director;
    c = Math.min(1, Math.max(0, c));
    this.proximo = t + azar(D.intervaloMs) * (D.factorMin + c * (D.factorMax - D.factorMin));

    // Apagón total, solo con la cordura muy baja
    const umbral = L.apagon.umbralCordura / CONFIG.cordura.max;
    if (c < umbral && Math.random() < L.apagon.probConCordura0 * (1 - c / umbral)) {
      this.apagon();
      return;
    }

    const libres = this.focos.map((f, i) => ({ f, i })).filter(({ f }) => !f.fija);
    const apagados = libres.filter(({ f }) => f.modo === 'off');
    const encendidos = libres.filter(({ f }) => f.modo === 'on');
    const objetivo = Math.round((1 - c) ** D.exponente * libres.length);
    const alAzar = <T>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

    if (apagados.length < objetivo && encendidos.length) this.apagar(alAzar(encendidos).i);
    else if (apagados.length > objetivo) this.encender(alAzar(apagados).i);
    else if (Math.random() < D.probParpadeo + (1 - c) * D.probParpadeoExtra) {
      const i = Math.floor(Math.random() * this.focos.length);
      if (this.focos[i].modo === 'on') this.parpadear(i, azar(D.parpadeoMs), 'on');
    }
  }

  private dibujar(): void {
    const { ctx, mascara: m, W, H } = this;
    ctx.drawImage(this.normal, 0, 0, W, H);
    m.globalCompositeOperation = 'source-over';
    m.clearRect(0, 0, W, H);
    let hayOscuridad = false;
    for (const f of this.focos) {
      if (f.osc < 0.01) continue;
      hayOscuridad = true;
      // Zona que ilumina el foco: desde el techo hasta su charco en el suelo
      const cx = f.x * W;
      const cy = (f.y + 0.08 + 0.22 * f.s) * H;
      const rx = (0.06 + 0.13 * f.s) * W;
      const ry = (0.12 + 0.3 * f.s) * H;
      m.save();
      m.translate(cx, cy);
      m.scale(rx, ry);
      const g = m.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, `rgba(0,0,0,${f.osc})`);
      g.addColorStop(0.55, `rgba(0,0,0,${f.osc * 0.75})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      m.fillStyle = g;
      m.beginPath();
      m.arc(0, 0, 1, 0, Math.PI * 2);
      m.fill();
      m.restore();
    }
    if (!hayOscuridad) return;
    m.globalCompositeOperation = 'source-in';
    m.drawImage(this.oscura, 0, 0, W, H);
    ctx.drawImage(m.canvas, 0, 0);
  }
}

function cargarImagen(ruta: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`No se pudo cargar ${ruta}`));
    img.src = import.meta.env.BASE_URL + ruta;
  });
}

/** Carga las dos imágenes de un nivel y prepara el canvas a su tamaño */
export async function crearIluminacion(canvas: HTMLCanvasElement, escena: DefEscena): Promise<Iluminacion> {
  const [normal, oscura] = await Promise.all([cargarImagen(escena.imagen), cargarImagen(escena.imagenOscura)]);
  canvas.width = normal.naturalWidth;
  canvas.height = normal.naturalHeight;
  return new Iluminacion(canvas, normal, oscura, escena.focos);
}
