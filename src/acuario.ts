// Escena del Nivel 3: pasillo de un acuario vacío, dibujado en canvas (ver lienzo.ts) con formas
// simples y colores planos, como el resto del juego. Hormigón blanco con las esquinas en ángulo,
// ventanales a la izquierda (la única luz) y agua en franjas de azul.
//
// El pasillo es un bucle de CONFIG.acuario.largo metros. Qué pieza cambia en cada vuelta lo decide
// bucle.ts; aquí se dibuja y se dice dónde está cada pieza en pantalla (`enfocables`).
//
// Misma interfaz que Almacen y Tuberias: actualizar(cordura) cada frame, darPaso(), `alCambiarApagon`.
import { Bucle, type FinEnfoque, type Pieza, PIEZAS } from './bucle';
import { CONFIG } from './config';
import { L } from './idioma';
import { Lienzo, mezcla } from './lienzo';

const A = CONFIG.acuario;
const { anchoMedio: HW, suelo: YF, techo: YC, chaflan: CH, largo: LARGO } = A;
const MOVIL = matchMedia('(pointer: coarse), (max-width: 899px)').matches;
const RODAJAS = MOVIL ? A.rodajasMovil : A.rodajas;

type Color = readonly number[];
/** Punto del mundo: x, y, s = metros desde el principio (no desde la cámara) */
type P3 = readonly [number, number, number];

const NEGRO: Color = [2, 8, 15];
const HORMIGON: Color = [176, 206, 218];
const SUELO: Color = [146, 182, 196];
const TECHO: Color = [116, 152, 170];
const METAL: Color = [120, 142, 150];
const MADERA: Color = [178, 120, 74];
const OSCURO: Color = [34, 46, 54];
const PUERTA: Color = [84, 116, 128];
const BLANCO: Color = [226, 238, 240];
const AMARILLO: Color = [226, 178, 30];
const VERDE: Color = [22, 142, 84];
const LAMPARA: Color = [214, 246, 255];
/** Agua de los tanques, de arriba abajo */
const FRANJAS: Color[] = [
  [58, 168, 206],
  [32, 134, 184],
  [18, 102, 156],
  [11, 74, 126],
  [7, 50, 96],
  [4, 31, 68],
];

/** Caja de cada pieza dentro del bucle [x0, x1, y0, y1, s0, s1]: para el recuadro de enfoque */
const CAJAS: Record<Pieza, readonly [number, number, number, number, number, number]> = {
  salida: [0.3, 1.08, -1.12, -0.82, 5.6, 5.68],
  grieta: [-HW - 0.2, -HW - 0.2, -0.7, 0.7, 8.3, 9.9],
  banco: [0.74, 1.26, 0.5, YF, 11, 12.5],
  cartel: [-0.72, -0.08, 0.76, YF, 15, 15.35],
};

/** Grietas: rayos [ángulo, largo] desde el centro del impacto */
const RAYOS_POCOS = [[0.3, 0.26], [1.7, 0.2], [2.9, 0.3], [4.6, 0.22]];
const RAYOS_MUCHOS = [
  [0.1, 0.95], [0.65, 0.7], [1.2, 0.62], [1.8, 0.66], [2.4, 0.8], [2.95, 1.05],
  [3.5, 0.75], [4.1, 0.6], [4.75, 0.66], [5.3, 0.62], [5.8, 0.85],
];

const ahora = () => performance.now();
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const azar = (r: readonly [number, number]) => r[0] + Math.random() * (r[1] - r[0]);

export interface Enfocable {
  pieza: Pieza;
  /** Vuelta a la que pertenece */
  k: number;
  /** Recuadro en pantalla, en fracciones del canvas (0–1) */
  x: number;
  y: number;
  w: number;
  h: number;
}

export class Acuario {
  alCambiarApagon: ((activo: boolean) => void) | null = null;
  /** Has dejado atrás un cambio de verdad sin enfocarlo */
  alPasarDeLargo: (() => void) | null = null;
  /** Profundidad actual: oscurece el agua e inunda el suelo */
  profundidad = 0;

