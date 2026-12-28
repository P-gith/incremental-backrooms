import { CONFIG } from './config';
import { L } from './idioma';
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
    texto: L('Te despiertas sobre una moqueta húmeda. Huele a humedad vieja. Las luces zumban.', 'You wake up on damp carpet. It smells of old mildew. The lights hum.'),
  },
  {
    id: 'pasos10',
    cuando: (s) => s.pasosTotales >= 10,
    texto: L('Todos los pasillos se parecen. Juras que esa mancha ya la viste.', 'Every hallway looks the same. You swear you have seen that stain before.'),
  },
  {
    id: 'agua1',
    cuando: (s) => s.agua >= 1,
    texto: L('Una botella sin etiqueta. Huele a almendras. Algo te dice que es segura.', 'A bottle with no label. It smells of almonds. Something tells you it’s safe.'),
  },
  {
    id: 'nota1',
    cuando: (s) => s.pasosTotales >= 50,
    nota: true,
    texto: L('"Si encuentras esto: no sigas el zumbido. El zumbido te sigue a ti." — sin firma', '"If you find this: don’t follow the hum. The hum follows you." — unsigned'),
  },
  {
    id: 'vag1',
    cuando: (s) => s.vagabundos >= 1,
    texto: L('Alguien más. No habla, pero camina contigo. Es mejor que estar solo.', 'Someone else. They don’t speak, but they walk with you. It’s better than being alone.'),
  },
  {
    id: 'cordura50',
    cuando: (s) => s.cordura <= 50,
    texto: L('El zumbido cambia de tono cuando dejas de prestar atención.', 'The hum changes pitch when you stop paying attention.'),
  },
  {
    id: 'nota2',
    cuando: (s) => s.pasosTotales >= 500,
    nota: true,
    texto: L('"Día 40 (creo). Conté 3.000 pasos en línea recta y volví al mismo sitio."', '"Day 40 (I think). I counted 3,000 steps in a straight line and ended up in the same place."'),
  },
  {
    id: 'cordura20',
    cuando: (s) => s.cordura <= 20,
    texto: L('Las paredes respiran. No, no respiran. ¿Verdad?', 'The walls are breathing. No, they aren’t. Right?'),
  },
  {
    id: 'vag10',
    cuando: (s) => s.vagabundos >= 10,
    texto: L('Ya son diez. Ninguno recuerda cómo llegó. Uno se parece demasiado a ti.', 'Ten of them now. None of them remember how they got here. One looks too much like you.'),
  },
  {
    id: 'nota3',
    cuando: (s) => s.pasosTotales >= 5_000,
    nota: true,
    texto: L('"La letra de estas notas es igual a la mía. No recuerdo haberlas escrito."', '"The handwriting on these notes is the same as mine. I don’t remember writing them."'),
  },
  {
    id: 'puerta',
    cuando: (s) => s.nivel === 0 && s.pasosTotales >= CONFIG.puerta.pasosAparece,
    texto: L('Entre dos pasillos idénticos hay una puerta que antes no estaba. No tiene pomo. No tiene bisagras.', 'Between two identical hallways there is a door that wasn’t there before. No knob. No hinges.'),
  },
  {
    id: 'pasos20k',
    cuando: (s) => s.pasosTotales >= 20_000,
    texto: L('Una pared parpadea, como si no estuviera del todo ahí. Si empujas lo bastante fuerte, quizá ceda.', 'A wall flickers, as if it weren’t quite there. If you push hard enough, it might give.'),
  },

  // ---- Después del primer no-clip ----
  {
    id: 'noclip1',
    cuando: (s) => s.noclips >= 1,
    texto: L('Al otro lado de la pared… la misma moqueta. El mismo zumbido. Pero en el bolsillo llevas algo que brilla y no pesa nada.', 'On the other side of the wall… the same carpet. The same hum. But in your pocket there is something that glows and weighs nothing.'),
  },
  {
    id: 'nota4',
    cuando: (s) => s.noclips >= 1 && s.pasosTotales >= 1_000,
    nota: true,
    texto: L('"Los fragmentos no son de aquí. Por eso queman al tocarlos. Por eso los guardo."', '"The fragments aren’t from here. That is why they burn to the touch. That is why I keep them."'),
  },
  {
    id: 'ecos1',
    cuando: (s) => s.noclips >= 1 && (s.mejoras.ecos ?? 0) >= 1 && s.vagabundos >= 1,
    texto: L('Los vagabundos que te esperaban al llegar no te miran a los ojos. Andan exactamente como tú.', 'The wanderers who were waiting when you arrived won’t meet your eyes. They walk exactly like you.'),
  },
  {
    id: 'nota5',
    cuando: (s) => s.noclips >= 2 && s.pasosTotales >= 5_000,
    nota: true,
    texto: L('"Tercera vez que cruzo. O cuarta. La mancha de la moqueta tiene ahora la forma de mi mano."', '"Third time crossing. Or fourth. The stain on the carpet is shaped like my hand now."'),
  },

  // ---- Pistas de la puerta: una por No-clip. Las tres juntas dicen cómo abrirla. ----
  {
    id: 'pista1',
    cuando: (s) => s.noclips >= 1 && s.vistos.includes('puerta') && s.pasosTotales >= 3_000,
    nota: true,
    texto:
      L('"Hay una puerta a quince mil pasos de la primera mancha. No se abre para quien acaba de llegar. Crucé la pared una vez y seguía sin abrirse."', '"There is a door fifteen thousand steps from the first stain. It doesn’t open for those who just arrived. I crossed the wall once and it still wouldn’t open."'),
  },
  {
    id: 'pista2',
    cuando: (s) => s.noclips >= 2 && s.vistos.includes('puerta') && s.pasosTotales >= 8_000,
    nota: true,
    texto:
      L('"Dos veces al otro lado. La puerta ya me mira distinto. Pegué la oreja: detrás no zumba nada. Creo que lo que la cierra es la luz."', '"Twice through to the other side. The door looks at me differently now. I put my ear to it: nothing hums behind it. I think what keeps it shut is the light."'),
  },
  {
    id: 'pista3',
    cuando: (s) => s.noclips >= 3 && s.vistos.includes('puerta') && s.pasosTotales >= 2_000,
    nota: true,
    texto:
      L('"Tres. Ya basta. Ahora tienen que irse las luces, y solo se van si se te va la cabeza: deja el agua. Cuando todo quede negro, empuja." La letra es la tuya.', '"Three. Enough. Now the lights have to go, and they only go if your mind does: stop drinking the water. When everything turns black, push." The handwriting is yours.'),
  },
  {
    id: 'nivel1',
    cuando: (s) => s.nivel >= 1,
    texto: L('Aquí el aire es más frío y las luces fallan de otra manera. Esto ya no es el vestíbulo.', 'The air is colder here and the lights fail differently. This isn’t the lobby anymore.'),
  },
  {
    id: 'pasillo-oscuro',
    cuando: (s) => s.nivel === 1 && s.pasosNivel >= CONFIG.pasilloOscuro.pasosNivel1,
    texto: L('Entre dos columnas, donde debería seguir el almacén, hay un pasillo sin luz. Sale aire caliente. Huele a óxido.', 'Between two pillars, where the warehouse should go on, there is an unlit corridor. Warm air comes out of it. It smells of rust.'),
  },
  {
    id: 'nivel2',
    cuando: (s) => s.nivel >= 2,
    texto: L('Tuberías por todas partes. Algunas están calientes. Otras laten, como si algo corriera por dentro.', 'Pipes everywhere. Some are hot. Others throb, as if something were running through them.'),
  },
  {
    id: 'nota-quieto',
    cuando: (s) => s.nivel >= 2 && s.pasosNivel >= 150,
    nota: true,
    texto:
      L('"Si lo oyes acercarse por los tubos, no corras. No andes. No hagas nada. No ve: escucha. Cuando pase de largo, sigue." La letra tiembla al final.', '"If you hear it coming through the pipes, don’t run. Don’t walk. Do nothing. It doesn’t see: it listens. When it passes, keep going." The handwriting shakes at the end.'),
  },
  {
    id: 'nota-botones',
    cuando: (s) => s.nivel >= 2 && s.cordura <= 45,
    nota: true,
    texto: L('"Aquí abajo se te olvida dónde están las cosas. No se van. Solo dejas de verlas. Tócalas igual."', '"Down here you forget where things are. They don’t leave. You just stop seeing them. Touch them anyway."'),
  },
  {
    id: 'escaleras',
    cuando: (s) => s.nivel === 2 && s.pasosNivel >= CONFIG.escaleras.pasosNivel2,
    texto: L('Entre dos tuberías hay unas escaleras que bajan al agua. Del fondo sube una luz azul. Se oye llover.', 'Between two pipes, a flight of stairs goes down into water. Blue light rises from below. You can hear rain.'),
  },
  {
    id: 'nivel3',
    cuando: (s) => s.nivel >= 3,
    texto: L('Un acuario. Huele a cloro y a cera. Los tanques están llenos y no hay nada dentro. Llueve en alguna parte.', 'An aquarium. It smells of chlorine and floor wax. The tanks are full and there is nothing in them. It is raining somewhere.'),
  },
  {
    id: 'nota-bucle',
    cuando: (s) => s.nivel >= 3 && s.pasosNivel >= 100,
    nota: true,
    texto: L(
      '"No avanzas: das vueltas. Apréndete el pasillo. La flecha, la grieta, el banco, el cartel. Cuando algo no esté como antes, enfócalo con la cámara. Es la única forma de bajar."',
      '"You are not moving forward: you are going in circles. Learn the hallway. The arrow, the crack, the bench, the sign. When something is not as it was, focus the camera on it. It is the only way down."',
    ),
  },
  {
    id: 'nota-falsos',
    cuando: (s) => s.nivel >= 3 && s.cordura < CONFIG.acuario.bucle.umbralFalsos,
    nota: true,
    texto: L('"Cuando estás mal, ves cambios que no existen. Mira un rato: lo falso parpadea."', '"When you are not well, you see changes that are not there. Watch for a while: what is false flickers."'),
  },
  {
    id: 'profundidad5',
    cuando: (s) => s.profundidad >= 5,
    texto: L('El agua ya te cubre los zapatos. Está limpia. Está tibia. No te apetece irte.', 'The water covers your shoes now. It is clean. It is warm. You do not feel like leaving.'),
  },
  {
    id: 'noclip5',
    cuando: (s) => s.noclips >= 5,
    texto: L('Atravesar ya no duele. Eso es lo que más miedo da.', 'Crossing doesn’t hurt anymore. That’s the scariest part.'),
  },
];

