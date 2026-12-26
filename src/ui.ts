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
  puertaTeReconoce,
  puertaVisible,
  nivelMejora,
  pasosPorClic,
  pasosPorSegundo,
  pasilloOscuroVisible,
  escalerasVisibles,
  multProfundidad,
} from './game';
import type { Enfocable } from './acuario';
import { type Pieza, PIEZAS } from './bucle';
import { IDIOMA, IDIOMAS, L } from './idioma';
import { type GameState, MEJORA_IDS } from './state';
import { SUSURROS, TEXTO_NOCLIP, TEXTOS_ACUARIO, TEXTOS_ESCALERAS, TEXTOS_MEJORAS, TEXTOS_PASILLO_OSCURO, TEXTOS_PUERTA } from './story';

const NOMBRE_NIVEL_0 = L('NIVEL 0 · "EL VESTÍBULO"', 'LEVEL 0 · "THE LOBBY"');

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;

export function montarUI(root: HTMLElement): void {
  root.innerHTML = `
    <div class="escena" id="escena">
      <div class="pasillo" id="pasillo" aria-hidden="true"><canvas id="lienzo-pasillo"></canvas></div>
      <canvas class="foto" aria-hidden="true"></canvas>
      <canvas class="almacen" id="lienzo-almacen" aria-hidden="true"></canvas>
      <canvas class="tuberias" id="lienzo-tuberias" aria-hidden="true"></canvas>
      <canvas class="acuario" id="lienzo-acuario" aria-hidden="true"></canvas>
      <div class="niebla" aria-hidden="true"><i></i><i></i><i></i></div>
    </div>
    <div class="luz"></div>
    <div class="efectos" id="efectos" aria-hidden="true"></div>
    <div class="presencia" aria-hidden="true"></div>

    <main class="hud">
      <div class="hud-sup">
        <div class="hud-esquina">
          <p class="rec"><span class="rec-punto">●</span> REC <span id="rec-tiempo">0:00:00</span></p>
          <p class="nivel" id="nivel-nombre">${NOMBRE_NIVEL_0}</p>
          <p class="fragmentos" id="fragmentos-wrap" hidden>◇ <span id="fragmentos">0</span> <small>${L('Fragmentos', 'Fragments')}</small></p>
          <p class="profundidad" id="profundidad" hidden></p>
        </div>

        <header class="contador">
          <h1 id="pasos">0</h1>
          <p class="sub"><span id="pps">0</span> ${L('pasos/s', 'steps/s')}</p>
          <p class="totales"><span id="totales">0</span> ${L('en esta vuelta', 'this loop')}<span id="historicos-wrap" hidden> · <span id="historicos">0</span> ${L('en total', 'in total')}</span></p>
        </header>

        <div class="hud-esquina der">
          <div class="sonido">
            <button id="btn-silencio" class="link" aria-pressed="false"></button>
            <input id="volumen" type="range" min="0" max="100" step="1" aria-label="${L('Volumen general', 'Master volume')}" />
          </div>
          <div class="idiomas" role="group" aria-label="${L('Idioma', 'Language')}">
            ${IDIOMAS.map(
              (i) =>
                `<button class="link" data-idioma="${i.id}" lang="${i.id}" title="${i.nombre}" aria-pressed="${i.id === IDIOMA}">${i.corto}</button>`,
            ).join('<span aria-hidden="true">·</span>')}
          </div>
          <nav class="menu" aria-label="${L('Secciones', 'Sections')}">
            <button data-panel="progreso" aria-expanded="false">${L('Mapa', 'Map')}</button>
            <button data-panel="registro" aria-expanded="false">${L('Registro', 'Log')}</button>
          </nav>
        </div>
      </div>

      <section class="puerta" id="puerta-wrap" hidden>
        <button id="btn-puerta" aria-describedby="puerta-info">
          <strong>${TEXTOS_PUERTA.nombre}</strong>
        </button>
        <p id="puerta-info"></p>
      </section>

      <section class="puerta oscuro" id="oscuro-wrap" hidden>
        <button id="btn-oscuro" aria-describedby="oscuro-info">
          <strong>${TEXTOS_PASILLO_OSCURO.nombre}</strong>
        </button>
        <p id="oscuro-info">${TEXTOS_PASILLO_OSCURO.info}</p>
      </section>

      <section class="puerta escaleras" id="escaleras-wrap" hidden>
        <button id="btn-escaleras" aria-describedby="escaleras-info">
          <strong>${TEXTOS_ESCALERAS.nombre}</strong>
          <i></i><i></i><i></i><i></i>
        </button>
        <p id="escaleras-info">${TEXTOS_ESCALERAS.info}</p>
      </section>

      <div class="hud-inf">
        <section class="cordura">
          <div class="cordura-label"><span>${L('CORDURA', 'SANITY')}</span><span id="cordura-num">100%</span></div>
          <div class="barra"><div id="cordura-barra"></div></div>
          <p class="drenaje" id="drenaje"></p>
          <button id="btn-agua" class="tarjeta botella">
            <strong>${L('Agua de almendra', 'Almond water')} <em>×<b id="agua">0</b></em></strong>
            <span>${L('Beber', 'Drink')} · +${CONFIG.agua.curacion} ${L('cordura', 'sanity')}</span>
          </button>
        </section>

        <div class="centro-inf">
          <p class="subtitulo" id="subtitulo" aria-live="polite"></p>
          <button id="btn-enfocar" class="enfocar" aria-pressed="false" hidden>${TEXTOS_ACUARIO.boton}</button>
          <button id="btn-caminar" class="principal">${L('Caminar', 'Walk')} <small id="ppc">+1</small></button>
          <p class="pista">${L('o haz clic en el pasillo', 'or click the hallway')}</p>
        </div>

        <section class="acciones tarjetas">
          <button id="btn-vag" class="tarjeta">
            <strong>${L('Vagabundo', 'Wanderer')} <em id="vag-n">0</em></strong>
            <span><b id="vag-costo">0</b> ${L(`pasos · camina ${CONFIG.vagabundo.pps}/s por ti`, `steps · walks ${CONFIG.vagabundo.pps}/s for you`)}</span>
          </button>
          <button id="btn-zap" class="tarjeta">
            <strong>${L('Zapatos gastados', 'Worn-out shoes')} <em id="zap-n">0</em></strong>
            <span><b id="zap-costo">0</b> ${L(`pasos · +${CONFIG.zapatos.bonusPorNivel} paso por clic`, `steps · +${CONFIG.zapatos.bonusPorNivel} step per click`)}</span>
          </button>
          <div class="noclip" id="noclip-wrap" hidden>
            <button id="btn-noclip" class="tarjeta">
              <strong>${L('Atravesar la pared', 'Pass through the wall')}</strong>
              <span id="noclip-info"></span>
            </button>
          </div>
        </section>
      </div>
    </main>

    <aside class="cajon" id="cajon" data-activo="progreso" hidden aria-label="${L('Mapa y registro', 'Map and log')}">
      <div class="cajon-cab">
        <div class="pestanas" role="tablist">
          <button role="tab" data-panel="progreso" aria-selected="true">${L('Mapa', 'Map')}</button>
          <button role="tab" data-panel="registro">${L('Registro', 'Log')}</button>
        </div>
        <button class="cerrar" id="cajon-cerrar" aria-label="${L('Cerrar', 'Close')}">✕</button>
      </div>

      <div class="col" id="col-progreso">
        <p class="vacio" id="progreso-vacio">${L('Todavía no sabes dónde estás.', 'You still don’t know where you are.')}</p>

        <section class="mapa" id="mapa-wrap" hidden>
          <h2>${L('Mapa a medio dibujar', 'Half-drawn map')}</h2>
          <ol id="mapa"></ol>
        </section>

        <section class="tienda" id="tienda-wrap" hidden>
          <h2>${L('Lo que traes del otro lado', 'What you bring from the other side')} <small>· ${L('por nivel', 'per level')}</small></h2>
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

      <div class="col" id="col-registro" hidden>
        <div class="sub-pestanas" role="tablist" aria-label="${L('Registro y notas', 'Log and notes')}">
          <button role="tab" data-lista="log" aria-selected="true">${L('Registro', 'Log')}</button>
          <button role="tab" data-lista="diario" id="tab-diario" hidden>${L('Notas', 'Notes')} <span id="notas-n">0</span></button>
        </div>
        <ul id="log" class="lista"></ul>
        <ul id="diario" class="lista" hidden></ul>
      </div>

      <footer>
        <button id="btn-reset" class="link">${L('Borrar partida', 'Delete save')}</button>
      </footer>
    </aside>

    <div class="enfoque" id="enfoque" hidden>
      ${PIEZAS.map((p) => `<button data-pieza="${p}" aria-label="${TEXTOS_ACUARIO.piezas[p]}" hidden></button>`).join('')}
    </div>

    <div class="vhs" aria-hidden="true"><div class="vhs-ruido"></div><div class="vhs-banda"></div></div>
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

// ---- Escena de fondo del nivel (la dibuja luces.ts) ----

export function lienzoAlmacen(): HTMLCanvasElement {
  return $<HTMLCanvasElement>('#lienzo-almacen');
}

export function lienzoTuberias(): HTMLCanvasElement {
  return $<HTMLCanvasElement>('#lienzo-tuberias');
}

export function lienzoAcuario(): HTMLCanvasElement {
  return $<HTMLCanvasElement>('#lienzo-acuario');
}

export function lienzoPasillo(): HTMLCanvasElement {
  return $<HTMLCanvasElement>('#lienzo-pasillo');
}

export function canvasEscena(): HTMLCanvasElement {
  return $<HTMLCanvasElement>('#escena canvas.foto');
}

/**
 * Muestra la escena de fondo. Con `intro`, primero se ve nítida y sin interfaz
 * durante CONFIG.luces.fondo.introMs, y luego se oscurece y pasa detrás de los números.
 * Se resuelve cuando la escena ya está en el fondo.
 */
export async function mostrarEscena(nombreNivel: string, intro: boolean): Promise<void> {
  const F = CONFIG.luces.fondo;
  const body = document.body;
  body.style.setProperty('--escena-brillo', String(F.brillo));
  body.style.setProperty('--escena-blur', `${F.desenfoquePx}px`);
  body.style.setProperty('--escena-transicion', `${F.transicionMs}ms`);
  $('#nivel-nombre').textContent = nombreNivel;
  body.classList.add('con-escena');
  if (!intro) return;
  body.classList.add('intro');
  await esperar(F.introMs);
  body.classList.remove('intro');
  await esperar(F.transicionMs);
}

/** Vuelve al pasillo de CSS (Nivel 0) */
export function ocultarEscena(): void {
  document.body.classList.remove('con-escena', 'intro');
  $('#nivel-nombre').textContent = NOMBRE_NIVEL_0;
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

/**
 * La pantalla se deforma, se va a negro, y `alCruzar` se ejecuta con la pantalla tapada.
 * `lineas`: lo que se lee a oscuras. `antesDeVolver`: se espera antes de quitar el velo
 * (p. ej. montar la escena del nuevo nivel para que no se vea el anterior).
 */
export async function animarNoclip(
  alCruzar: () => void,
  lineas: readonly string[] = TEXTO_NOCLIP,
  antesDeVolver?: () => Promise<unknown>,
): Promise<void> {
  const rapido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const velo = $('#velo');
  const texto = $('#velo-texto');
  document.body.classList.add('atravesando');
  await esperar(rapido ? 100 : 1200);
  velo.classList.add('ver');
  await esperar(rapido ? 200 : 800);
  document.body.classList.remove('atravesando');
  alCruzar();
  for (const linea of lineas) {
    texto.textContent = linea;
    texto.classList.remove('ver');
    void texto.offsetWidth;
    texto.classList.add('ver');
    await esperar(rapido ? 900 : 1600);
  }
  texto.textContent = '';
  if (antesDeVolver) await antesDeVolver();
  velo.classList.remove('ver');
}

/** Mapa y registro van en un cajón que se abre desde el HUD; dentro, registro y notas */
function montarPestanas(): void {
  for (const b of document.querySelectorAll<HTMLButtonElement>('.menu button, .cajon .pestanas button')) {
    b.addEventListener('click', () => {
      const cajon = $('#cajon');
      const mismo = !cajon.hidden && cajon.dataset.activo === b.dataset.panel;
      // Desde el HUD, pulsar otra vez la misma sección cierra el cajón
      abrirCajon(mismo && b.closest('.menu') ? null : b.dataset.panel!);
    });
  }
  $('#cajon-cerrar').addEventListener('click', () => abrirCajon(null));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('#cajon').hidden && $('#dialogo').hidden) abrirCajon(null);
  });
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

/** `panel` = 'progreso' | 'registro'; null cierra */
export function abrirCajon(panel: string | null): void {
  const cajon = $('#cajon');
  cajon.hidden = panel === null;
  if (panel) cajon.dataset.activo = panel;
  for (const id of ['progreso', 'registro']) $('#col-' + id).hidden = id !== panel;
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-panel]')) {
    const activo = b.dataset.panel === panel;
    b.setAttribute(b.closest('.menu') ? 'aria-expanded' : 'aria-selected', String(activo));
    if (activo) b.classList.remove('nuevo');
  }
}

/** Marca la sección con un punto si lo nuevo ocurre donde no estás mirando */
function avisarPestana(panel: string): void {
  const cajon = $('#cajon');
  if (cajon.hidden || cajon.dataset.activo !== panel) $(`.menu [data-panel="${panel}"]`).classList.add('nuevo');
}

let subtituloHasta = 0;
/** La última línea del registro se lee abajo, como un subtítulo, y se desvanece */
function subtitular(texto: string, clase: string): void {
  const el = $('#subtitulo');
  el.textContent = texto;
  el.className = 'subtitulo ver ' + clase;
  const hasta = (subtituloHasta = performance.now() + 6000);
  setTimeout(() => {
    if (subtituloHasta === hasta) el.classList.remove('ver');
  }, 6000);
}

export function log(texto: string, clase = ''): void {
  avisarPestana('registro');
  subtitular(texto, clase);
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
  $('#drenaje').textContent = `−${drenajeCordura(s).toFixed(2)} ${L('cordura/s', 'sanity/s')}`;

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
    $('#noclip-info').textContent = L(
      `Pierdes todo lo de esta vuelta · ganas ${gana} ◇ (el siguiente a ${fmt(siguiente)} pasos)`,
      `You lose everything from this loop · you gain ${gana} ◇ (next one at ${fmt(siguiente)} steps)`,
    );
  } else {
    $('#noclip-info').textContent = L(
      `La pared aún es sólida · ${fmt(s.pasosTotales)} / ${fmt(CONFIG.noclip.pasosMin)} pasos`,
      `The wall is still solid · ${fmt(s.pasosTotales)} / ${fmt(CONFIG.noclip.pasosMin)} steps`,
    );
  }
  renderPuerta(s);
  $('#oscuro-wrap').hidden = !pasilloOscuroVisible(s);
  $('#escaleras-wrap').hidden = !escalerasVisibles(s);
  $('#btn-enfocar').hidden = s.nivel !== 3;
  $('#profundidad').hidden = s.nivel !== 3;
  $('#profundidad').textContent = `▼ ${TEXTOS_ACUARIO.profundidad} ${s.profundidad} · ${L('pasos', 'steps')} ×${multProfundidad(s).toFixed(1)}`;
  renderMapa(s);
  desvanecer(s);
  $('#tienda-wrap').hidden = s.fragmentosTotales === 0;
  for (const id of MEJORA_IDS) {
    const max = mejoraAlMax(s, id);
    const costo = costoMejora(s, id);
    $(`#mej-${id}-n`).textContent = `${nivelMejora(s, id)}/${CONFIG.mejoras[id].max}`;
    $(`#mej-${id}-costo`).textContent = max ? L('máx.', 'max') : `${fmt(costo)} ◇`;
    $<HTMLButtonElement>(`#mej-${id}`).disabled = max || s.fragmentos < costo;
  }

  // Efectos de cordura baja: 0 = normal, 1 = máximo
  const locura = Math.max(0, (CONFIG.cordura.umbralGlitch - c) / CONFIG.cordura.umbralGlitch);
  document.body.style.setProperty('--locura', locura.toFixed(3));
  document.body.classList.toggle('glitch', locura > 0);
  document.body.classList.toggle('panico', c <= CONFIG.cordura.umbralPanico);
}

