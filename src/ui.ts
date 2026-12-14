import { CONFIG } from './config';
import { fmt } from './format';
import {
  costoMejora,
  costoVagabundo,
  costoZapatos,
  drenajeCordura,
  estadoMapa,
  fragmentosPorNoclip,
  mejoraAlMax,
  nivelMejora,
  pasosPorClic,
  pasosPorSegundo,
} from './game';
import { type GameState, MEJORA_IDS } from './state';
import { SUSURROS, TEXTO_NOCLIP, TEXTOS_MEJORAS } from './story';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;

export function montarUI(root: HTMLElement): void {
  root.innerHTML = `
    <div class="luz"></div>
    <main class="juego">
      <div class="barra-sup">
        <p class="nivel">NIVEL 0 · "EL VESTÍBULO"</p>
        <div class="sonido">
          <button id="btn-silencio" class="link" aria-pressed="false">Sonido: sí</button>
          <input id="volumen" type="range" min="0" max="100" step="1" aria-label="Volumen general" />
        </div>
      </div>

      <nav class="pestanas" role="tablist" aria-label="Secciones">
        <button role="tab" data-panel="progreso">Mapa</button>
        <button role="tab" data-panel="centro" aria-selected="true">Caminar</button>
        <button role="tab" data-panel="registro">Registro</button>
      </nav>

      <div class="columnas" data-activo="centro">
        <div class="col" id="col-progreso">
          <p class="vacio" id="progreso-vacio">Todavía no sabes dónde estás.</p>

          <section class="mapa" id="mapa-wrap" hidden>
            <h2>Mapa a medio dibujar</h2>
            <ol id="mapa"></ol>
          </section>

          <section class="tienda" id="tienda-wrap" hidden>
            <h2>Lo que traes del otro lado <small>· por nivel</small></h2>
            <div class="acciones">
              ${MEJORA_IDS.map(
                (id) => `
              <button id="mej-${id}">
                <strong>${TEXTOS_MEJORAS[id].nombre} <em id="mej-${id}-n"></em><b class="precio" id="mej-${id}-costo"></b></strong>
                <span>${TEXTOS_MEJORAS[id].efecto(CONFIG.mejoras[id].valor)}</span>
              </button>`,
              ).join('')}
            </div>
          </section>
        </div>

        <div class="col" id="col-centro">
          <header>
            <h1 id="pasos">0</h1>
            <p class="sub"><span id="pps">0</span> pasos/s</p>
            <p class="totales"><span id="totales">0</span> pasos en esta vuelta<span id="historicos-wrap" hidden> · <span id="historicos">0</span> en total</span></p>
            <p class="fragmentos" id="fragmentos-wrap" hidden>◇ <span id="fragmentos">0</span> Fragmentos de Realidad</p>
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

          <section class="noclip" id="noclip-wrap" hidden>
            <button id="btn-noclip">
              <strong>Atravesar la pared</strong>
              <span id="noclip-info"></span>
            </button>
          </section>
        </div>

        <div class="col" id="col-registro">
          <div class="sub-pestanas" role="tablist" aria-label="Registro y notas">
            <button role="tab" data-lista="log" aria-selected="true">Registro</button>
            <button role="tab" data-lista="diario" id="tab-diario" hidden>Notas <span id="notas-n">0</span></button>
          </div>
          <ul id="log" class="lista"></ul>
          <ul id="diario" class="lista" hidden></ul>
        </div>
      </div>

      <footer>
        <span id="drenaje"></span>
        <button id="btn-reset" class="link">Borrar partida</button>
      </footer>
    </main>
    <div id="susurro" class="susurro"></div>
    <div id="dialogo" class="dialogo" hidden>
      <div class="caja" role="dialog" aria-modal="true" aria-labelledby="dialogo-texto">
        <p id="dialogo-texto"></p>
        <div class="botones">
          <button id="dialogo-no"></button>
          <button id="dialogo-si"></button>
        </div>
      </div>
    </div>
    <div id="velo" class="velo"><p id="velo-texto"></p></div>
  `;
  montarPestanas();
}

/** Diálogo dentro de la página (confirm() no funciona embebido en itch.io) */
export function preguntar(texto: string, si: string, no: string): Promise<boolean> {
  const dlg = $('#dialogo');
  const btnSi = $<HTMLButtonElement>('#dialogo-si');
  const btnNo = $<HTMLButtonElement>('#dialogo-no');
  $('#dialogo-texto').textContent = texto;
  btnSi.textContent = si;
  btnNo.textContent = no;
  dlg.hidden = false;
  btnNo.focus();
  return new Promise((resolve) => {
    const cerrar = (r: boolean) => {
      dlg.hidden = true;
      btnSi.onclick = btnNo.onclick = null;
      dlg.onkeydown = null;
      resolve(r);
    };
    btnSi.onclick = () => cerrar(true);
    btnNo.onclick = () => cerrar(false);
    dlg.onkeydown = (e) => {
      if (e.key === 'Escape') cerrar(false);
    };
  });
}

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** La pantalla se deforma, se va a negro, y `alCruzar` se ejecuta con la pantalla tapada */
export async function animarNoclip(alCruzar: () => void): Promise<void> {
  const rapido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const velo = $('#velo');
  const texto = $('#velo-texto');
  document.body.classList.add('atravesando');
  await esperar(rapido ? 100 : 1200);
  velo.classList.add('ver');
  await esperar(rapido ? 200 : 800);
  document.body.classList.remove('atravesando');
  alCruzar();
  for (const linea of TEXTO_NOCLIP) {
    texto.textContent = linea;
    texto.classList.remove('ver');
    void texto.offsetWidth;
    texto.classList.add('ver');
    await esperar(rapido ? 900 : 1600);
  }
  texto.textContent = '';
  velo.classList.remove('ver');
}