/**
 * Hitos del mapa, por pasos de esta vuelta. Se dibujan al acercarte (CONFIG.mapa.revelarAl)
 * y quedan dibujados para siempre. `pasos: null` = nunca se revela (aún no existe).
 * Si cambias el umbral de un evento de arriba, cambia también su hito.
 */
export const HITOS: { id: string; pasos: number | null; texto: string }[] = [
  { id: 'papel', pasos: 500, texto: L('Papel arrugado junto a un enchufe', 'Crumpled paper next to an outlet') },
  { id: 'letra', pasos: 5_000, texto: L('Más papeles. La misma letra', 'More papers. The same handwriting') },
  { id: 'puerta', pasos: CONFIG.puerta.pasosAparece, texto: L('Una puerta sin pomo', 'A door with no knob') },
  { id: 'pared', pasos: CONFIG.noclip.pasosMin, texto: L('Una pared que no está del todo ahí', 'A wall that isn’t quite there') },
  { id: 'mas-alla', pasos: null, texto: L('Más allá de lo dibujado', 'Beyond what is drawn') },
];

/** Nombre y descripción de cada mejora permanente. `v` es el valor por nivel de config.ts */
export const TEXTOS_MEJORAS: Record<MejoraId, { nombre: string; efecto: (v: number) => string }> = {
  memoria: { nombre: L('Memoria muscular', 'Muscle memory'), efecto: (v) => L(`+${Math.round(v * 100)}% pasos`, `+${Math.round(v * 100)}% steps`) },
  piel: { nombre: L('Piel de moqueta', 'Carpet skin'), efecto: (v) => L(`−${Math.round(v * 100)}% pérdida de cordura`, `−${Math.round(v * 100)}% sanity loss`) },
  olfato: { nombre: L('Olfato de almendra', 'Almond nose'), efecto: (v) => L(`+${Math.round(v * 100)}% agua encontrada`, `+${Math.round(v * 100)}% water found`) },
  mapa: { nombre: L('Mapa a medio dibujar', 'Half-drawn map'), efecto: (v) => L(`−${Math.round(v * 100)}% coste de vagabundos`, `−${Math.round(v * 100)}% wanderer cost`) },
  ecos: { nombre: L('Ecos', 'Echoes'), efecto: (v) => L(`+${v} vagabundos al empezar`, `+${v} wanderers at the start`) },
};

