import './style.css';
import {
  actualizarAudio,
  alSonarSusto,
  apagonAudio,
  aplicarAjustes,
  iniciarAudio,
  monstruoAudio,
  monstruoGolpe,
  musicaNivel,
  pausarAudio,
  sustoAudio,
} from './audio';
import { ApagonNivel0 } from './apagon';
import { CONFIG } from './config';
import { fmt, fmtTiempo } from './format';
import {
  beberAgua,
  caminar,
  castigoMonstruo,
  cruzarPasilloOscuro,
  comprarMejora,
  comprarVagabundo,
  comprarZapatos,
  cruzarPuerta,
  bajarEscaleras,
  descender,
  escalerasVisibles,
  falloEnfoque,
  fragmentosPorNoclip,
  hacerNoclip,
  pasilloOscuroVisible,
  pasosPorClic,
  premioMonstruo,
  progresoOffline,
  puedeAbrirPuerta,
  puertaVisible,
  revisarMapa,
  tick,
} from './game';
import { Acuario } from './acuario';
import { Almacen } from './almacen';
import type { Pieza } from './bucle';
import { Monstruo } from './monstruo';
import { Tuberias } from './tuberias';
import { Pasillo } from './pasillo';
import { crearIluminacion, type Iluminacion } from './luces';
import { cambiarIdioma, type Idioma, L } from './idioma';
import { borrar, cargar, cargarAjustes, guardar, guardarAjustes } from './save';
import { MEJORA_IDS } from './state';
import {
  EVENTOS,
  TEXTOS_ACUARIO,
  TEXTOS_ESCALERAS,
  TEXTOS_MEJORAS,
  TEXTOS_MONSTRUO,
  TEXTOS_PASILLO_OSCURO,
  TEXTOS_PUERTA,
} from './story';
import {
  actualizarRec,
  agregarNota,
  animarNoclip,
  canvasEscena,
  colocarEnfoque,
  lienzoAcuario,
  lienzoAlmacen,
  lienzoPasillo,
  lienzoTuberias,
  efectoPaso,
  efectosLocura,
  golpeVHS,
  log,
  modoEnfoque,
  montarUI,
  mostrarApagon,
  mostrarEscena,
  mostrarMonstruo,
  ocultarEscena,
  preguntar,
  render,
} from './ui';

const state = cargar();
montarUI(document.querySelector<HTMLDivElement>('#app')!);
/** Pasillo del Nivel 0 (canvas). Se dibuja mientras no haya otra escena montada */
const pasillo = new Pasillo(lienzoPasillo());

// Notas ya encontradas en partidas anteriores
for (const ev of EVENTOS) {
  if (ev.nota && state.vistos.includes(ev.id)) agregarNota(ev.texto, false);
}

// Progreso offline, contado a la manera de las Backrooms
const off = progresoOffline(state);
if (off.pasos > 0) {
  log(
    L(
      `Mientras no estabas (${fmtTiempo(off.segundos)}), algo caminó ${fmt(off.pasos)} pasos. No eran tuyos.`,
      `While you were gone (${fmtTiempo(off.segundos)}), something walked ${fmt(off.pasos)} steps. They weren’t yours.`,
    ),
    'offline',
  );
}

function revisarEventos(): void {
  if (revisarMapa(state) > 0) log(L('Añades un trazo al mapa. Te tiembla la mano.', 'You add a line to the map. Your hand is shaking.'), 'nota');
  for (const ev of EVENTOS) {
    if (state.vistos.includes(ev.id) || !ev.cuando(state)) continue;
    state.vistos.push(ev.id);
    if (ev.nota) {
      agregarNota(ev.texto);
      log(L('Encontraste una nota en el suelo.', 'You found a note on the floor.'), 'nota');
    } else {
      log(ev.texto);
    }
  }
}

// ---- Controles ----
const on = (id: string, fn: () => void) =>
  document.getElementById(id)!.addEventListener('click', () => {
    fn();
    revisarEventos();
    render(state);
  });

