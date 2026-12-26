import { CONFIG } from './config';
import { type GameState, type MejoraId, nuevoEstado } from './state';
import { HITOS } from './story';

// ---- Mejoras permanentes ----

export function nivelMejora(s: GameState, id: MejoraId): number {
  return s.mejoras[id] ?? 0;
}

/** Efecto acumulado de una mejora: valor × nivel */
function efecto(s: GameState, id: MejoraId): number {
  return CONFIG.mejoras[id].valor * nivelMejora(s, id);
}

export function costoMejora(s: GameState, id: MejoraId): number {
  const m = CONFIG.mejoras[id];
  return Math.floor(m.costoBase * m.crecimiento ** nivelMejora(s, id));
}

export function mejoraAlMax(s: GameState, id: MejoraId): boolean {
  return nivelMejora(s, id) >= CONFIG.mejoras[id].max;
}

export function comprarMejora(s: GameState, id: MejoraId): boolean {
  if (mejoraAlMax(s, id)) return false;
  const c = costoMejora(s, id);
  if (s.fragmentos < c) return false;
  s.fragmentos -= c;
  s.mejoras[id] = nivelMejora(s, id) + 1;
  return true;
}

// ---- Fórmulas ----

export function costoVagabundo(s: GameState): number {
  const descuento = 1 - efecto(s, 'mapa');
  return Math.floor(CONFIG.vagabundo.costoBase * CONFIG.vagabundo.crecimiento ** s.vagabundos * descuento);
}

export function costoZapatos(s: GameState): number {
  return Math.floor(CONFIG.zapatos.costoBase * CONFIG.zapatos.crecimiento ** s.zapatos);
}

/** Multiplicador permanente de pasos (Memoria muscular) */
export function multMemoria(s: GameState): number {
  return 1 + efecto(s, 'memoria');
}

/** Nivel 3: cuanto más hondo, más valen los pasos (solo mientras estás allí) */
export function multProfundidad(s: GameState): number {
  return s.nivel === 3 ? 1 + s.profundidad * CONFIG.acuario.profundidad.bonusPorNivel : 1;
}

function multAgua(s: GameState): number {
  return 1 + efecto(s, 'olfato');
}

export function pasosPorClic(s: GameState): number {
  return (1 + s.zapatos * CONFIG.zapatos.bonusPorNivel) * multMemoria(s) * multProfundidad(s);
}

/** Multiplicador por cordura: en pánico todo rinde la mitad */
export function multCordura(s: GameState): number {
  return s.cordura <= CONFIG.cordura.umbralPanico ? 0.5 : 1;
}

export function pasosPorSegundo(s: GameState): number {
  return s.vagabundos * CONFIG.vagabundo.pps * multMemoria(s) * multCordura(s) * multProfundidad(s);
}

export function drenajeCordura(s: GameState): number {
  const base = CONFIG.cordura.drenajeBase + s.vagabundos * CONFIG.cordura.drenajePorVagabundo;
  return base * (1 - efecto(s, 'piel')) * (s.nivel === 3 ? CONFIG.acuario.factorDrenaje : 1);
}

// ---- No-clip ----

/** Fragmentos que darías si atravesaras ahora (0 si aún no puedes) */
export function fragmentosPorNoclip(s: GameState): number {
  if (s.pasosTotales < CONFIG.noclip.pasosMin) return 0;
  return Math.floor(Math.sqrt(s.pasosTotales / CONFIG.noclip.divisor));
}

/** Atraviesa la pared: reinicia la vuelta y devuelve los fragmentos ganados */
export function hacerNoclip(s: GameState): number {
  const ganados = fragmentosPorNoclip(s);
  if (ganados <= 0) return 0;
  const permanentes = {
    pasosHistoricos: s.pasosHistoricos,
    clics: s.clics,
    fragmentos: s.fragmentos + ganados,
    fragmentosTotales: s.fragmentosTotales + ganados,
    noclips: s.noclips + 1,
    nivel: s.nivel,
    pasosNivel: s.pasosNivel,
    mejoras: s.mejoras,
    vistos: s.vistos,
  };
  Object.assign(s, nuevoEstado(), permanentes);
  s.vagabundos = efecto(s, 'ecos');
  return ganados;
}

// ---- Puerta al Nivel 1 ----

/** La puerta está a la vista en esta vuelta (solo en el Nivel 0) */
export function puertaVisible(s: GameState): boolean {
  return s.nivel === 0 && s.pasosTotales >= CONFIG.puerta.pasosAparece;
}

/** Has atravesado la pared las veces suficientes: ya no eres "demasiado real" */
export function puertaTeReconoce(s: GameState): boolean {
  return s.noclips >= CONFIG.puerta.noclipsNecesarios;
}

/** Solo se abre si te reconoce y además está todo a oscuras */
export function puedeAbrirPuerta(s: GameState, aOscuras: boolean): boolean {
  return puertaVisible(s) && puertaTeReconoce(s) && aOscuras;
}

/** Cruzas al Nivel 1. Lo de esta vuelta viene contigo. */
export function cruzarPuerta(s: GameState): void {
  s.nivel = 1;
  s.pasosNivel = 0;
}

// ---- Pasillo oscuro al Nivel 2 ----

