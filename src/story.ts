import type { GameState } from './state';

export interface Evento {
  id: string;
  cuando: (s: GameState) => boolean;
  texto: string;
  /** Las notas se guardan en el diario; los mensajes solo salen en el registro */
  nota?: boolean;
}

export const EVENTOS: Evento[] = [
  {
    id: 'inicio',
    cuando: () => true,
    texto: 'Te despiertas sobre una moqueta húmeda. Huele a humedad vieja. Las luces zumban.',
  },
  {
    id: 'pasos10',
    cuando: (s) => s.pasosTotales >= 10,
    texto: 'Todos los pasillos se parecen. Juras que esa mancha ya la viste.',
  },
  {
    id: 'agua1',
    cuando: (s) => s.agua >= 1,
    texto: 'Una botella sin etiqueta. Huele a almendras. Algo te dice que es segura.',
  },
  {
    id: 'nota1',
    cuando: (s) => s.pasosTotales >= 50,
    nota: true,
    texto: '"Si encuentras esto: no sigas el zumbido. El zumbido te sigue a ti." — sin firma',
  },
  {
    id: 'vag1',
    cuando: (s) => s.vagabundos >= 1,
    texto: 'Alguien más. No habla, pero camina contigo. Es mejor que estar solo.',
  },
  {
    id: 'cordura50',
    cuando: (s) => s.cordura <= 50,
    texto: 'El zumbido cambia de tono cuando dejas de prestar atención.',
  },
  {
    id: 'nota2',
    cuando: (s) => s.pasosTotales >= 500,
    nota: true,
    texto: '"Día 40 (creo). Conté 3.000 pasos en línea recta y volví al mismo sitio."',
  },
  {
    id: 'cordura20',
    cuando: (s) => s.cordura <= 20,
    texto: 'Las paredes respiran. No, no respiran. ¿Verdad?',
  },
  {
    id: 'vag10',
    cuando: (s) => s.vagabundos >= 10,
    texto: 'Ya son diez. Ninguno recuerda cómo llegó. Uno se parece demasiado a ti.',
  },
  {
    id: 'nota3',
    cuando: (s) => s.pasosTotales >= 5_000,
    nota: true,
    texto: '"La letra de estas notas es igual a la mía. No recuerdo haberlas escrito."',
  },
  {
    id: 'pasos20k',
    cuando: (s) => s.pasosTotales >= 20_000,
    texto: 'Una pared parpadea, como si no estuviera del todo ahí. (Próximamente: no-clip)',
  },
];

/** Frases sueltas que aparecen cuando la cordura está baja */
export const SUSURROS = [
  'no estás solo',
  'ya caminaste por aquí',
  'date la vuelta',
  'NO TE DES LA VUELTA',
  'cuántos pasos llevas',
  'el zumbido sabe tu nombre',
];