// ---- Nivel 2: monstruo y controles que se desvanecen ----

/** Elementos de CONFIG.desvanecer, buscados una vez */
let desvanecibles: { els: HTMLElement[]; desde: number; hasta: number }[] | null = null;

/**
 * En el Nivel 2, con poca cordura los controles se desvanecen (`--ver` de 1 a 0) pero siguen ahí:
 * se pueden pulsar a ciegas. Fuera del Nivel 2 todo se ve normal.
 */
function desvanecer(s: GameState): void {
  const activo = s.nivel === 2;
  document.body.classList.toggle('desvanece', activo);
  desvanecibles ??= CONFIG.desvanecer.map((d) => ({
    els: [...document.querySelectorAll<HTMLElement>(d.sel)],
    desde: d.desde,
    hasta: d.hasta,
  }));
  for (const d of desvanecibles) {
    const v = activo ? Math.min(1, Math.max(0, (s.cordura - d.hasta) / (d.desde - d.hasta))) : 1;
    for (const el of d.els) {
      el.dataset.ver = '';
      el.style.setProperty('--ver', v.toFixed(3));
    }
  }
}

/** Fase del monstruo en la interfaz: clase en el body y `--monstruo` (0–1) para oscurecer los bordes */
export function mostrarMonstruo(fase: string, cercania: number): void {
  const b = document.body;
  b.style.setProperty('--monstruo', cercania.toFixed(3));
  for (const f of ['lejos', 'cerca', 'encima']) b.classList.toggle('monstruo-' + f, f === fase);
}

