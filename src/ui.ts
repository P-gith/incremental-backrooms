import { CONFIG } from './config';
import { fmt } from './format';
import {
  costoVagabundo,
  costoZapatos,
  drenajeCordura,
  pasosPorClic,
  pasosPorSegundo,
} from './game';
import type { GameState } from './state';
import { SUSURROS } from './story';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;

export function montarUI(root: HTMLElement): void {
  root.innerHTML = `
    <div class="luz"></div>
    <main class="juego">
      <header>
        <p class="nivel">NIVEL 0 · "EL VESTÍBULO"</p>
        <h1 id="pasos">0</h1>
        <p class="sub"><span id="pps">0</span> pasos/s</p>
      </header>

      <section class="cordura">
        <div class="cordura-label"><span>Cordura</span><span id="cordura-num">100%</span></div>
        <div class="barra"><div id="cordura-barra"></div></div>
      </section>

      <button id="btn-caminar" class="principal">Caminar <small id="ppc">+1</small></button>

      <section class="acciones">
        <button id="btn-agua">
          <strong>Beber agua de almendra</strong>
          <span>Tienes <b id="agua">0</b> · +${CONFIG.agua.curacion} cordura</span>
        </button>
        <button id="btn-vag">
          <strong>Reclutar vagabundo <em id="vag-n">0</em></strong>
          <span>Cuesta <b id="vag-costo">0</b> · camina ${CONFIG.vagabundo.pps}/s por ti</span>
        </button>
        <button id="btn-zap">
          <strong>Zapatos gastados <em id="zap-n">0</em></strong>
          <span>Cuesta <b id="zap-costo">0</b> · +${CONFIG.zapatos.bonusPorNivel} paso por clic</span>
        </button>
      </section>

      <section class="registro">
        <h2>Registro</h2>
        <ul id="log"></ul>
      </section>

      <section class="diario" id="diario-wrap" hidden>
        <h2>Notas encontradas</h2>
        <ul id="diario"></ul>
      </section>

      <footer>
        <span id="drenaje"></span>
        <button id="btn-reset" class="link">Borrar partida</button>
      </footer>
    </main>
    <div id="susurro" class="susurro"></div>
  `;
}

export function log(texto: string, clase = ''): void {
  const ul = $('#log');
  const li = document.createElement('li');
  li.textContent = texto;
  if (clase) li.className = clase;
  ul.prepend(li);
  while (ul.children.length > 8) ul.lastElementChild?.remove();
}

export function agregarNota(texto: string): void {
  $('#diario-wrap').hidden = false;
  const li = document.createElement('li');
  li.textContent = texto;
  $('#diario').prepend(li);
}

export function render(s: GameState): void {
  $('#pasos').textContent = fmt(s.pasos);
  $('#pps').textContent = fmt(pasosPorSegundo(s), 1);
  $('#ppc').textContent = '+' + fmt(pasosPorClic(s));

  const c = s.cordura;
  $('#cordura-num').textContent = Math.ceil(c) + '%';
  $('#cordura-barra').style.width = c + '%';

  $('#agua').textContent = fmt(Math.floor(s.agua));
  $('#vag-n').textContent = String(s.vagabundos);
  $('#vag-costo').textContent = fmt(costoVagabundo(s));
  $('#zap-n').textContent = String(s.zapatos);
  $('#zap-costo').textContent = fmt(costoZapatos(s));
  $('#drenaje').textContent = `−${drenajeCordura(s).toFixed(2)} cordura/s`;

  ($('#btn-agua') as HTMLButtonElement).disabled = s.agua < 1 || c >= CONFIG.cordura.max;
  ($('#btn-vag') as HTMLButtonElement).disabled = s.pasos < costoVagabundo(s);
  ($('#btn-zap') as HTMLButtonElement).disabled = s.pasos < costoZapatos(s);

  // Efectos de cordura baja: 0 = normal, 1 = máximo
  const locura = Math.max(0, (CONFIG.cordura.umbralGlitch - c) / CONFIG.cordura.umbralGlitch);
  document.body.style.setProperty('--locura', locura.toFixed(3));
  document.body.classList.toggle('glitch', locura > 0);
  document.body.classList.toggle('panico', c <= CONFIG.cordura.umbralPanico);
}

/** Con cordura baja, de vez en cuando aparece un susurro o los números mienten un instante */
export function efectosLocura(s: GameState): void {
  if (s.cordura > CONFIG.cordura.umbralGlitch) return;
  const intensidad = 1 - s.cordura / CONFIG.cordura.umbralGlitch;

  if (Math.random() < 0.02 * intensidad) {
    const el = $('#susurro');
    el.textContent = SUSURROS[Math.floor(Math.random() * SUSURROS.length)];
    el.style.left = 10 + Math.random() * 60 + '%';
    el.style.top = 15 + Math.random() * 70 + '%';
    el.classList.remove('ver');
    void el.offsetWidth;
    el.classList.add('ver');
  }
  if (Math.random() < 0.03 * intensidad) {
    // El contador muestra un número falso durante un frame
    $('#pasos').textContent = fmt(s.pasos * (0.5 + Math.random() * 3));
  }
}
