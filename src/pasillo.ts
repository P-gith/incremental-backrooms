// Pasillo del Nivel 0 dibujado en canvas (ver lienzo.ts para el porqué).
// Paredes amarillas con rayas, moqueta, techo de placas y fluorescentes. Cada paso avanza
// la cámara; todo lo que se repite (rayas, placas, luces) se desplaza, así que no se acaba nunca.
import { CONFIG } from './config';
import { Lienzo, mezcla } from './lienzo';

const P = CONFIG.pasillo;

const PARED = [214, 194, 104];
const MOQUETA = [141, 124, 53];
const TECHO = [186, 176, 128];
const ZOCALO = [96, 83, 31];
const NIEBLA = [13, 10, 3];
const LUZ = [255, 251, 230];

export class Pasillo {
  private readonly l: Lienzo;
  private avance = 0;
  private objetivo = 0;
  private ultimo = performance.now();

  constructor(canvas: HTMLCanvasElement) {
    this.l = new Lienzo(canvas, P.fugaY);
  }

  darPaso(): void {
    this.objetivo += P.pasoM;
  }

  /** Llamar cada frame */
  actualizar(cordura: number): void {
    const t = performance.now();
    const dt = Math.min((t - this.ultimo) / 1000, 0.1);
    this.ultimo = t;
    this.avance += (this.objetivo - this.avance) * Math.min(1, dt * P.suavizadoPaso);
    this.l.medir();
    this.dibujar(t, cordura);
  }

  /** 0 = sin niebla, 1 = negro */
  private niebla(d: number): number {
    return Math.min(1, Math.max(0, (d - P.nieblaDesde) / (P.fondo - P.nieblaDesde))) ** 0.75;
  }

  /** Las zonas bajo un fluorescente están algo más iluminadas: al caminar, las paredes "respiran" */
  private iluminacion(d: number, luz: number): number {
    const s = P.separacionLuces;
    const fase = (((d + this.avance) % s) + s) % s;
    const dist = Math.min(fase, s - fase) / (s / 2);
    return (1 - 0.09 * dist) * (0.55 + 0.45 * luz);
  }

  /** Repeticiones de algo cada `s` metros: distancias visibles (de lejos a cerca) */
  private repetir(s: number, desfase = 0): number[] {
    const r: number[] = [];
    const o = (((this.avance + desfase) % s) + s) % s;
    for (let d = s - o; d < P.fondo; d += s) if (d > P.cerca) r.push(d);
    return r.reverse();
  }

  private dibujar(t: number, cordura: number): void {
    const { l } = this;
    const c = l.ctx;
    const { anchoMedio: hw, suelo: yf, techo: yc, fondo } = P;

    // Zumbido del fluorescente: casi siempre fijo, a veces un bajón; con poca cordura, más a menudo
    const locura = Math.max(0, (CONFIG.cordura.umbralGlitch - cordura) / CONFIG.cordura.umbralGlitch);
    const ciclo = 7000 - locura * 6000;
    const fase = (t % ciclo) / ciclo;
    const luz = fase > 0.91 && fase < 0.93 ? 0.4 : fase > 0.955 && fase < 0.965 ? 0.75 : 1;

    c.fillStyle = mezcla(NIEBLA, NIEBLA, 0);
    c.fillRect(0, 0, l.W, l.H);

    // Superficies por rodajas, de lejos a cerca, cada una con su niebla y su luz
    const N = P.rodajas;
    for (let i = N - 1; i >= 0; i--) {
      const d1 = P.cerca * (fondo / P.cerca) ** (i / N);
      const d2 = P.cerca * (fondo / P.cerca) ** ((i + 1) / N) * 1.01;
      const dm = (d1 + d2) / 2;
      const n = this.niebla(dm);
      const k = this.iluminacion(dm, luz);
      const col = (base: number[], extra = 1) =>
        mezcla(NIEBLA, base.map((v) => v * Math.min(1, k * extra)), 1 - n);
      l.poligono([[-hw, yf, d1], [hw, yf, d1], [hw, yf, d2], [-hw, yf, d2]], col(MOQUETA));
      l.poligono([[-hw, yc, d1], [hw, yc, d1], [hw, yc, d2], [-hw, yc, d2]], col(TECHO));
      for (const x of [-hw, hw]) {
        l.poligono([[x, yc, d1], [x, yf, d1], [x, yf, d2], [x, yc, d2]], col(PARED, x < 0 ? 1 : 0.94));
        l.poligono([[x, yf - P.zocalo, d1], [x, yf, d1], [x, yf, d2], [x, yf - P.zocalo, d2]], col(ZOCALO));
      }
    }

    // Pared del fondo (donde está la puerta)
    const a = l.p(-hw, yc, fondo);
    const b = l.p(hw, yf, fondo);
    c.fillStyle = mezcla(NIEBLA, PARED, 0.04);
    c.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);