  readonly bucle = new Bucle();
  private readonly l: Lienzo;
  private avance = 0;
  private objetivo = 0;
  private cordura: number = CONFIG.cordura.max;
  private ultimoFrame = ahora();
  /** Luz de los tanques: 1 = normal, 0 = apagón */
  private luz = 1;
  private apagonHasta = 0;
  private enApagon = false;
  private proximoApagon: number | null = null;
  /** Última vuelta cuyo cambio ya quedó atrás o se resolvió */
  private revisada = 0;
  private readonly reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(canvas: HTMLCanvasElement) {
    this.l = new Lienzo(canvas, A.fugaY);
  }

  // ---- Interfaz común de las escenas con luces ----

  get cantidad(): number {
    return 1;
  }

  estados(): ('on' | 'off' | 'flicker')[] {
    return [this.enApagon ? 'off' : 'on'];
  }

  parpadear(): void {
    this.luz = 0.3;
  }

  /** Los tanques se apagan unos segundos (y el ambiente calla: ver main.ts) */
  apagon(): void {
    this.apagonHasta = ahora() + A.apagon.duracionMs;
    this.ponerApagon(true);
  }

  encenderTodo(): void {
    this.apagonHasta = 0;
    this.luz = 1;
    this.ponerApagon(false);
  }

  darPaso(m: number = A.pasoM): void {
    this.objetivo += m;
  }

  actualizar(cordura: number): void {
    const t = ahora();
    const dt = Math.min((t - this.ultimoFrame) / 1000, 0.1);
    this.ultimoFrame = t;
    this.cordura = cordura;
    this.avance += (this.objetivo - this.avance) * Math.min(1, dt * A.suavizadoPaso);
    this.revisarApagon(t);
    this.luz += ((this.enApagon ? 0.04 : 1) - this.luz) * Math.min(1, dt * (this.enApagon ? 20 : 4));
    this.revisarPaso();
    this.dibujar(t);
  }

  // ---- Bucle ----

  get vueltaActual(): number {
    return Math.floor(this.avance / LARGO);
  }

