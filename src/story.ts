import { CONFIG } from './config';
import type { GameState, MejoraId } from './state';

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
    texto: 'Una pared parpadea, como si no estuviera del todo ahí. Si empujas lo bastante fuerte, quizá ceda.',
  },

  // ---- Después del primer no-clip ----
  {
    id: 'noclip1',
    cuando: (s) => s.noclips >= 1,
    texto: 'Al otro lado de la pared… la misma moqueta. El mismo zumbido. Pero en el bolsillo llevas algo que brilla y no pesa nada.',
  },
  {
    id: 'nota4',
    cuando: (s) => s.noclips >= 1 && s.pasosTotales >= 1_000,
    nota: true,
    texto: '"Los fragmentos no son de aquí. Por eso queman al tocarlos. Por eso los guardo."',
  },
  {
    id: 'ecos1',
    cuando: (s) => s.noclips >= 1 && (s.mejoras.ecos ?? 0) >= 1 && s.vagabundos >= 1,
    texto: 'Los vagabundos que te esperaban al llegar no te miran a los ojos. Andan exactamente como tú.',
  },
  {
    id: 'nota5',
    cuando: (s) => s.noclips >= 2 && s.pasosTotales >= 5_000,
    nota: true,
    texto: '"Tercera vez que cruzo. O cuarta. La mancha de la moqueta tiene ahora la forma de mi mano."',
  },
  {
    id: 'noclip5',
    cuando: (s) => s.noclips >= 5,
    texto: 'Atravesar ya no duele. Eso es lo que más miedo da.',
  },
];

/**
 * Hitos del mapa, por pasos de esta vuelta. Se dibujan al acercarte (CONFIG.mapa.revelarAl)
 * y quedan dibujados para siempre. `pasos: null` = nunca se revela (aún no existe).
 * Si cambias el umbral de un evento de arriba, cambia también su hito.
 */
export const HITOS: { id: string; pasos: number | null; texto: string }[] = [
  { id: 'papel', pasos: 500, texto: 'Papel arrugado junto a un enchufe' },
  { id: 'letra', pasos: 5_000, texto: 'Más papeles. La misma letra' },
  { id: 'pared', pasos: CONFIG.noclip.pasosMin, texto: 'Una pared que no está del todo ahí' },
  { id: 'mas-alla', pasos: null, texto: 'Más allá de lo dibujado' },
];

/** Nombre y descripción de cada mejora permanente. `v` es el valor por nivel de config.ts */
export const TEXTOS_MEJORAS: Record<MejoraId, { nombre: string; efecto: (v: number) => string }> = {
  memoria: { nombre: 'Memoria muscular', efecto: (v) => `+${Math.round(v * 100)}% pasos` },
  piel: { nombre: 'Piel de moqueta', efecto: (v) => `−${Math.round(v * 100)}% pérdida de cordura` },
  olfato: { nombre: 'Olfato de almendra', efecto: (v) => `+${Math.round(v * 100)}% agua encontrada` },
  mapa: { nombre: 'Mapa a medio dibujar', efecto: (v) => `−${Math.round(v * 100)}% coste de vagabundos` },
  ecos: { nombre: 'Ecos', efecto: (v) => `+${v} vagabundos al empezar` },
};

/** Lo que se ve mientras atraviesas la pared */
export const TEXTO_NOCLIP = ['La pared cede como agua tibia.', 'Caes hacia ningún lado.', 'Hueles a moqueta húmeda.'];

/** Frases sueltas que aparecen cuando la cordura está baja */
export const SUSURROS = [
  'no estás solo',
  'ya caminaste por aquí',
  'date la vuelta',
  'NO TE DES LA VUELTA',
  'cuántos pasos llevas',
  'el zumbido sabe tu nombre',
];