// ---- Nivel 3: enfocar lo que ha cambiado ----

/** Levanta o baja la cámara: con ella levantada solo se puede tocar una pieza o cancelar */
export function modoEnfoque(activo: boolean): void {
  document.body.classList.toggle('enfocando', activo);
  $('#enfoque').hidden = !activo;
  const btn = $('#btn-enfocar');
  btn.textContent = activo ? TEXTOS_ACUARIO.bajarCamara : TEXTOS_ACUARIO.boton;
  btn.setAttribute('aria-pressed', String(activo));
}

/** Coloca un recuadro sobre cada pieza a la vista */
export function colocarEnfoque(piezas: readonly Enfocable[]): void {
  /** Tamaño mínimo cómodo para el dedo (px) */
  const MIN = 48;
  for (const b of document.querySelectorAll<HTMLButtonElement>('#enfoque button')) {
    const e = piezas.find((p) => p.pieza === (b.dataset.pieza as Pieza));
    b.hidden = !e;
    if (!e) continue;
    const w = Math.max(MIN, e.w * innerWidth + 14);
    const h = Math.max(MIN, e.h * innerHeight + 14);
    b.style.width = w + 'px';
    b.style.height = h + 'px';
    b.style.left = Math.min(innerWidth - w, Math.max(0, (e.x + e.w / 2) * innerWidth - w / 2)) + 'px';
    b.style.top = (e.y + e.h / 2) * innerHeight - h / 2 + 'px';
  }
}