/** Lo que se ve mientras atraviesas la pared */
export const TEXTO_NOCLIP = L(['La pared cede como agua tibia.', 'Caes hacia ningún lado.', 'Hueles a moqueta húmeda.'], ['The wall gives way like warm water.', 'You fall toward nowhere.', 'You smell damp carpet.']);

/** Textos de la puerta al Nivel 1 */
export const TEXTOS_PUERTA = {
  nombre: L('Una puerta sin pomo', 'A door with no knob'),
  /** Mensaje con la puerta cerrada, según los No-clips hechos (0, 1, 2…). Se usa el último si hay más. */
  cerrada: [
    L('La puerta no reconoce tu forma. Aún eres demasiado real.', 'The door doesn’t recognize your shape. You are still too real.'),
    L('La puerta no reconoce tu forma. Aún eres real. Algo menos que antes.', 'The door doesn’t recognize your shape. You are still real. A little less than before.'),
    L('La puerta casi reconoce tu forma. Queda poco de ti a este lado.', 'The door almost recognizes your shape. Not much of you is left on this side.'),
  ],
  /** Con los No-clips cumplidos pero las luces encendidas */
  conLuz: L('La puerta te reconoce. Pero no se abre mientras la luz mire.', 'The door recognizes you. But it won’t open while the light is watching.'),
  /** A oscuras, sin los No-clips cumplidos */
  oscuraSinReconocer: L('En la oscuridad la puerta parece más cerca. Sigue sin reconocerte.', 'In the dark the door seems closer. It still doesn’t recognize you.'),
  /** A oscuras y lista para abrirse */
  abierta: L('En la oscuridad, la puerta respira. Empuja.', 'In the dark, the door breathes. Push.'),
  /** Lo que pasa al tocarla cuando no se abre (sale en el registro) */
  golpes: [
    L('Empujas. La madera está tibia, como si alguien acabara de apoyarse al otro lado.', 'You push. The wood is warm, as if someone had just leaned against the other side.'),
    L('Llamas con los nudillos. El zumbido responde con el mismo ritmo.', 'You knock. The hum answers with the same rhythm.'),
    L('Pegas la oreja. Nada. Ni siquiera el zumbido.', 'You put your ear to it. Nothing. Not even the hum.'),
  ],
  /** Lo que se ve mientras la cruzas */
  cruce: L(['La puerta se abre hacia dentro de ti.', 'El zumbido se queda atrás.', 'Huele a hormigón mojado.'], ['The door opens inward, into you.', 'The hum stays behind.', 'It smells of wet concrete.']),
  /** Aviso en el registro cuando empieza un apagón del Nivel 0 */
  apagon: L('Las luces se apagan todas a la vez. Bajo la puerta asoma una rendija que no es luz.', 'The lights all go out at once. Under the door there is a gap that isn’t light.'),
};