/** En el Nivel 1, tras CONFIG.pasilloOscuro.pasosNivel1 pasos, aparece un pasillo sin luz */
export function pasilloOscuroVisible(s: GameState): boolean {
  return s.nivel === 1 && s.pasosNivel >= CONFIG.pasilloOscuro.pasosNivel1;
}

export function cruzarPasilloOscuro(s: GameState): void {
  s.nivel = 2;
  s.pasosNivel = 0;
}

// ---- Monstruo del Nivel 2 ----

/** Te movió con el monstruo encima: pierdes mucha cordura */
export function castigoMonstruo(s: GameState): void {
  s.cordura = Math.max(0, s.cordura - CONFIG.monstruo.castigo);
}

/** Aguantaste quieto: el alivio te devuelve algo */
export function premioMonstruo(s: GameState): void {
  s.cordura = Math.min(CONFIG.cordura.max, s.cordura + CONFIG.monstruo.premio);
}

// ---- Escaleras inundadas al Nivel 3 ----

/** En el Nivel 2, tras CONFIG.escaleras.pasosNivel2 pasos, aparecen unas escaleras inundadas */
export function escalerasVisibles(s: GameState): boolean {
  return s.nivel === 2 && s.pasosNivel >= CONFIG.escaleras.pasosNivel2;
}

export function bajarEscaleras(s: GameState): void {
  s.nivel = 3;
  s.pasosNivel = 0;
}

// ---- Bucle del Nivel 3 ----

/** Encontraste el cambio: bajas un nivel de Profundidad y recuperas algo de cordura */
export function descender(s: GameState): void {
  s.profundidad = Math.min(CONFIG.acuario.profundidad.max, s.profundidad + 1);
  s.cordura = Math.min(CONFIG.cordura.max, s.cordura + CONFIG.acuario.premio);
}

/** Señalaste algo que no había cambiado */
export function falloEnfoque(s: GameState): void {
  s.cordura = Math.max(0, s.cordura - CONFIG.acuario.castigo);
}

// ---- Mapa ----

export type EstadoHito = 'oculto' | 'dibujado' | 'alcanzado';

const idMapa = (id: string) => 'mapa:' + id;

/** Dibuja en el mapa los hitos a los que te estás acercando. Devuelve cuántos son nuevos. */
export function revisarMapa(s: GameState): number {
  let nuevos = 0;
  for (const h of HITOS) {
    if (h.pasos === null || s.vistos.includes(idMapa(h.id))) continue;
    if (s.pasosTotales >= h.pasos * CONFIG.mapa.revelarAl) {
      s.vistos.push(idMapa(h.id));
      nuevos++;
    }
  }
  return nuevos;
}

export function estadoMapa(s: GameState): { texto: string; pasos: number | null; estado: EstadoHito }[] {
  return HITOS.map((h) => ({
    texto: h.texto,
    pasos: h.pasos,
    estado:
      h.pasos === null || !s.vistos.includes(idMapa(h.id))
        ? 'oculto'
        : s.pasosTotales >= h.pasos
          ? 'alcanzado'
          : 'dibujado',
  }));
}

// ---- Acciones ----

function ganarPasos(s: GameState, n: number): void {
  s.pasos += n;
  s.pasosTotales += n;
  s.pasosHistoricos += n;
  s.pasosNivel += n;
}

/** Devuelve true si encontró agua en este clic */
export function caminar(s: GameState): boolean {
  s.clics++;
  ganarPasos(s, pasosPorClic(s) * multCordura(s));
  if (Math.random() < CONFIG.agua.probPorClic * multAgua(s)) {
    s.agua++;
    return true;
  }
  return false;
}

export function beberAgua(s: GameState): boolean {
  if (s.agua < 1 || s.cordura >= CONFIG.cordura.max) return false;
  s.agua--;
  s.cordura = Math.min(CONFIG.cordura.max, s.cordura + CONFIG.agua.curacion);
  return true;
}

export function comprarVagabundo(s: GameState): boolean {
  const c = costoVagabundo(s);
  if (s.pasos < c) return false;
  s.pasos -= c;
  s.vagabundos++;
  return true;
}

export function comprarZapatos(s: GameState): boolean {
  const c = costoZapatos(s);
  if (s.pasos < c) return false;
  s.pasos -= c;
  s.zapatos++;
  return true;
}

// ---- Tiempo ----

/** Avanza la simulación dt segundos */
export function tick(s: GameState, dt: number): void {
  ganarPasos(s, pasosPorSegundo(s) * dt);
  s.cordura = Math.max(0, s.cordura - drenajeCordura(s) * dt);

  // Los vagabundos encuentran agua de forma acumulativa (fracciones)
  s.agua += s.vagabundos * CONFIG.agua.porVagabundoPorSeg * multAgua(s) * dt;
}

/** Simula el tiempo fuera y devuelve los pasos ganados */
export function progresoOffline(s: GameState): { segundos: number; pasos: number } {
  const ahora = Date.now();
  const segundos = Math.min(
    (ahora - s.ultimoGuardado) / 1000,
    CONFIG.maxOfflineHours * 3600,
  );
  if (segundos < 30) return { segundos: 0, pasos: 0 };
  const antes = s.pasosTotales;
  // En trozos para que la cordura afecte a la producción correctamente
  let restante = segundos;
  while (restante > 0) {
    const paso = Math.min(10, restante);
    tick(s, paso);
    restante -= paso;
  }
  return { segundos, pasos: s.pasosTotales - antes };
}
