/**
 * Idioma del juego (español / inglés).
 *
 * Se decide una vez al arrancar: lo guardado en los ajustes o, la primera vez, el idioma del navegador
 * (español si empieza por "es"; si no, inglés). Cambiar de idioma guarda y recarga la página, así todos
 * los textos (que se leen al cargar los módulos) salen ya en el idioma nuevo.
 *
 * Sin dependencias: config.ts y story.ts lo importan al cargarse.
 */

export type Idioma = 'es' | 'en';

export const IDIOMAS: { id: Idioma; corto: string; nombre: string }[] = [
  { id: 'es', corto: 'ES', nombre: 'Español' },
  { id: 'en', corto: 'EN', nombre: 'English' },
];

/** Misma clave que los ajustes de sonido (save.ts): sobreviven a "Borrar partida" */
export const KEY_AJUSTES = 'backrooms-idle-ajustes';

function leerAjustes(): Record<string, unknown> {
  try {
    const raw = localStorage.getItem(KEY_AJUSTES);
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

const esIdioma = (x: unknown): x is Idioma => x === 'es' || x === 'en';

/** `?lang=en` en la URL manda (sirve si el navegador no deja guardar, p. ej. en algunos iframes) */
function idiomaDeUrl(): Idioma | null {
  try {
    const p = new URLSearchParams(location.search).get('lang');
    return esIdioma(p) ? p : null;
  } catch {
    return null;
  }
}

function idiomaInicial(): Idioma {
  const url = idiomaDeUrl();
  if (url) return url;
  const guardado = leerAjustes().idioma;
  if (esIdioma(guardado)) return guardado;
  const nav = typeof navigator !== 'undefined' ? navigator.languages?.[0] ?? navigator.language ?? '' : '';
  return nav.toLowerCase().startsWith('es') ? 'es' : 'en';
}

export const IDIOMA: Idioma = idiomaInicial();

/** Devuelve el texto en el idioma actual: `L('Caminar', 'Walk')` */
export function L<T>(es: T, en: T): T {
  return IDIOMA === 'en' ? en : es;
}

/** Guarda el idioma elegido sin tocar el resto de ajustes. Devuelve false si no se pudo guardar. */
function guardarIdioma(id: Idioma): boolean {
  try {
    localStorage.setItem(KEY_AJUSTES, JSON.stringify({ ...leerAjustes(), idioma: id }));
    return leerAjustes().idioma === id;
  } catch {
    return false;
  }
}

/**
 * Cambia de idioma: lo guarda y recarga la página (guarda la partida antes de llamar a esto).
 * Si no se puede guardar, o la URL ya trae `?lang=`, se recarga con `?lang=` en la URL.
 */
export function cambiarIdioma(id: Idioma): void {
  const guardado = guardarIdioma(id);
  if (guardado && !idiomaDeUrl()) {
    location.reload();
    return;
  }
  const url = new URL(location.href);
  url.searchParams.set('lang', id);
  location.replace(url.toString());
}

if (typeof document !== 'undefined') document.documentElement.lang = IDIOMA;