/** Caminar: con el botón o haciendo clic en la escena (x, y = dónde se hizo clic) */
function darPaso(x?: number, y?: number): void {
  iniciarAudio(); // los navegadores solo dejan sonar audio tras un gesto del jugador
  if (pausado) return;
  // Con la cámara levantada no se camina: tocar fuera de un recuadro la baja
  if (enfocando) {
    ponerEnfoque(false);
    return;
  }
  efectoPaso('+' + fmt(pasosPorClic(state)), x, y);
  // Nivel 2: con el monstruo encima, dar un paso te delata
  if (state.nivel === 2 && monstruo.moverse()) {
    castigoMonstruo(state);
    monstruoGolpe();
    golpeVHS(1100);
    log(alAzar(TEXTOS_MONSTRUO.castigo), 'peligro');
  }
  if (iluminacion) iluminacion.darPaso?.();
  else pasillo.darPaso();
  if (caminar(state) && state.vistos.includes('agua1')) log(L('Otra botella de agua de almendra.', 'Another bottle of almond water.'));
  revisarEventos();
  render(state);
}
document.getElementById('btn-caminar')!.addEventListener('click', (e) => {
  // Con teclado (Enter/Espacio) el clic no trae coordenadas: el efecto sale en el centro
  if (e.detail === 0) darPaso();
  else darPaso(e.clientX, e.clientY);
});
// Toda la escena es el botón de caminar: los clics que no caen en un control del HUD
document.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  if (t.closest('button, input, a, .cajon, .dialogo, .debug, .velo')) return;
  if (!document.getElementById('dialogo')!.hidden) return;
  darPaso(e.clientX, e.clientY);
});
on('btn-agua', () => {
  if (beberAgua(state)) log(L('El sabor dulce te calma. El zumbido se aleja un poco.', 'The sweet taste calms you. The hum drifts away a little.'));
});
on('btn-vag', () => {
  comprarVagabundo(state);
});
on('btn-zap', () => {
  comprarZapatos(state);
});
for (const id of MEJORA_IDS) {
  on(`mej-${id}`, () => {
    if (comprarMejora(state, id)) log(`${TEXTOS_MEJORAS[id].nombre}: ${L('algo en ti ya no se olvida.', 'something in you no longer forgets.')}`);
  });
}

// ---- No-clip ----
/** Mientras atraviesas la pared el tiempo se detiene */
let pausado = false;
on('btn-noclip', async () => {
  const gana = fragmentosPorNoclip(state);
  if (pausado || gana <= 0) return;
  const ok = await preguntar(
    L(
      `Si empujas, la pared cederá. Perderás los pasos, los vagabundos, los zapatos y el agua de esta vuelta. ` +
        (state.profundidad > 0 ? 'Subirás a la superficie: la Profundidad vuelve a 0. ' : '') +
        `Te llevarás ${gana} Fragmento${gana === 1 ? '' : 's'} de Realidad.`,
      `If you push, the wall will give. You will lose this loop’s steps, wanderers, shoes and water. ` +
        (state.profundidad > 0 ? 'You will rise to the surface: Depth goes back to 0. ' : '') +
        `You will take ${gana} Reality Fragment${gana === 1 ? '' : 's'} with you.`,
    ),
    L('Atravesar', 'Pass through'),
    L('Todavía no', 'Not yet'),
  );
  if (!ok || fragmentosPorNoclip(state) <= 0) return;
  pausado = true;
  apagon0.terminar();
  golpeVHS(1200);
  await animarNoclip(() => {
    hacerNoclip(state);
    document.getElementById('log')!.replaceChildren();
    guardar(state);
    render(state);
  });
  pausado = false;
  ultimo = performance.now();
  revisarEventos();
  render(state);
});
// ---- Puerta al Nivel 1 ----
/** Apagones del vestíbulo: solo con la puerta a la vista y la cordura baja */
const apagon0 = new ApagonNivel0();
apagon0.alCambiar = (fase) => {
  mostrarApagon(fase);
  apagonAudio(fase === 'oscuro');
  if (fase !== 'luz') golpeVHS(fase === 'oscuro' ? 600 : 300);
  if (fase === 'oscuro') log(TEXTOS_PUERTA.apagon);
};
let golpe = 0;
on('btn-puerta', async () => {
  if (pausado || !puertaVisible(state)) return;
  if (!puedeAbrirPuerta(state, apagon0.aOscuras)) {
    log(TEXTOS_PUERTA.golpes[golpe++ % TEXTOS_PUERTA.golpes.length]);
    return;
  }
  pausado = true;
  apagon0.terminar();
  golpeVHS(1200);
  await animarNoclip(
    () => {
      cruzarPuerta(state);
      guardar(state);
      render(state);
    },
    TEXTOS_PUERTA.cruce,
    // La escena del Nivel 1 se monta con el velo aún puesto, para que no asome el vestíbulo
    () => entrarEscena(1),
  );
  pausado = false;
  ultimo = performance.now();
  revisarEventos();
  render(state);
});