  /** Piezas que se ven ahora mismo, con su recuadro en pantalla (la más cercana de cada tipo) */
  enfocables(): Enfocable[] {
    const r: Enfocable[] = [];
    for (const pieza of PIEZAS) {
      const [x0, x1, y0, y1, s0, s1] = CAJAS[pieza];
      for (let k = this.vueltaActual; k <= this.vueltaActual + 1; k++) {
        const d0 = k * LARGO + s0 - this.avance;
        if (d0 < A.enfoque.cerca || d0 > A.enfoque.lejos) continue;
        const d1 = d0 + s1 - s0;
        const pts = [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [d0, d1].map((d) => this.l.p(x, y, d))));
        const xs = pts.map((p) => p.x / this.l.W);
        const ys = pts.map((p) => p.y / this.l.H);
        const [a, b] = [Math.max(0, Math.min(...xs)), Math.min(1, Math.max(...xs))];
        const [c, d] = [Math.max(0, Math.min(...ys)), Math.min(1, Math.max(...ys))];
        // En una pantalla estrecha lo de los lados puede quedar fuera de plano
        if (b - a <= 0.005 || d - c <= 0.005) continue;
        r.push({ pieza, k, x: a, y: c, w: b - a, h: d - c });
        break;
      }
    }
    return r;
  }

  /** Enfocas una pieza. Al acertar saltas a la vuelta siguiente; al fallar, al principio de esta */
  enfocar(k: number, pieza: Pieza): FinEnfoque {
    const fin = this.bucle.enfocar(k, pieza);
    if (fin === 'acierto') {
      this.revisada = k;
      this.saltar(k + 1);
    } else {
      const aqui = this.vueltaActual;
      this.bucle.olvidarDesde(aqui);
      this.revisada = Math.min(this.revisada, aqui - 1);
      this.saltar(aqui);
    }
    return fin;
  }

  /** Depuración: cambia la próxima pieza que tengas delante */
  forzarCambio(): void {
    const f = this.enfocables()[0];
    if (f) this.bucle.forzar(f.k, f.pieza);
  }

  private saltar(k: number): void {
    this.avance = this.objetivo = k * LARGO;
  }

  /** Avisa si un cambio de verdad queda a tu espalda */
  private revisarPaso(): void {
    const k = this.vueltaActual;
    if (this.revisada >= k) return;
    for (const j of [k - 1, k]) {
      if (j <= this.revisada) continue;
      const { cambio } = this.bucle.vuelta(j, this.cordura);
      const detras = cambio !== null && j * LARGO + CAJAS[cambio][5] < this.avance;
      if (detras) this.alPasarDeLargo?.();
      if (detras || j < k) this.revisada = j;
    }
  }

  /** ¿Se ve cambiada esta pieza? Las falsas vuelven a la normalidad un instante cada poco */
  private cambiada(k: number, pieza: Pieza, t: number): boolean {
    const v = this.bucle.vuelta(k, this.cordura);
    if (v.cambio === pieza) return true;
    return v.falso === pieza && t % A.bucle.falsoCadaMs > A.bucle.falsoParpadeoMs;
  }

  // ---- Apagón ----

  private revisarApagon(t: number): void {
    if (this.enApagon) {
      if (t >= this.apagonHasta) this.ponerApagon(false);
      return;
    }
    if (this.reducido || this.cordura >= A.apagon.umbralCordura) {
      this.proximoApagon = null;
      return;
    }
    this.proximoApagon ??= t + azar(A.apagon.intervaloS) * 1000;
    if (t < this.proximoApagon) return;
    this.proximoApagon = null;
    this.apagon();
  }

  private ponerApagon(x: boolean): void {
    if (x === this.enApagon) return;
    this.enApagon = x;
    this.alCambiarApagon?.(x);
  }

  // ---- Dibujo ----

  /** Cuánta luz llega al punto s: ambiente más la de cada ventanal cercano, menos la niebla */
  private luzEn(s: number): number {
    const d = s - this.avance;
    let suma = 0;
    const base = Math.floor(s / LARGO) * LARGO;
    for (const [a, b] of A.ventanales) {
      for (const o of [-LARGO, 0, LARGO]) {
        const z = (s - (base + o + (a + b) / 2)) / 2;
        suma += Math.exp(-z * z);
      }
    }
    const hondo = 1 - Math.min(A.oscuroMax, this.profundidad * A.oscuroPorNivel);
    const niebla = clamp01((d - 2) / (A.fondo - 2)) ** 0.8;
    return (0.48 + 0.56 * suma) * hondo * this.luz * (1 - niebla);
  }

  private tono(base: Color, s: number, k = 1): string {
    return mezcla(NEGRO, base, clamp01(this.luzEn(s) * k));
  }

  /** Polígono del mundo, recortado por delante de la cámara */
  private poli(pts: readonly P3[], estilo: string): void {
    const q = this.recortar(pts);
    if (q.length > 2) this.l.poligono(q, estilo);
  }

  /** Pasa a distancias y quita lo que queda detrás de la cámara (Sutherland–Hodgman) */
  private recortar(pts: readonly P3[]): [number, number, number][] {
    const c = A.cerca;
    const r: [number, number, number][] = [];
    pts.forEach((b, i) => {
      const a = pts[(i + pts.length - 1) % pts.length];
      const da = a[2] - this.avance;
      const db = b[2] - this.avance;
      if (da >= c !== db >= c) {
        const u = (c - da) / (db - da);
        r.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, c]);
      }
      if (db >= c) r.push([b[0], b[1], db]);
    });
    return r;
  }

  /** Caja con las caras que se ven desde el centro del pasillo */
  private caja(x0: number, x1: number, y0: number, y1: number, s0: number, s1: number, col: Color): void {
    const t = (k: number) => this.tono(col, s0, k);
    if (y0 > 0) this.poli([[x0, y0, s0], [x1, y0, s0], [x1, y0, s1], [x0, y0, s1]], t(1.15));
    if (y1 < 0) this.poli([[x0, y1, s0], [x1, y1, s0], [x1, y1, s1], [x0, y1, s1]], t(0.5));
    if (x0 > 0) this.poli([[x0, y0, s0], [x0, y1, s0], [x0, y1, s1], [x0, y0, s1]], t(0.95));
    if (x1 < 0) this.poli([[x1, y0, s0], [x1, y1, s0], [x1, y1, s1], [x1, y0, s1]], t(0.6));
    this.poli([[x0, y0, s0], [x1, y0, s0], [x1, y1, s0], [x0, y1, s0]], t(0.72));
  }

  private dibujar(t: number): void {
    const { l, avance } = this;
    l.medir();
    l.ctx.fillStyle = mezcla(NEGRO, NEGRO, 0);
    l.ctx.fillRect(0, 0, l.W, l.H);
    this.pasillo();
    const k0 = Math.floor(avance / LARGO);
    // De lejos a cerca. Todo cuelga de las paredes o está separado, así que basta el orden por vuelta
    for (let k = k0 + Math.ceil(A.fondo / LARGO); k >= k0; k--) this.tramo(k, t);
  }

  /** Suelo, techo, paredes y chaflanes, en rodajas de color plano */
  private pasillo(): void {
    const { avance } = this;
    // Cortes: más juntos cerca de la cámara, y uno en cada junta de los paneles
    const cortes: number[] = [];
    for (let i = 0; i <= RODAJAS; i++) cortes.push(avance + A.cerca * (A.fondo / A.cerca) ** (i / RODAJAS));
    for (let s = Math.ceil((avance + A.cerca) / A.panel) * A.panel; s < avance + A.fondo; s += A.panel) cortes.push(s);
    cortes.sort((a, b) => a - b);
    const banda = (x0: number, y0: number, x1: number, y1: number, a: number, b: number, c: string) =>
      this.poli([[x0, y0, a], [x1, y1, a], [x1, y1, b], [x0, y0, b]], c);
    for (let i = cortes.length - 2; i >= 0; i--) {
      const a = cortes[i];
      // Un pelo de solape para que no se vean costuras
      const b = cortes[i + 1] + (cortes[i + 1] - avance) * 0.004;
      const m = (cortes[i] + cortes[i + 1]) / 2;
      const par = Math.floor(m / A.panel) % 2 ? 0.93 : 1;
      const c = (col: Color, k: number) => this.tono(col, m, k * par);
      banda(-HW, YF, HW, YF, a, b, c(SUELO, 0.8));
      banda(-HW + CH, YC, HW - CH, YC, a, b, c(TECHO, 0.62));
      banda(-HW, YC + CH, -HW + CH, YC, a, b, c(HORMIGON, 0.42));
      banda(HW, YC + CH, HW - CH, YC, a, b, c(HORMIGON, 0.72));
      banda(-HW, YC + CH, -HW, YF, a, b, c(HORMIGON, 0.52));
      banda(HW, YC + CH, HW, 0.95, a, b, c(HORMIGON, 0.84));
      banda(HW, 0.95, HW, YF, a, b, c(HORMIGON, 0.68));
    }
  }

  /** Todo lo que hay en una vuelta del bucle */
  private tramo(k: number, t: number): void {
    const o = k * LARGO;
    const max = this.avance + A.fondo;
    const v = (s: number) => o + s < max;
    const grieta = this.cambiada(k, 'grieta', t);

    // Luz de los ventanales sobre el suelo, la pared de enfrente y el techo
    for (const [a, b] of A.ventanales) {
      if (v(a)) this.reflejos(o + a, o + b, t);
    }
    for (const [a, b] of [...A.ventanales].reverse()) if (v(a)) this.ventanal(-1, o + a, o + b, -0.72, 0.72, 0.3, t);
    const [ha, hb] = A.ventanaAlta;
    if (v(ha)) this.ventanal(1, o + ha, o + hb, -0.84, -0.42, 0.12, t);
    if (v(9)) this.grieta(o + 9.1, grieta);
    if (v(3)) this.puerta(o + 3);

    // Charcos
    if (v(16.6)) this.charco(0.75, o + 16.6, 0.42, 0.75, 2);
    if (v(9)) this.charco(-0.75, o + 9.1, grieta ? 1.05 : 0.45, grieta ? 1.9 : 0.6, 0);
    if (v(1.6)) this.charco(-0.3, o + 1.6, 0.35, 0.5, 1);

    // El agua que sube con la profundidad; lo que está de pie asoma por encima
    const ya = this.nivelAgua();
    if (ya < YF) this.inundacion(o, ya, t);

    if (v(15)) this.cartel(o + 15, ya, this.cambiada(k, 'cartel', t));
    if (v(11)) this.banco(o + 11, ya, this.cambiada(k, 'banco', t));
    if (v(5.6)) this.salida(o + 5.6, this.cambiada(k, 'salida', t));
  }

  private nivelAgua(): number {
    return YF - Math.min(A.aguaMax, Math.max(0, this.profundidad - A.aguaDesde) * A.aguaPorNivel);
  }

  private reflejos(a: number, b: number, t: number): void {
    const f = this.luzEn((a + b) / 2);
    const color = (alfa: number) => mezcla([120, 214, 240], NEGRO, 0, Math.min(0.99, alfa * f));
    this.poli([[-HW, YF, a + 0.3], [-HW, YF, b - 0.3], [-0.1, YF, b + 0.2], [-0.1, YF, a + 0.8]], color(0.13));
    this.poli([[HW, -0.35, a + 0.7], [HW, -0.35, b + 0.2], [HW, 0.75, b - 0.2], [HW, 0.75, a + 0.3]], color(0.14));
    // Ondas del agua en el techo: rombos que se mueven despacio
    for (let i = 0; i < 4; i++) {
      const s = a + 0.5 + ((b - a - 1) * i) / 3;
      const fase = this.reducido ? i : t / 1400 + i * 1.9;
      const x = -0.35 + 0.3 * Math.sin(fase * 0.7);
      const an = 0.35 + 0.15 * Math.sin(fase);
      this.poli([[x - an, YC, s], [x, YC, s - 0.14], [x + an, YC, s + 0.1], [x + 0.05, YC, s + 0.24]], color(0.1 + 0.05 * Math.sin(fase * 1.3)));
    }
  }

  /** Ventanal con las esquinas en ángulo. lado: −1 = pared izquierda, 1 = derecha */
  private ventanal(lado: -1 | 1, a: number, b: number, y0: number, y1: number, esquina: number, t: number): void {
    const { l } = this;
    const c = l.ctx;
    const e = esquina;
    const forma = (x: number, m: number): P3[] => [
      [x, y0 + m, a + e], [x, y0 + m, b - e], [x, y0 + e, b - m], [x, y1 - e, b - m],
      [x, y1 - m, b - e], [x, y1 - m, a + e], [x, y1 - e, a + m], [x, y0 + e, a + m],
    ];
    const xf = lado * HW;
    const xd = lado * (HW + A.hueco);
    const fuera = forma(xf, 0);
    const dentro = forma(xd, 0);
    const borde = this.recortar(fuera);
    if (borde.length < 3) return;
    c.save();
    c.beginPath();
    borde.forEach(([x, y, d], i) => {
      const p = l.p(x, y, d);
      if (i) c.lineTo(p.x, p.y);
      else c.moveTo(p.x, p.y);
    });
    c.closePath();
    c.clip();

    this.agua(a, b, lado, t);

    // Lámpara del tanque, pegada al borde de arriba del cristal
    const s = (a + b) / 2;
    this.poli([[xd, y0 + 0.04, a + e], [xd, y0 + 0.04, b - e], [xd, y0 + 0.09, b - e], [xd, y0 + 0.09, a + e]], this.tono(LAMPARA, s, 1.5));

    // Grosor del muro: una cara plana por lado. El repisón de abajo es el que más luz recibe
    const brillo = [0.5, 0.72, 1.0, 1.12, 1.22, 1.12, 0, 0];
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 8;
      this.poli([fuera[i], fuera[j], dentro[j], dentro[i]], this.tono(HORMIGON, s, brillo[i]));
    }
    c.restore();
  }

  /** El agua: franjas planas a distancia infinita, así que no se mueven al caminar. Parece no tener fondo */
  private agua(a: number, b: number, lado: number, t: number): void {
    const { l } = this;
    const c = l.ctx;
    const s = Math.max((a + b) / 2, this.avance + 1);
    const luz = clamp01(this.luzEn(s) * 1.25);
    const n = FRANJAS.length;
    const alto = l.f * 0.62;
    const y0 = l.cy - alto * 0.55;
    FRANJAS.forEach((col, i) => {
      const onda = this.reducido ? 0 : Math.sin(t / 2600 + i * 1.3) * alto * 0.012;
      c.fillStyle = mezcla(NEGRO, col, luz);
      const y = i === 0 ? 0 : y0 + (alto * i) / n + onda;
      c.fillRect(0, y, l.W, l.H - y);
    });
    // Haces de luz: cuñas planas detrás del cristal
    const x = lado * (HW + 1.6);
    for (let i = 0; i < 3; i++) {
      const p = a + ((b - a) * (i + 0.7)) / 3 + 0.8 + (this.reducido ? 0 : 0.2 * Math.sin(t / 3100 + i * 2));
      this.poli([[x, -1.6, p], [x, -1.6, p + 0.5], [x, 1.1, p + 1.1], [x, 1.1, p + 0.2]], mezcla([150, 226, 246], NEGRO, 0, 0.13 * luz));
    }
  }

  private grieta(s: number, grande: boolean): void {
    const { l } = this;
    const c = l.ctx;
    const x = -HW - A.hueco;
    if (s - this.avance < A.cerca + 1.2) return;
    const p = (ds: number, y: number) => l.p(x, y, s + ds - this.avance);
    const rayos = grande ? RAYOS_MUCHOS : RAYOS_POCOS;
    c.strokeStyle = this.tono([224, 246, 252], s, 1.3);
    c.lineWidth = Math.max(1, ((grande ? 0.016 : 0.011) * l.f) / (s - this.avance));
    c.beginPath();
    const punta = (i: number, r: number) => {
      const [ang, largo] = rayos[i % rayos.length];
      return p(Math.cos(ang) * largo * r, 0.05 + Math.max(-0.68, Math.min(0.62, Math.sin(ang) * largo * r)));
    };
    const centro = p(0, 0.05);
    rayos.forEach(([ang], i) => {
      const m = punta(i, 0.5);
      const q = punta(i, 1);
      c.moveTo(centro.x, centro.y);
      c.lineTo(m.x + Math.sin(ang * 7) * c.lineWidth * 2, m.y);
      c.lineTo(q.x, q.y);
    });
    if (grande) {
      for (const r of [0.28, 0.6]) {
        rayos.forEach((_, i) => {
          const q = punta(i, r);
          if (i) c.lineTo(q.x, q.y);
          else c.moveTo(q.x, q.y);
        });
        c.closePath();
      }
    }
    c.stroke();
    if (!grande) return;
    // El agua que se escapa por la pared
    this.poli([[-HW, 0.72, s - 0.16], [-HW, 0.72, s + 0.2], [-HW, YF, s + 0.34], [-HW, YF, s - 0.3]], this.tono([70, 150, 184], s, 0.8));
  }

  private puerta(s: number): void {
    const x = HW - 0.02;
    const r = (y0: number, y1: number, a: number, b: number, col: Color, k: number) =>
      this.poli([[x, y0, s + a], [x, y0, s + b], [x, y1, s + b], [x, y1, s + a]], this.tono(col, s, k));
    r(-0.68, YF, -0.08, 1.03, METAL, 0.6);
    r(-0.6, YF, 0, 0.95, PUERTA, 0.85);
    r(1.15, YF, 0.05, 0.9, METAL, 0.8);
    r(-0.3, -0.12, 0.24, 0.72, BLANCO, 1);
    r(-0.24, -0.21, 0.3, 0.66, OSCURO, 1);
    r(0.42, 0.47, 0.1, 0.26, BLANCO, 0.9);
  }

  /** Charco: un polígono de pocos lados con una franja de reflejo */
  private charco(x: number, s: number, rx: number, rs: number, forma: number): void {
    const N = 7;
    const punto = (i: number, k: number): P3 => {
      const a = (Math.PI * 2 * i) / N;
      const r = k * (1 + 0.2 * Math.sin(i * 2.3 + forma * 1.7));
      return [Math.max(-HW, Math.min(HW, x + Math.cos(a) * rx * r)), YF, s + Math.sin(a) * rs * r];
    };
    this.poli(Array.from({ length: N }, (_, i) => punto(i, 1)), this.tono([44, 98, 124], s, 0.95));
    this.poli([[x - rx * 0.5, YF, s - rs * 0.1], [x + rx * 0.35, YF, s - rs * 0.25], [x + rx * 0.45, YF, s + rs * 0.05], [x - rx * 0.4, YF, s + rs * 0.2]], this.tono([120, 200, 224], s, 0.9));
  }

  /** Lámina de agua sobre todo el suelo, con franjas de reflejo */
  private inundacion(o: number, y: number, t: number): void {
    const f = (col: Color, s: number, alfa: number) => mezcla(NEGRO, col, clamp01(this.luzEn(s)), alfa);
    for (let i = LARGO - 1; i >= 0; i--) {
      const s = o + i;
      if (s > this.avance + A.fondo || s + 1 < this.avance) continue;
      this.poli([[-HW, y, s], [HW, y, s], [HW, y, s + 1.01], [-HW, y, s + 1.01]], f([36, 104, 138], s + 0.5, 0.78));
      const m = this.reducido ? 0 : 0.25 * Math.sin(t / 900 + i * 2.1);
      const x = -0.5 + ((i * 7) % 5) * 0.25 + m;
      this.poli([[x - 0.45, y, s + 0.4], [x, y, s + 0.33], [x + 0.5, y, s + 0.42], [x, y, s + 0.5]], f([128, 206, 228], s + 0.5, 0.6));
    }
  }

  /** Normal: de pie. Cambiado: tirado en el suelo */
  private cartel(s: number, ya: number, cambiado: boolean): void {
    const x = -0.4;
    const T = (k: number) => this.tono(AMARILLO, s, k);
    const negro = this.tono(OSCURO, s, 0.6);
    if (cambiado) {
      const y = Math.min(YF - 0.04, ya - 0.02);
      this.poli([[x - 0.3, y, s], [x + 0.32, y, s + 0.12], [x + 0.24, y, s + 0.62], [x - 0.34, y, s + 0.42]], T(0.95));
      this.poli([[x - 0.3, y, s], [x + 0.32, y, s + 0.12], [x + 0.32, y + 0.04, s + 0.12], [x - 0.3, y + 0.04, s]], T(0.55));
      this.poli([[x - 0.08, y, s + 0.14], [x + 0.14, y, s + 0.2], [x + 0.02, y, s + 0.4]], negro);
      return;
    }
    const y1 = Math.min(YF, ya);
    // Posición a lo largo del cartel según la altura (el agua tapa la parte de abajo)
    const alto = 0.66;
    const u = (YF - y1) / alto;
    const ancho = (v: number) => 0.21 - 0.06 * v;
    this.poli([[x - ancho(0), y1, s + 0.36], [x + ancho(0), y1, s + 0.36], [x + ancho(1), YF - alto, s + 0.18], [x - ancho(1), YF - alto, s + 0.18]], T(0.45));
    this.poli([[x - ancho(u), y1, s + 0.16 * u], [x + ancho(u), y1, s + 0.16 * u], [x + ancho(1), YF - alto, s + 0.16], [x - ancho(1), YF - alto, s + 0.16]], T(1.05));
    this.poli([[x - 0.09, YF - 0.34, s + 0.07], [x + 0.09, YF - 0.34, s + 0.07], [x, YF - 0.54, s + 0.12]], negro);
    if (ya > YF - 0.2) this.poli([[x - 0.12, YF - 0.24, s + 0.05], [x + 0.12, YF - 0.24, s + 0.05], [x + 0.12, YF - 0.19, s + 0.04], [x - 0.12, YF - 0.19, s + 0.04]], negro);
  }

  /** Normal: de cara a la pared (el respaldo te da la espalda). Cambiado: de cara al cristal */
  private banco(s: number, ya: number, cambiado: boolean): void {
    const [x0, x1, y0, , , ] = CAJAS.banco;
    const fin = s + 1.5;
    const pie = Math.min(YF, ya);
    const respaldo = (x: number) => {
      this.caja(x, x + 0.05, y0, y0 + 0.17, s, fin, MADERA);
      this.caja(x, x + 0.05, y0 + 0.23, y0 + 0.4, s, fin, MADERA);
    };
    // De atrás (pared) hacia delante (pasillo)
    for (const p of [s + 1.2, s + 0.18]) this.caja(x0 + 0.08, x1 - 0.06, 1.06, pie, p, p + 0.1, OSCURO);
    if (cambiado) respaldo(x1 - 0.05);
    this.caja(x0, x1, 1.0, 1.06, s, fin, MADERA);
    if (!cambiado) respaldo(x0);
  }

  /** Normal: la flecha señala a la pared. Cambiado: señala al otro lado */
  private salida(s: number, cambiado: boolean): void {
    const { l } = this;
    const [x0, x1, y0, y1] = CAJAS.salida;
    const d = s - this.avance;
    if (d < A.cerca) return;
    for (const x of [x0 + 0.12, x1 - 0.12]) this.caja(x, x + 0.02, YC, y0, s, s + 0.02, OSCURO);
    this.caja(x0, x1, y0, y1, s, s + 0.08, OSCURO);
    // Se ilumina sola: con el apagón es lo único que queda
    const niebla = clamp01(1 - (d - 2) / (A.fondo - 2));
    const verde = mezcla(NEGRO, VERDE, niebla);
    const claro = mezcla(NEGRO, BLANCO, niebla);
    const m = 0.02;
    this.poli([[x0 + m, y0 + m, s], [x1 - m, y0 + m, s], [x1 - m, y1 - m, s], [x0 + m, y1 - m, s]], verde);
    const ym = (y0 + y1) / 2;
    const punta = cambiado ? x0 + 0.06 : x1 - 0.06;
    const cola = cambiado ? punta + 0.13 : punta - 0.13;
    this.poli([[punta, ym, s], [cola, ym - 0.08, s], [cola, ym + 0.08, s]], claro);
    const c = l.ctx;
    const p = l.p((x0 + x1) / 2 + (cambiado ? 0.09 : -0.09), ym, d);
    const px = (0.2 * l.f) / d;
    if (px < 4) return;
    c.fillStyle = claro;
    c.font = `${px}px VT323, monospace`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(L('SALIDA', 'EXIT'), p.x, p.y, (0.5 * l.f) / d);
  }
}