// ---- Puerta al Nivel 1 y apagones del Nivel 0 ----

let aOscuras = false;

/** Pinta el apagón del Nivel 0: 'aviso' parpadea, 'oscuro' deja solo la puerta a la vista */
export function mostrarApagon(fase: 'luz' | 'aviso' | 'oscuro'): void {
  aOscuras = fase === 'oscuro';
  document.body.classList.toggle('apagon-aviso', fase === 'aviso');
  document.body.classList.toggle('apagon', aOscuras);
}

/** Lo que dice la puerta ahora mismo */
export function textoPuerta(s: GameState): string {
  const T = TEXTOS_PUERTA;
  if (!puertaTeReconoce(s)) {
    return aOscuras ? T.oscuraSinReconocer : T.cerrada[Math.min(s.noclips, T.cerrada.length - 1)];
  }
  return aOscuras ? T.abierta : T.conLuz;
}

function renderPuerta(s: GameState): void {
  const visible = puertaVisible(s);
  $('#puerta-wrap').hidden = !visible;
  if (!visible) return;
  const info = $('#puerta-info');
  const texto = textoPuerta(s);
  if (info.textContent !== texto) info.textContent = texto;
  $('#btn-puerta').classList.toggle('lista', aOscuras && puertaTeReconoce(s));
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
        li.innerHTML = '<span class="borron">▒▒▒▒▒▒▒▒▒▒</span><small>' + L('sin dibujar', 'not drawn yet') + '</small>';
      } else {
        const faltan = fmt(h.pasos! - s.pasosTotales);
        const dist =
          h.estado === 'alcanzado'
            ? L('aquí ya estuviste', 'you have been here')
            : L(`faltan ${faltan} pasos`, `${faltan} steps to go`);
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

// ---- Sensación de juego: pasos, cámara y cinta VHS ----

let pie = 0;
/**
 * Un paso dado: huella y "+N" donde se hizo clic (x, y en px; sin coordenadas, en el centro),
 * balanceo de cámara y el pasillo avanza un poco.
 */
export function efectoPaso(texto: string, x?: number, y?: number): void {
  const capa = $('#efectos');
  x ??= innerWidth / 2 + (Math.random() - 0.5) * 60;
  y ??= innerHeight * 0.55;
  pie = 1 - pie;
  const conEscena = document.body.classList.contains('con-escena');
  if (capa.childElementCount < 40) {
    // En el Nivel 0 se marca la huella en la moqueta; en un nivel con escena, el pie cae en un charco
    const huella = document.createElement('i');
    huella.className = conEscena ? 'onda' : 'huella' + (pie ? ' der' : '');
    huella.style.left = x + (pie ? 10 : -10) + 'px';
    huella.style.top = y + 'px';
    const num = document.createElement('b');
    num.className = 'flota';
    num.textContent = texto;
    num.style.left = x + 'px';
    num.style.top = y + 'px';
    capa.append(huella, num);
    for (const el of [huella, num]) el.addEventListener('animationend', () => el.remove(), { once: true });
  }
  const { classList } = document.body;
  if (conEscena && !classList.contains('escena-almacen') && !classList.contains('escena-acuario')) avanzarEscena();
  const escena = $('#escena');
  escena.classList.remove('paso', 'paso-b');
  void escena.offsetWidth;
  escena.classList.add(pie ? 'paso' : 'paso-b');
}

let dolly = 1;
/**
 * En un nivel con imagen, cada paso acerca la cámara un poco hacia el fondo. Al llegar al límite,
 * la cinta "salta" y la cámara vuelve atrás: como si alguien hubiera cortado la grabación.
 */
function avanzarEscena(): void {
  const E = CONFIG.escenaPasos;
  dolly += E.acercamiento;
  if (dolly > E.maximo) {
    dolly = 1;
    golpeVHS(250);
  }
  $('#escena').style.setProperty('--dolly', dolly.toFixed(4));
}

/** Gotera suelta en un charco del suelo (solo en niveles con escena) */
function gotear(): void {
  const C = CONFIG.escenaPasos.goteo;
  setTimeout(gotear, C.intervaloMs[0] + Math.random() * (C.intervaloMs[1] - C.intervaloMs[0]));
  if (document.hidden || !document.body.classList.contains('con-escena')) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const capa = $('#efectos');
  const onda = document.createElement('i');
  onda.className = 'onda gota';
  onda.style.left = 8 + Math.random() * 84 + '%';
  onda.style.top = 62 + Math.random() * 30 + '%';
  capa.append(onda);
  onda.addEventListener('animationend', () => onda.remove(), { once: true });
}
setTimeout(gotear, 3000);

/** Golpe de cinta: la imagen se descuadra y se tuerce un instante (sustos, apagones, cruces) */
export function golpeVHS(ms = 450): void {
  const body = document.body;
  body.classList.remove('golpe');
  void body.offsetWidth;
  body.classList.add('golpe');
  setTimeout(() => body.classList.remove('golpe'), ms);
}

const inicioCinta = performance.now();
let segPrevio = -1;
/** Contador de la cinta (tiempo de esta sesión). Con poca cordura, a veces salta */
export function actualizarRec(s: GameState): void {
  let seg = Math.floor((performance.now() - inicioCinta) / 1000);
  if (seg === segPrevio) return;
  segPrevio = seg;
  if (s.cordura < CONFIG.cordura.umbralGlitch && Math.random() < 0.15) seg = Math.floor(Math.random() * 99999);
  const dos = (n: number) => String(n).padStart(2, '0');
  $('#rec-tiempo').textContent = `${Math.floor(seg / 3600)}:${dos(Math.floor(seg / 60) % 60)}:${dos(seg % 60)}`;
}
