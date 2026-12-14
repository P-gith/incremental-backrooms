import './style.css';
import { CONFIG } from './config';
import { fmt, fmtTiempo } from './format';
import {
  beberAgua,
  caminar,
  comprarVagabundo,
  comprarZapatos,
  progresoOffline,
  tick,
} from './game';
import { borrar, cargar, guardar } from './save';
import { EVENTOS } from './story';
import { agregarNota, efectosLocura, log, montarUI, render } from './ui';

const state = cargar();
montarUI(document.querySelector<HTMLDivElement>('#app')!);

// Notas ya encontradas en partidas anteriores
for (const ev of EVENTOS) {
  if (ev.nota && state.vistos.includes(ev.id)) agregarNota(ev.texto);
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

// ---- Bucle principal ----
let ultimo = performance.now();
function frame(ahora: number) {
  const dt = Math.min((ahora - ultimo) / 1000, 1);
  ultimo = ahora;
  tick(state, dt);
  revisarEventos();
  render(state);
  efectosLocura(state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

setInterval(() => guardar(state), CONFIG.autosaveMs);
window.addEventListener('beforeunload', () => guardar(state));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) guardar(state);
});

revisarEventos();
render(state);