// ---- Pasillo oscuro al Nivel 2 ----
on('btn-oscuro', async () => {
  if (pausado || !pasilloOscuroVisible(state)) return;
  pausado = true;
  golpeVHS(1200);
  await animarNoclip(
    () => {
      cruzarPasilloOscuro(state);
      guardar(state);
      render(state);
    },
    TEXTOS_PASILLO_OSCURO.cruce,
    () => entrarEscena(2),
  );
  pausado = false;
  ultimo = performance.now();
  revisarEventos();
  render(state);
});

// ---- Escaleras inundadas al Nivel 3 ----
on('btn-escaleras', async () => {
  if (pausado || !escalerasVisibles(state)) return;
  pausado = true;
  golpeVHS(1200);
  await animarNoclip(
    () => {
      bajarEscaleras(state);
      guardar(state);
      render(state);
    },
    TEXTOS_ESCALERAS.cruce,
    () => entrarEscena(3),
  );
  pausado = false;
  ultimo = performance.now();
  revisarEventos();
  render(state);
});

// ---- Bucle del Nivel 3: enfocar lo que ha cambiado ----
/** La cámara está levantada, eligiendo qué enfocar */
let enfocando = false;
function ponerEnfoque(activo: boolean): void {
  enfocando = activo;
  modoEnfoque(activo);
}
on('btn-enfocar', () => {
  iniciarAudio();
  if (pausado || !acuario) return;
  if (enfocando) return ponerEnfoque(false);
  const piezas = acuario.enfocables();
  if (!piezas.length) return log(TEXTOS_ACUARIO.nada);
  colocarEnfoque(piezas);
  ponerEnfoque(true);
  log(TEXTOS_ACUARIO.ayuda);
});
for (const b of document.querySelectorAll<HTMLButtonElement>('#enfoque button')) {
  b.addEventListener('click', () => {
    const pieza = b.dataset.pieza as Pieza;
    const e = acuario?.enfocables().find((x) => x.pieza === pieza);
    ponerEnfoque(false);
    if (pausado || !acuario || !e) return;
    const fin = acuario.enfocar(e.k, pieza);
    if (fin === 'acierto') {
      descender(state);
      golpeVHS(450);
      log(alAzar(TEXTOS_ACUARIO.acierto));
    } else {
      falloEnfoque(state);
      golpeVHS(1000);
      log(fin === 'falso' ? TEXTOS_ACUARIO.falso : alAzar(TEXTOS_ACUARIO.fallo), 'peligro');
    }
    revisarEventos();
    render(state);
  });
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && enfocando) ponerEnfoque(false);
});

// ---- Monstruo del Nivel 2 ----
const alAzar = <T>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)];
const monstruo = new Monstruo();
monstruo.alCambiar = (fase, fin) => {
  if (fase === 'lejos') log(alAzar(TEXTOS_MONSTRUO.lejos));
  else if (fase === 'cerca') log(alAzar(TEXTOS_MONSTRUO.cerca), 'peligro');
  else if (fase === 'encima') {
    log(TEXTOS_MONSTRUO.encima, 'peligro');
    golpeVHS(400);
  } else if (fase === 'se-va' && fin === 'superado') {
    premioMonstruo(state);
    log(alAzar(TEXTOS_MONSTRUO.superado));
  }
};

// Confirmación en dos toques (confirm() no funciona en todos los navegadores embebidos)
let resetArmado = false;
on('btn-reset', () => {
  const btn = document.getElementById('btn-reset')!;
  if (!resetArmado) {
    resetArmado = true;
    btn.textContent = L('¿Seguro? Toca otra vez', 'Sure? Tap again');
    setTimeout(() => {
      resetArmado = false;
      btn.textContent = L('Borrar partida', 'Delete save');
    }, 3000);
    return;
  }
  borrar();
  location.reload();
});

// El susto del Nivel 1 también se ve: la cinta da un golpe
alSonarSusto(() => golpeVHS(900));

// ---- Sonido ----
const ajustes = cargarAjustes();
const btnSilencio = document.getElementById('btn-silencio')!;
const volumen = document.getElementById('volumen') as HTMLInputElement;
function mostrarAjustes(): void {
  btnSilencio.textContent = ajustes.silencio ? L('Sonido: no', 'Sound: off') : L('Sonido: sí', 'Sound: on');
  btnSilencio.setAttribute('aria-pressed', String(ajustes.silencio));
  btnSilencio.parentElement!.classList.toggle('mudo', ajustes.silencio);
  volumen.value = String(Math.round(ajustes.volumen * 100));
  aplicarAjustes(ajustes);
}
btnSilencio.addEventListener('click', () => {
  ajustes.silencio = !ajustes.silencio;
  mostrarAjustes();
  guardarAjustes(ajustes);
});
volumen.addEventListener('input', () => {
  ajustes.volumen = Number(volumen.value) / 100;
  aplicarAjustes(ajustes);
});
volumen.addEventListener('change', () => guardarAjustes(ajustes));
mostrarAjustes();