/** Textos del pasillo oscuro que lleva del Nivel 1 al 2 */
export const TEXTOS_PASILLO_OSCURO = {
  nombre: L('Un pasillo sin luz', 'An unlit corridor'),
  info: L('Del fondo llega calor. Y un goteo, muy lejos.', 'Heat rises from the far end. And a dripping, very far away.'),
  cruce: L(['Las paredes se estrechan hasta rozarte los hombros.', 'Algo hierve dentro de las tuberías.', 'Hace calor. Demasiado.'], ['The walls narrow until they brush your shoulders.', 'Something is boiling inside the pipes.', 'It’s hot. Too hot.']),
};

/** Textos de las escaleras inundadas que llevan del Nivel 2 al 3 */
export const TEXTOS_ESCALERAS = {
  nombre: L('Unas escaleras inundadas', 'Flooded stairs'),
  info: L('Bajan hasta el agua. Y siguen bajando.', 'They go down to the water. And keep going down.'),
  cruce: L(
    ['El agua te llega al pecho. Luego, a los ojos.', 'No necesitas respirar. Eso debería preocuparte.', 'Sales por el otro lado, seco. Huele a cloro.'],
    ['The water reaches your chest. Then your eyes.', 'You do not need to breathe. That should worry you.', 'You come out the other side, dry. It smells of chlorine.'],
  ),
};