/** Pestañas: en móvil eligen la columna visible; en el registro, entre registro y notas */
function montarPestanas(): void {
  const columnas = $('.columnas');
  for (const b of document.querySelectorAll<HTMLButtonElement>('.pestanas button')) {
    b.addEventListener('click', () => {
      columnas.dataset.activo = b.dataset.panel;
      for (const o of document.querySelectorAll('.pestanas button')) o.setAttribute('aria-selected', String(o === b));
      b.classList.remove('nuevo');
    });
  }
  for (const b of document.querySelectorAll<HTMLButtonElement>('.sub-pestanas button')) {
    b.addEventListener('click', () => {
      for (const o of document.querySelectorAll<HTMLButtonElement>('.sub-pestanas button')) {
        o.setAttribute('aria-selected', String(o === b));
        $('#' + o.dataset.lista).hidden = o !== b;
      }
      b.classList.remove('nuevo');
    });
  }
}

/** Marca una pestaña con un punto si lo nuevo ocurre donde no estás mirando */
function avisarPestana(panel: string): void {
  if ($('.columnas').dataset.activo !== panel) $(`.pestanas [data-panel="${panel}"]`).classList.add('nuevo');
}

export function log(texto: string, clase = ''): void {
  avisarPestana('registro');
  const ul = $('#log');
  const li = document.createElement('li');
  li.textContent = texto;
  if (clase) li.className = clase;
  ul.prepend(li);
  while (ul.children.length > 20) ul.lastElementChild?.remove();
}

/** `nueva` = recién encontrada (marca la pestaña); false al cargar las de partidas anteriores */
export function agregarNota(texto: string, nueva = true): void {
  const tab = $('#tab-diario');
  tab.hidden = false;
  if (nueva && tab.getAttribute('aria-selected') !== 'true') tab.classList.add('nuevo');
  $('#notas-n').textContent = String($('#diario').children.length + 1);
  const li = document.createElement('li');
  li.textContent = texto;
  $('#diario').prepend(li);
}

export function render(s: GameState): void {
  $('#pasos').textContent = fmt(s.pasos);
  $('#pps').textContent = fmt(pasosPorSegundo(s), 1);
  $('#totales').textContent = fmt(s.pasosTotales);
  $('#historicos-wrap').hidden = s.noclips === 0;
  $('#historicos').textContent = fmt(s.pasosHistoricos);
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

  // No-clip y tienda
  $('#fragmentos-wrap').hidden = s.fragmentosTotales === 0;
  $('#fragmentos').textContent = fmt(s.fragmentos);
  $('#noclip-wrap').hidden = s.pasosTotales < CONFIG.noclip.pasosMin && s.noclips === 0;
  const gana = fragmentosPorNoclip(s);
  $<HTMLButtonElement>('#btn-noclip').disabled = gana <= 0;
  if (gana > 0) {
    const siguiente = (gana + 1) ** 2 * CONFIG.noclip.divisor;
    $('#noclip-info').textContent =
      `Pierdes todo lo de esta vuelta · ganas ${gana} ◇ (el siguiente a ${fmt(siguiente)} pasos)`;
  } else {
    $('#noclip-info').textContent =
      `La pared aún es sólida · ${fmt(s.pasosTotales)} / ${fmt(CONFIG.noclip.pasosMin)} pasos`;
  }
  renderMapa(s);
  $('#tienda-wrap').hidden = s.fragmentosTotales === 0;
  for (const id of MEJORA_IDS) {
    const max = mejoraAlMax(s, id);
    const costo = costoMejora(s, id);
    $(`#mej-${id}-n`).textContent = `${nivelMejora(s, id)}/${CONFIG.mejoras[id].max}`;
    $(`#mej-${id}-costo`).textContent = max ? 'máx.' : `${fmt(costo)} ◇`;
    $<HTMLButtonElement>(`#mej-${id}`).disabled = max || s.fragmentos < costo;
  }

  // Efectos de cordura baja: 0 = normal, 1 = máximo
  const locura = Math.max(0, (CONFIG.cordura.umbralGlitch - c) / CONFIG.cordura.umbralGlitch);
  document.body.style.setProperty('--locura', locura.toFixed(3));
  document.body.classList.toggle('glitch', locura > 0);
  document.body.classList.toggle('panico', c <= CONFIG.cordura.umbralPanico);
}

let mapaPrevio = '';
function renderMapa(s: GameState): void {
  const hitos = estadoMapa(s);
  $('#mapa-wrap').hidden = hitos.every((h) => h.estado === 'oculto');
  $('#progreso-vacio').hidden = !$('#mapa-wrap').hidden || s.fragmentosTotales > 0;
  // Solo se redibuja si cambia algo (render() corre cada frame)
  const clave = hitos.map((h) => h.estado + (h.estado === 'dibujado' ? fmt(h.pasos! - s.pasosTotales) : '')).join('|');
  if (clave === mapaPrevio) return;
  mapaPrevio = clave;
  const ol = $('#mapa');
  ol.replaceChildren(
    ...hitos.map((h) => {
      const li = document.createElement('li');
      li.className = h.estado;
      if (h.estado === 'oculto') {
        li.innerHTML = '<span class="borron">▒▒▒▒▒▒▒▒▒▒</span><small>sin dibujar</small>';
      } else {
        const dist = h.estado === 'alcanzado' ? 'aquí ya estuviste' : `faltan ${fmt(h.pasos! - s.pasosTotales)} pasos`;
        li.innerHTML = `<span>${fmt(h.pasos!)} · ${h.texto}</span><small>${dist}</small>`;
      }
      return li;
    }),
  );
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