// ---- Idioma: se guarda la partida y se recarga con los textos nuevos ----
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-idioma]')) {
  b.addEventListener('click', () => {
    if (b.getAttribute('aria-pressed') === 'true') return;
    guardar(state);
    cambiarIdioma(b.dataset.idioma as Idioma);
  });
}

// ---- Escena de fondo e iluminación de cada nivel ----
/** 1 = almacén (o la foto con focos), 2 = tuberías, 3 = acuario */
type NivelConEscena = 1 | 2 | 3;
/** Lo que hace falta de una escena con luces: la foto con focos (luces.ts) o el almacén 3D */
type EscenaConLuces = Pick<
  Iluminacion,
  'alCambiarApagon' | 'encenderTodo' | 'actualizar' | 'apagon' | 'parpadear' | 'cantidad' | 'estados'
> & { darPaso?: () => void };
let iluminacion: EscenaConLuces | null = null;
/** La escena del Nivel 2, para avisarle de lo cerca que está el monstruo */
let tuberias: Tuberias | null = null;
/** La escena del Nivel 3, para saber qué se puede enfocar */
let acuario: Acuario | null = null;
/** Evita que una carga lenta pise a otra más reciente */
let escenaPedida = 0;

/**
 * Monta la escena del nivel de fondo. Con `intro`, se ve nítida unos segundos antes de pasar
 * detrás de la interfaz. Se resuelve en cuanto la escena está montada (sin esperar a la intro).
 */
async function entrarEscena(nivel: NivelConEscena, intro = true): Promise<void> {
  const pedida = ++escenaPedida;
  salirEscena();
  escenaPedida = pedida;
  try {
    const almacen = nivel === 1 && CONFIG.almacen.activo;
    document.body.classList.toggle('escena-almacen', almacen);
    document.body.classList.toggle('escena-tuberias', nivel === 2);
    document.body.classList.toggle('escena-acuario', nivel === 3);
    const nombre = { 1: CONFIG.niveles[1].nombre, 2: CONFIG.tuberias.nombre, 3: CONFIG.acuario.nombre }[nivel];
    if (nivel === 3) {
      acuario = new Acuario(lienzoAcuario());
      acuario.profundidad = state.profundidad;
      acuario.alPasarDeLargo = () => log(TEXTOS_ACUARIO.deLargo);
    }
    if (nivel === 2) tuberias = new Tuberias(lienzoTuberias());
    const ilu: EscenaConLuces =
      acuario ?? tuberias ?? (almacen ? new Almacen(lienzoAlmacen()) : await crearIluminacion(canvasEscena(), CONFIG.niveles[1]));
    if (pedida !== escenaPedida) return;
    ilu.alCambiarApagon = (activo) => {
      // En el acuario no entra la estática: el ambiente se calla y ya está
      apagonAudio(activo, nivel !== 3);
      if (activo && nivel === 3) log(TEXTOS_ACUARIO.silencio);
      document.body.classList.toggle('escena-oscura', activo);
      if (activo) golpeVHS(600);
    };
    ilu.encenderTodo();
    ilu.actualizar(state.cordura);
    iluminacion = ilu;
    void mostrarEscena(nombre, intro);
  } catch (e) {
    console.warn('[luces] No se pudo montar la escena; el juego sigue con el fondo normal.', e);
  }
}

function salirEscena(): void {
  escenaPedida++;
  iluminacion = null;
  tuberias = null;
  acuario = null;
  ponerEnfoque(false);
  apagonAudio(false);
  document.body.classList.remove('escena-oscura', 'escena-almacen', 'escena-tuberias', 'escena-acuario');
  ocultarEscena();
}