    // Rayas del papel pintado
    c.lineCap = 'butt';
    for (const d of this.repetir(P.rayas)) {
      const alfa = 0.2 * (1 - this.niebla(d));
      if (alfa < 0.01) continue;
      c.strokeStyle = `rgba(80, 66, 16, ${alfa.toFixed(3)})`;
      c.lineWidth = Math.max(1, (0.035 * l.f) / d);
      for (const x of [-hw, hw]) {
        const p1 = l.p(x, yc, d);
        const p2 = l.p(x, yf - P.zocalo, d);
        c.beginPath();
        c.moveTo(p1.x, p1.y);
        c.lineTo(p2.x, p2.y);
        c.stroke();
      }
    }

    // Juntas de las placas del techo y de la moqueta
    for (const [s, y, alfa] of [
      [P.placas, yc, 0.3],
      [P.moqueta, yf, 0.1],
    ] as const) {
      for (const d of this.repetir(s)) {
        const al = alfa * (1 - this.niebla(d));
        if (al < 0.01) continue;
        const p1 = l.p(-hw, y, d);
        const p2 = l.p(hw, y, d);
        c.strokeStyle = `rgba(50, 42, 14, ${al.toFixed(3)})`;
        c.lineWidth = Math.max(1, (0.02 * l.f) / d);
        c.beginPath();
        c.moveTo(p1.x, p1.y);
        c.lineTo(p2.x, p2.y);
        c.stroke();
      }
    }
    for (const x of [-P.placas, 0, P.placas]) {
      const p1 = l.p(x, yc, P.cerca);
      const p2 = l.p(x, yc, fondo);
      const g = c.createLinearGradient(p1.x, p1.y, p2.x, p2.y);
      g.addColorStop(0, 'rgba(50, 42, 14, 0.3)');
      g.addColorStop(1, 'rgba(50, 42, 14, 0)');
      c.strokeStyle = g;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(p1.x, p1.y);
      c.lineTo(p2.x, p2.y);
      c.stroke();
    }

    // Fluorescentes: panel brillante y un halo alrededor
    for (const d of this.repetir(P.separacionLuces, P.separacionLuces / 2)) {
      const n = this.niebla(d);
      if (n > 0.98) continue;
      const largo = P.largoLuz / 2;
      if (d - largo < P.cerca) continue;
      l.poligono(
        [[-0.6, yc + 0.005, d - largo * 2], [0.6, yc + 0.005, d - largo * 2], [0.6, yc + 0.005, d + largo * 2], [-0.6, yc + 0.005, d + largo * 2]],
        mezcla(LUZ, LUZ, 0, 0.16 * luz * (1 - n)),
      );
      l.poligono(
        [[-P.anchoLuz, yc + 0.01, d - largo], [P.anchoLuz, yc + 0.01, d - largo], [P.anchoLuz, yc + 0.01, d + largo], [-P.anchoLuz, yc + 0.01, d + largo]],
        mezcla(NIEBLA, LUZ.map((v) => v * (0.5 + 0.5 * luz)), 1 - n),
      );
    }
  }
}
