# Backrooms Idle: contexto del proyecto

Juego incremental (idle/clicker) web ambientado en las Backrooms. El dueño del proyecto habla español: responde en español y escribe los textos del juego en español.

## Stack y despliegue

- Vite + TypeScript, sin frameworks (vanilla). Sin backend.
- Guardado en `localStorage` (clave `backrooms-idle-save`). Si cambia la forma del estado, mantén compatibles las partidas viejas (`save.ts` ya mezcla con `nuevoEstado()`).
- Despliegue previsto: **Vercel** (detecta Vite solo: `npm run build` → `dist/`). También se publicará en **itch.io**, donde hay comunidad de incrementales.
- Se descartó Amplify Gen 2 por ser demasiado para un juego estático. Si más adelante hacen falta guardado en la nube o rankings, usar Supabase o Firebase.
- No usar `alert`/`confirm`/`prompt`: el juego debe funcionar embebido (iframe de itch.io). Usar diálogos dentro de la página.

## Visión de diseño (acordada)

Idea central: **el número que sube es lo perdido que estás**, no el dinero. El tono es inquietante, no cómico.

- **Recurso base**: pasos (clic para caminar).
- **Cordura**: baja con el tiempo y con cada vagabundo. El agua de almendra la recupera. Con la cordura baja **la interfaz se rompe**: tiembla, los números mienten, aparecen susurros. Es la seña de identidad del juego, así que hay que llevarla más lejos (botones que cambian de sitio, falsos "guardado corrupto", texto que no escribiste).
- **Automatización**: vagabundos que caminan por ti. Más adelante, ecos o copias de ti mismo.
- **Cada nivel desbloquea una mecánica nueva**, no solo multiplicadores más grandes.
- **Prestigio 1, "No-clip"**: reinicias atravesando la realidad y ganas Fragmentos de Realidad para mejoras permanentes.
- **Prestigio 2, "Despertar"**: falso escape. La pantalla muestra un escritorio normal unos segundos y vuelves al Nivel 0. Es un momento pensado para que la gente lo grabe y lo comparta.
- **Entidades como eventos activos**: por ejemplo, aparece un Smiler y tienes ~5 s para apagar la luz. Rompen la pasividad del género.
- **Lore**: notas de vagabundos anteriores. Al final el jugador descubre que algunas las escribió él en otra partida (conectado al prestigio).
- **Progreso offline** contado con un giro: "Mientras no estabas, algo caminó por ti. N pasos. No eran tuyos."
- Los primeros 10 minutos deben ser rápidos, con una mecánica nueva cada 2–3 minutos.
- **Propiedad intelectual**: las Backrooms son un creepypasta colectivo, pero algunas obras derivadas tienen dueño (por ejemplo, la serie de Kane Parsons). Usar la estética general e inventar niveles y entidades propios. No copiar niveles, entidades ni nombres de obras concretas.

## Estructura del código

| Archivo | Qué hace |
|---|---|
| `src/config.ts` | Todos los números de balance. Ajustar ritmo aquí, no en la lógica. |
| `src/state.ts` | Forma del estado (`GameState`) y `nuevoEstado()` |
| `src/game.ts` | Lógica pura: fórmulas, acciones, `tick(dt)`, progreso offline. Sin DOM. |
| `src/story.ts` | Eventos narrativos (`EVENTOS`), notas (`nota: true`) y `SUSURROS` |
| `src/ui.ts` | HTML, `render()`, `log()`, efectos de cordura baja (`efectosLocura`) |
| `src/save.ts` | `guardar` / `cargar` / `borrar` |
| `src/main.ts` | Arranque, controles, bucle con `requestAnimationFrame`, autosave |
| `src/style.css` | Estética Nivel 0 (amarillo, fluorescente que parpadea). La variable `--locura` (0–1) controla los efectos. |

Convenciones: lógica separada de la UI, contenido narrativo en `story.ts`, números en `config.ts`. Nombres en español.

## Estado

**Fase 1 (Nivel 0) — hecha**: caminar, cordura, agua de almendra, vagabundos, zapatos (mejora de clic), registro, notas, glitches, autosave y progreso offline.

**Siguiente — Fase 2: No-clip (primer prestigio)**
- Se desbloquea hacia los ~20.000 pasos totales (ya hay un evento que lo anuncia).
- Da Fragmentos de Realidad según los pasos totales (fórmula con raíz o logaritmo).
- Tienda de mejoras permanentes.
- Animación o efecto de atravesar la pared.

Después:
- Fase 3: Nivel 1 con una mecánica nueva.
- Fase 4: entidades como eventos activos.

Antes de cambiar el balance, preguntar al dueño cómo se siente el ritmo.