// ---- Depuración (solo en npm run dev; no llega al juego publicado) ----
if (import.meta.env.DEV) {
  const conLuces = (fn: (ilu: EscenaConLuces) => void) => () => {
    if (iluminacion) fn(iluminacion);
  };
  void import('./debug').then(({ montarDebug }) =>
    montarDebug(
      state,
      () => {
        revisarEventos();
        render(state);
      },
      [
        {
          texto: 'Probar escena Nivel 1',
          fn: () => {
            state.nivel = 1;
            void entrarEscena(1);
          },
        },
        {
          texto: 'Pasillo oscuro: aparecer',
          fn: () => {
            if (state.nivel !== 1) {
              state.nivel = 1;
              void entrarEscena(1, false);
            }
            state.pasosNivel = Math.max(state.pasosNivel, CONFIG.pasilloOscuro.pasosNivel1);
          },
        },
        {
          texto: 'Probar escena Nivel 2',
          fn: () => {
            state.nivel = 2;
            void entrarEscena(2);
          },
        },
        {
          texto: 'Escaleras: aparecer',
          fn: () => {
            if (state.nivel !== 2) {
              state.nivel = 2;
              void entrarEscena(2, false);
            }
            state.pasosNivel = Math.max(state.pasosNivel, CONFIG.escaleras.pasosNivel2);
          },
        },
        {
          texto: 'Probar escena Nivel 3',
          fn: () => {
            state.nivel = 3;
            void entrarEscena(3);
          },
        },
        { texto: 'Acuario: cambiar algo', fn: () => acuario?.forzarCambio() },
        { texto: 'Profundidad +1', fn: () => descender(state) },
        { texto: 'Monstruo: venir ya', fn: () => monstruo.venir() },
        {
          texto: 'Volver al Nivel 0',
          fn: () => {
            state.nivel = 0;
            state.pasosNivel = 0;
            salirEscena();
          },
        },
        { texto: 'Puerta: apagón ya', fn: () => apagon0.empezar() },
        { texto: 'Puerta: fin del apagón', fn: () => apagon0.terminar() },
        { texto: 'Luces: apagón', fn: conLuces((ilu) => ilu.apagon()) },
        {
          texto: 'Luces: parpadeo',
          fn: conLuces((ilu) => {
            for (let k = 0; k < 2; k++) ilu.parpadear(Math.floor(Math.random() * ilu.cantidad), 500 + Math.random() * 900);
          }),
        },
        { texto: 'Luces: encender todo', fn: conLuces((ilu) => ilu.encenderTodo()) },
        { texto: 'Audio: susto ya', fn: () => void sustoAudio(true) },
      ],
      () =>
        [
          `Nivel ${state.nivel} · No-clips ${state.noclips} · Puerta ${puertaVisible(state) ? 'a la vista' : 'oculta'} · Apagón N0: ${apagon0.fase}`,
          acuario ? `Bucle: vuelta ${acuario.vueltaActual} · cambio ${JSON.stringify(acuario.bucle.vuelta(acuario.vueltaActual, state.cordura))}` : '',
          `Pasos en este nivel ${fmt(state.pasosNivel)} · Monstruo: ${monstruo.fase} (${monstruo.cercania().toFixed(2)})`,
          iluminacion ? `Luces: ${iluminacion.estados().map((m) => (m === 'on' ? '●' : m === 'off' ? '○' : '◐')).join('')}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
    ),
  );
}

// ---- Bucle principal ----
let ultimo = performance.now();
function frame(ahora: number) {
  const dt = Math.min((ahora - ultimo) / 1000, 1);
  ultimo = ahora;
  if (!pausado) tick(state, dt);
  revisarEventos();
  render(state);
  efectosLocura(state);
  actualizarRec(state);
  musicaNivel(state.nivel);
  actualizarAudio(state.cordura, ahora);
  // Nivel 2: el monstruo ronda; se oye, oscurece los bordes y se come las luces del fondo
  monstruo.actualizar(ahora, state.cordura, !pausado && state.nivel === 2 && tuberias !== null);
  const cercania = monstruo.cercania(ahora);
  monstruoAudio(cercania);
  mostrarMonstruo(monstruo.fase, cercania);
  tuberias?.presencia(cercania);
  if (acuario) {
    acuario.profundidad = state.profundidad;
    if (enfocando) colocarEnfoque(acuario.enfocables());
  }
  if (iluminacion) iluminacion.actualizar(state.cordura);
  else pasillo.actualizar(state.cordura);
  // Sin escena con focos (Nivel 0), los apagones los lleva apagon0
  apagon0.actualizar(ahora, state.cordura, !pausado && !iluminacion && puertaVisible(state));
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

setInterval(() => guardar(state), CONFIG.autosaveMs);
window.addEventListener('beforeunload', () => guardar(state));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) guardar(state);
  pausarAudio(document.hidden);
});

// Partida guardada fuera del Nivel 0: la escena vuelve sin la intro
if (state.nivel >= 1) void entrarEscena(Math.min(3, state.nivel) as NivelConEscena, false);

revisarEventos();
render(state);
