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
    id: 'puerta',
    cuando: (s) => s.nivel === 0 && s.pasosTotales >= CONFIG.puerta.pasosAparece,
    texto: 'Entre dos pasillos idénticos hay una puerta que antes no estaba. No tiene pomo. No tiene bisagras.',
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

  // ---- Pistas de la puerta: una por No-clip. Las tres juntas dicen cómo abrirla. ----
  {
    id: 'pista1',
    cuando: (s) => s.noclips >= 1 && s.vistos.includes('puerta') && s.pasosTotales >= 3_000,
    nota: true,
    texto:
      '"Hay una puerta a quince mil pasos de la primera mancha. No se abre para quien acaba de llegar. Crucé la pared una vez y seguía sin abrirse."',
  },
  {
    id: 'pista2',
    cuando: (s) => s.noclips >= 2 && s.vistos.includes('puerta') && s.pasosTotales >= 8_000,
    nota: true,
    texto:
      '"Dos veces al otro lado. La puerta ya me mira distinto. Pegué la oreja: detrás no zumba nada. Creo que lo que la cierra es la luz."',
  },
  {
    id: 'pista3',
    cuando: (s) => s.noclips >= 3 && s.vistos.includes('puerta') && s.pasosTotales >= 2_000,
    nota: true,
    texto:
      '"Tres. Ya basta. Ahora tienen que irse las luces, y solo se van si se te va la cabeza: deja el agua. Cuando todo quede negro, empuja." La letra es la tuya.',
  },
  {
    id: 'nivel1',
    cuando: (s) => s.nivel >= 1,
    texto: 'Aquí el aire es más frío y las luces fallan de otra manera. Esto ya no es el vestíbulo.',
  },
  {
    id: 'pasillo-oscuro',
    cuando: (s) => s.nivel === 1 && s.pasosNivel >= CONFIG.pasilloOscuro.pasosNivel1,
    texto: 'Entre dos columnas, donde debería seguir el almacén, hay un pasillo sin luz. Sale aire caliente. Huele a óxido.',
  },
  {
    id: 'nivel2',
    cuando: (s) => s.nivel >= 2,
    texto: 'Tuberías por todas partes. Algunas están calientes. Otras laten, como si algo corriera por dentro.',
  },
  {
    id: 'nota-quieto',
    cuando: (s) => s.nivel >= 2 && s.pasosNivel >= 150,
    nota: true,
    texto:
      '"Si lo oyes acercarse por los tubos, no corras. No andes. No hagas nada. No ve: escucha. Cuando pase de largo, sigue." La letra tiembla al final.',
  },
  {
    id: 'nota-botones',
    cuando: (s) => s.nivel >= 2 && s.cordura <= 45,
    nota: true,
    texto: '"Aquí abajo se te olvida dónde están las cosas. No se van. Solo dejas de verlas. Tócalas igual."',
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
  { id: 'puerta', pasos: CONFIG.puerta.pasosAparece, texto: 'Una puerta sin pomo' },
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

/** Textos de la puerta al Nivel 1 */
export const TEXTOS_PUERTA = {
  nombre: 'Una puerta sin pomo',
  /** Mensaje con la puerta cerrada, según los No-clips hechos (0, 1, 2…). Se usa el último si hay más. */
  cerrada: [
    'La puerta no reconoce tu forma. Aún eres demasiado real.',
    'La puerta no reconoce tu forma. Aún eres real. Algo menos que antes.',
    'La puerta casi reconoce tu forma. Queda poco de ti a este lado.',
  ],
  /** Con los No-clips cumplidos pero las luces encendidas */
  conLuz: 'La puerta te reconoce. Pero no se abre mientras la luz mire.',
  /** A oscuras, sin los No-clips cumplidos */
  oscuraSinReconocer: 'En la oscuridad la puerta parece más cerca. Sigue sin reconocerte.',
  /** A oscuras y lista para abrirse */
  abierta: 'En la oscuridad, la puerta respira. Empuja.',
  /** Lo que pasa al tocarla cuando no se abre (sale en el registro) */
  golpes: [
    'Empujas. La madera está tibia, como si alguien acabara de apoyarse al otro lado.',
    'Llamas con los nudillos. El zumbido responde con el mismo ritmo.',
    'Pegas la oreja. Nada. Ni siquiera el zumbido.',
  ],
  /** Lo que se ve mientras la cruzas */
  cruce: ['La puerta se abre hacia dentro de ti.', 'El zumbido se queda atrás.', 'Huele a hormigón mojado.'],
  /** Aviso en el registro cuando empieza un apagón del Nivel 0 */
  apagon: 'Las luces se apagan todas a la vez. Bajo la puerta asoma una rendija que no es luz.',
};

/** Textos del pasillo oscuro que lleva del Nivel 1 al 2 */
export const TEXTOS_PASILLO_OSCURO = {
  nombre: 'Un pasillo sin luz',
  info: 'Del fondo llega calor. Y un goteo, muy lejos.',
  cruce: ['Las paredes se estrechan hasta rozarte los hombros.', 'Algo hierve dentro de las tuberías.', 'Hace calor. Demasiado.'],
};

/** Lo que se lee (en el subtítulo) en cada fase del monstruo del Nivel 2 */
export const TEXTOS_MONSTRUO = {
  lejos: [
    'Algo se arrastra dentro de las tuberías. Lejos. Por ahora.',
    'Un golpe metálico, muy al fondo. Luego otro. Más cerca.',
    'Las tuberías vibran. Algo grande se mueve por ellas.',
  ],
  cerca: ['Se acerca. No te muevas.', 'Está cerca. Quieto.', 'No camines. No camines. No camines.'],
  encima: 'ESTÁ AQUÍ. NO TE MUEVAS.',
  castigo: ['Te ha oído.', 'Diste un paso. Lo sabe.', 'El metal grita. Algo te ha tocado la nuca.'],
  superado: ['Pasa de largo. Las tuberías vuelven a gotear.', 'Se aleja. Respiras por primera vez en un rato.'],
};

/** Frases sueltas que aparecen cuando la cordura está baja */
export const SUSURROS = [
  'no estás solo',
  'ya caminaste por aquí',
  'date la vuelta',
  'NO TE DES LA VUELTA',
  'cuántos pasos llevas',
  'el zumbido sabe tu nombre',
];