/** Nivel 3: enfocar con la cámara lo que ha cambiado */
export const TEXTOS_ACUARIO = {
  boton: L('Enfocar', 'Focus'),
  bajarCamara: L('Bajar la cámara', 'Lower camera'),
  profundidad: L('Profundidad', 'Depth'),
  ayuda: L('¿Qué ha cambiado? Tócalo.', 'What has changed? Tap it.'),
  nada: L('No hay nada cerca que enfocar. Camina un poco más.', 'Nothing close enough to focus on. Walk a little further.'),
  piezas: {
    salida: L('La señal de salida', 'The exit sign'),
    grieta: L('La grieta del cristal', 'The crack in the glass'),
    banco: L('El banco', 'The bench'),
    cartel: L('El cartel de suelo mojado', 'The wet floor sign'),
  },
  acierto: L(
    ['No estaba así. El pasillo baja un poco más.', 'Lo has visto. El suelo se inclina bajo tus pies.', 'La cámara lo confirma. Estás más abajo.'],
    ['It was not like that. The hallway goes a little deeper.', 'You saw it. The floor tilts beneath your feet.', 'The camera confirms it. You are further down.'],
  ),
  fallo: L(
    ['Siempre ha estado así. Vuelves a estar al principio.', 'No ha cambiado nada. Solo tú.'],
    ['It was always like that. You are back at the start.', 'Nothing has changed. Only you.'],
  ),
  falso: L('En la grabación no hay nada raro. Lo has visto solo tú.', 'There is nothing strange on the tape. Only you saw it.'),
  deLargo: L('Algo no estaba como antes. Ya lo has dejado atrás.', 'Something was not as it was. You have already walked past it.'),
  silencio: L('Ha dejado de llover.', 'It has stopped raining.'),
};

/** Lo que se lee (en el subtítulo) en cada fase del monstruo del Nivel 2 */
export const TEXTOS_MONSTRUO = {
  lejos: [
    L('Algo se arrastra dentro de las tuberías. Lejos. Por ahora.', 'Something drags itself through the pipes. Far away. For now.'),
    L('Un golpe metálico, muy al fondo. Luego otro. Más cerca.', 'A metallic bang, far off. Then another. Closer.'),
    L('Las tuberías vibran. Algo grande se mueve por ellas.', 'The pipes vibrate. Something big is moving through them.'),
  ],
  cerca: L(['Se acerca. No te muevas.', 'Está cerca. Quieto.', 'No camines. No camines. No camines.'], ['It’s coming. Don’t move.', 'It’s close. Stay still.', 'Don’t walk. Don’t walk. Don’t walk.']),
  encima: L('ESTÁ AQUÍ. NO TE MUEVAS.', 'IT IS HERE. DO NOT MOVE.'),
  castigo: L(['Te ha oído.', 'Diste un paso. Lo sabe.', 'El metal grita. Algo te ha tocado la nuca.'], ['It heard you.', 'You took a step. It knows.', 'The metal screams. Something touched the back of your neck.']),
  superado: L(['Pasa de largo. Las tuberías vuelven a gotear.', 'Se aleja. Respiras por primera vez en un rato.'], ['It passes by. The pipes start dripping again.', 'It moves away. You breathe for the first time in a while.']),
};

/** Frases sueltas que aparecen cuando la cordura está baja */
export const SUSURROS = L(
  ['no estás solo', 'ya caminaste por aquí', 'date la vuelta', 'NO TE DES LA VUELTA', 'cuántos pasos llevas', 'el zumbido sabe tu nombre'],
  ['you are not alone', 'you walked here before', 'turn around', 'DON’T TURN AROUND', 'how many steps now', 'the hum knows your name'],
);
