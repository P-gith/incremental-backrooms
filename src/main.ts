import './style.css';
import { actualizarAudio, aplicarAjustes, iniciarAudio, pausarAudio } from './audio';
import { CONFIG } from './config';
import { fmt, fmtTiempo } from './format';
import {
  beberAgua,
  caminar,
  comprarMejora,
  comprarVagabundo,
  comprarZapatos,
  fragmentosPorNoclip,
  hacerNoclip,
  progresoOffline,
  revisarMapa,
  tick,
} from './game';
import { borrar, cargar, cargarAjustes, guardar, guardarAjustes } from './save';
import { MEJORA_IDS } from './state';
import { EVENTOS, TEXTOS_MEJORAS } from './story';
import { agregarNota, animarNoclip, efectosLocura, log, montarUI, preguntar, render } from './ui';

const state = cargar();
montarUI(document.querySelector<HTMLDivElement>('#app')!);

// Notas ya encontradas en partidas anteriores
for (const ev of EVENTOS) {
  if (ev.nota && state.vistos.includes(ev.id)) agregarNota(ev.texto, false);
}

// Progreso offline, contado a la manera de las Backrooms
const off = progresoOffline(state);
if (off.pasos > 0) {
  log(
    `Mientras no estabas (${fmtTiempo(off.segundos)}), algo caminó ${fmt(off.pasos)} pasos. No eran tuyos.`,
    'offline',
  );
}

function revisarEventos(): void {
  if (revisarMapa(state) > 0) log('Añades un trazo al mapa. Te tiembla la mano.', 'nota');
  for (const ev of EVENTOS) {
    if (state.vistos.includes(ev.id) || !ev.cuando(state)) continue;
    state.vistos.push(ev.id);
    if (ev.nota) {
      agregarNota(ev.texto);
      log('Encontraste una nota en el suelo.', 'nota');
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

on('btn-caminar', () => {
  iniciarAudio(); // los navegadores solo dejan sonar audio tras un gesto del jugador
  if (caminar(state) && state.vistos.includes('agua1')) log('Otra botella de agua de almendra.');
});
on('btn-agua', () => {
  if (beberAgua(state)) log('El sabor dulce te calma. El zumbido se aleja un poco.');
});
on('btn-vag', () => {
  comprarVagabundo(state);
});
on('btn-zap', () => {
  comprarZapatos(state);
});
for (const id of MEJORA_IDS) {
  on(`mej-${id}`, () => {
    if (comprarMejora(state, id)) log(`${TEXTOS_MEJORAS[id].nombre}: algo en ti ya no se olvida.`);
  });
}

// ---- No-clip ----
/** Mientras atraviesas la pared el tiempo se detiene */
let pausado = false;
on('btn-noclip', async () => {
  const gana = fragmentosPorNoclip(state);
  if (pausado || gana <= 0) return;
  const ok = await preguntar(
    `Si empujas, la pared cederá. Perderás los pasos, los vagabundos, los zapatos y el agua de esta vuelta. ` +
      `Te llevarás ${gana} Fragmento${gana === 1 ? '' : 's'} de Realidad.`,
    'Atravesar',
    'Todavía no',
  );
  if (!ok || fragmentosPorNoclip(state) <= 0) return;
  pausado = true;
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
// Confirmación en dos toques (confirm() no funciona en todos los navegadores embebidos)
let resetArmado = false;
on('btn-reset', () => {
  const btn = document.getElementById('btn-reset')!;
  if (!resetArmado) {
    resetArmado = true;
    btn.textContent = '¿Seguro? Toca otra vez';
    setTimeout(() => {
      resetArmado = false;
      btn.textContent = 'Borrar partida';
    }, 3000);
    return;
  }
  borrar();
  location.reload();
});

// ---- Sonido ----
const ajustes = cargarAjustes();
const btnSilencio = document.getElementById('btn-silencio')!;
const volumen = document.getElementById('volumen') as HTMLInputElement;
function mostrarAjustes(): void {
  btnSilencio.textContent = ajustes.silencio ? 'Sonido: no' : 'Sonido: sí';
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

// ---- Depuración (solo en npm run dev; no llega al juego publicado) ----
if (import.meta.env.DEV) {
  void import('./debug').then(({ montarDebug }) =>
    montarDebug(state, () => {
      revisarEventos();
      render(state);
    }),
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
  actualizarAudio(state.cordura, ahora);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

setInterval(() => guardar(state), CONFIG.autosaveMs);
window.addEventListener('beforeunload', () => guardar(state));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) guardar(state);
  pausarAudio(document.hidden);
});

revisarEventos();
render(state);
