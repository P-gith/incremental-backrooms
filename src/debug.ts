// Panel de depuración. Solo se carga con `npm run dev` (main.ts lo importa tras
// comprobar import.meta.env.DEV), así que no llega al juego publicado.
import { infoAudio } from './audio';
import { CONFIG } from './config';
import type { GameState } from './state';

function sumarPasos(s: GameState, n: number): void {
  s.pasos += n;
  s.pasosTotales += n;
  s.pasosHistoricos += n;
}

export interface AccionDebug {
  texto: string;
  fn: (s: GameState) => void;
}

const ACCIONES: AccionDebug[] = [
  { texto: 'Cordura −20', fn: (s) => (s.cordura = Math.max(0, s.cordura - 20)) },
  { texto: 'Cordura → 40', fn: (s) => (s.cordura = 40) },
  { texto: 'Cordura → 5', fn: (s) => (s.cordura = 5) },
  { texto: 'Cordura → 100', fn: (s) => (s.cordura = CONFIG.cordura.max) },
  { texto: '+1.000 pasos', fn: (s) => sumarPasos(s, 1_000) },
  { texto: '+10.000 pasos', fn: (s) => sumarPasos(s, 10_000) },
  {
    texto: 'Listo para No-clip',
    fn: (s) => sumarPasos(s, Math.max(0, CONFIG.noclip.pasosMin - s.pasosTotales)),
  },
  {
    texto: 'Puerta: aparecer',
    fn: (s) => sumarPasos(s, Math.max(0, CONFIG.puerta.pasosAparece - s.pasosTotales)),
  },
  { texto: 'No-clips +1', fn: (s) => s.noclips++ },
  {
    texto: 'Puerta: lista para abrir',
    fn: (s) => {
      s.nivel = 0;
      s.noclips = Math.max(s.noclips, CONFIG.puerta.noclipsNecesarios);
      sumarPasos(s, Math.max(0, CONFIG.puerta.pasosAparece - s.pasosTotales));
      s.cordura = Math.min(s.cordura, CONFIG.puerta.apagon.umbralCordura - 5);
    },
  },
  { texto: '+5 agua', fn: (s) => (s.agua += 5) },
  {
    texto: '+10 fragmentos',
    fn: (s) => {
      s.fragmentos += 10;
      s.fragmentosTotales += 10;
    },
  },
];

/** `extras`: botones que añade main.ts (p. ej. probar la escena del Nivel 1); `infoExtra`: más líneas de estado */
export function montarDebug(
  s: GameState,
  alCambiar: () => void,
  extras: AccionDebug[] = [],
  infoExtra: () => string = () => '',
): void {
  const panel = document.createElement('details');
  panel.className = 'debug';
  panel.innerHTML = '<summary>Depuración</summary>';
  for (const a of [...ACCIONES, ...extras]) {
    const b = document.createElement('button');
    b.textContent = a.texto;
    b.addEventListener('click', () => {
      a.fn(s);
      alCambiar();
    });
    panel.append(b);
  }
  const info = document.createElement('pre');
  panel.append(info);
  setInterval(() => {
    if (panel.open) info.textContent = [infoAudio(), infoExtra()].filter(Boolean).join('\n\n');
  }, 300);
  document.body.append(panel);
}
