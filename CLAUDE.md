# Backrooms Idle: contexto del proyecto

Juego incremental (idle/clicker) web ambientado en las Backrooms. El dueño del proyecto habla español: responde en español y escribe los textos del juego en español, siempre con su traducción al inglés (`L(es, en)`, ver `idioma.ts`).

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
| `src/ui.ts` | HTML, `render()`, `log()` (también lo muestra como subtítulo abajo), efectos de cordura baja (`efectosLocura`), cajón de Mapa/Registro (`abrirCajon`), sensación de juego: `efectoPaso` (huella, "+N", balanceo de cámara, el pasillo avanza), `golpeVHS` (sacudida de cinta en sustos, apagones y cruces) y `actualizarRec` (contador de la cinta) |
| `src/idioma.ts` | Idioma (español/inglés): `IDIOMA` se decide al arrancar (`?lang=` en la URL, lo guardado en los ajustes o el idioma del navegador) y `L('texto', 'text')` devuelve el del idioma actual. `cambiarIdioma` guarda y recarga la página. Selector ES · EN arriba a la derecha. **Todo texto nuevo del juego va con `L(es, en)`.** |
| `src/save.ts` | `guardar` / `cargar` / `borrar`, y ajustes de sonido aparte (`backrooms-idle-ajustes`, sobreviven a "Borrar partida") |
| `src/audio.ts` | Audio ambiental con Web Audio API: música en bucle que se degrada con la cordura (lowpass, cortes) y estática en ráfagas sueltas bajo el umbral, nunca en bucle. Cada nivel tiene su pista (`musicaPorNivel`, fundido al cambiar) y el Nivel 1 un susto único cuando la cordura cae bajo `susto.umbral` (se rearma al recuperarla). Se inicia en el primer clic de Caminar. Valores en `CONFIG.audio`. |
| `src/luces.ts` | Escena de fondo de un nivel: clase `Iluminacion` (canvas + imagen normal + capa oscura + focos) con `apagar(i)`, `encender(i)`, `parpadear(i, ms)`, `apagon()` y `actualizar(cordura)`, que hace de director (los focos fallan más cuanto menos cordura). Avisa de los apagones totales con `alCambiarApagon`, que `main.ts` conecta a `apagonAudio`. Imágenes y focos de cada nivel en `CONFIG.niveles`; tiempos en `CONFIG.luces`. Referencia original: `docs/demo-luces.html`. |
| `src/almacen.ts` | Nivel 1: almacén infinito dibujado en canvas que avanza con cada paso, igual que el pasillo del Nivel 0 (filas de columnas y tubos que se reciclan). Cada tubo se apaga del todo (tubo gris, sin charco de luz, columnas a oscuras). Misma interfaz y mismo director que `Iluminacion` (cordura, apagones, `alCambiarApagon`). Medidas en `CONFIG.almacen`; con `activo: false` el Nivel 1 vuelve a la foto con focos. |
| `src/tuberias.ts` | Nivel 2 · "Sala de calderas": pasillo estrecho de hormigón con tuberías dibujado en canvas (pilastras a la izquierda, tubos oxidados a la derecha, fluorescentes en el techo). Misma interfaz y director de luces que `Almacen`; además `presencia(0–1)` apaga las luces del fondo y hace temblar la imagen cuando el monstruo se acerca. Medidas en `CONFIG.tuberias`. |
| `src/monstruo.ts` | Monstruo del Nivel 2 (sin DOM): fases `ausente → lejos → cerca → encima → se-va`. Solo ronda con la cordura bajo `CONFIG.monstruo.umbralCordura`. `moverse()` con él encima = castigo; si aguantas quieto, premio. `cercania()` (0–1) alimenta el audio (`monstruoAudio`), la escena y la capa `.presencia`. Solo cuentan los clics de caminar, no los vagabundos. |
| `src/acuario.ts` | Nivel 3 · "Acuario sin peces": pasillo en bucle dibujado en canvas (formas simples y colores planos, ventanales a la izquierda con el agua en franjas). Misma interfaz que `Almacen`; además `enfocables()` dice dónde está cada pieza en pantalla, `enfocar(k, pieza)` resuelve y `profundidad` oscurece e inunda. Medidas en `CONFIG.acuario`. |
| `src/bucle.ts` | Qué cambia en cada vuelta del Nivel 3 (sin DOM): cambios de verdad y falsos (con poca cordura; se delatan parpadeando). Para añadir una pieza: `PIEZAS`, su caja en `CAJAS` y su dibujo normal/cambiado en `acuario.ts`, y su nombre en `TEXTOS_ACUARIO.piezas`. |
| `src/pasillo.ts` | Nivel 0: pasillo amarillo dibujado en canvas (paredes con rayas, moqueta, placas y fluorescentes con zumbido); `darPaso()` avanza. Medidas en `CONFIG.pasillo`. |
| `src/lienzo.ts` | Base de las escenas en canvas: tamaño del canvas (resolución limitada en `CONFIG.rendimiento`), proyección en perspectiva y polígonos. **Las escenas van en canvas, no en planos 3D de CSS**: los planos 3D gastaban cientos de MB de memoria gráfica y el iPhone cerraba la pestaña. |
| `src/apagon.ts` | Apagones del Nivel 0 (que no tiene escena con focos): clase `ApagonNivel0` con fases `luz → aviso → oscuro`. Solo ocurren con la puerta a la vista y la cordura bajo `CONFIG.puerta.apagon.umbralCordura`. `ui.mostrarApagon` los pinta (todo negro salvo la puerta) y `main.ts` los conecta a `apagonAudio`. |
| `src/debug.ts` | Panel de depuración (cordura, pasos, fragmentos, valores del audio, probar la escena del Nivel 1 y sus luces). Solo con `npm run dev`; no entra en el build. |
| `src/main.ts` | Arranque, controles, bucle con `requestAnimationFrame`, autosave |
| `src/style.css` | Interfaz de videocámara encontrada. **La escena ocupa toda la pantalla y es el botón de caminar** (clic en cualquier sitio que no sea un control). Nivel 0: canvas de `pasillo.ts` dentro de `.pasillo` (el apagón es una capa negra encima); niveles con imagen: el canvas de `luces.ts`. Encima, HUD en las esquinas (REC y nivel · contador · sonido y menú arriba; cordura como batería · Caminar y subtítulo · tarjetas de compra abajo), la puerta dibujada al fondo del pasillo, un cajón lateral con mapa, mejoras, registro y notas, y la capa `.vhs` (líneas, grano, banda de tracking). La variable `--locura` (0–1) controla los efectos. Fuente del HUD: VT323 (`public/fonts`). **Sin scroll de página**; por debajo de 900 px el HUD se reordena (contador arriba, controles abajo). Si añades contenido, compruébalo a 960×600 (tamaño típico de itch.io) y a 375×667. |

Convenciones: lógica separada de la UI, contenido narrativo en `story.ts`, números en `config.ts`. Nombres en español.

## Estado

**Fase 1 (Nivel 0) — hecha**: caminar, cordura, agua de almendra, vagabundos, zapatos (mejora de clic), registro, notas, glitches, autosave y progreso offline.

**Fase 2 (No-clip) — hecha**: botón "Atravesar la pared" desde 20.000 pasos en la vuelta; da `floor(sqrt(pasosTotales / 2000))` Fragmentos de Realidad; reinicia pasos, vagabundos, zapatos, agua y cordura, y conserva fragmentos, mejoras, notas y `vistos`. Tienda con 5 mejoras permanentes (Memoria muscular, Piel de moqueta, Olfato de almendra, Mapa a medio dibujar, Ecos), con números en `CONFIG.mejoras` y textos en `TEXTOS_MEJORAS`. Animación de cruce con velo negro (`animarNoclip`) y diálogo propio (`preguntar`). El guardado pasó a la versión 2: `pasosTotales` es "de esta vuelta" y `pasosHistoricos` el total de siempre.

**Iluminación del Nivel 1 — preparada**: `luces.ts` dibuja la escena (es la vista principal, casi sin oscurecer; al entrar se ve 2,5 s sin HUD; `body.con-escena` cambia el pasillo de CSS por el canvas). En apagón total la música se corta y sube la estática. Se entra al Nivel 1 por la puerta (ver abajo); también se puede previsualizar con "Probar escena Nivel 1" en el panel de depuración. Para añadir otro nivel, basta una entrada en `CONFIG.niveles` y llamar a `entrarEscena(id)` en `main.ts`. Créditos de imágenes en `CREDITS.md`.

**Puerta al Nivel 1 — hecha**: a 15.000 pasos de cada vuelta aparece "Una puerta sin pomo" (también en el mapa). Con menos de 3 No-clips dice que "aún eres demasiado real" (el texto cambia con cada No-clip, `TEXTOS_PUERTA.cerrada`). Cada No-clip suelta una nota-pista (`pista1`–`pista3`); juntas explican la condición: con 3 No-clips, la puerta solo se abre **durante un apagón**, y en el Nivel 0 los apagones solo llegan con la cordura bajo 20 (hay que dejar el agua). Al cruzar: velo con `TEXTOS_PUERTA.cruce` y `entrarEscena(1)`. `GameState.nivel` (0/1) es permanente y sobrevive al No-clip; al cruzar no se reinicia nada. Números en `CONFIG.puerta`, textos en `story.ts`. Panel de depuración: "Puerta: aparecer", "No-clips +1", "Puerta: lista para abrir", "Puerta: apagón ya", "Volver al Nivel 0".

**Interfaz de juego — hecha**: escena a pantalla completa (clic = caminar), HUD de videocámara en las esquinas y filtro VHS con golpes de cinta en sustos, apagones y cruces. En el Nivel 1 (y en cualquier nivel con imagen) cada paso acerca la cámara hacia el punto de fuga y, al llegar al límite, la cinta salta y vuelve atrás (`CONFIG.escenaPasos`); hay niebla que deriva a ras de suelo, ondas en los charcos al pisar, goteras sueltas y tarjetas grises. Siguientes ideas acordadas: pantalla de título ("Pulsa para despertar") y más feedback.

**Nivel 2 · "Sala de calderas" — hecho**: inspirado en la idea de un nivel de tuberías, con nombre propio (no usar "Pipe Dreams", que es el nombre de la wiki). Se llega por "Un pasillo sin luz", que aparece en el Nivel 1 tras `CONFIG.pasilloOscuro.pasosNivel1` (30.000) pasos dados en ese nivel (`GameState.pasosNivel`, se reinicia al cambiar de nivel y sobrevive al No-clip). Mecánica: el monstruo (ver `monstruo.ts`) se oye acercarse por las tuberías con la cordura baja; con él encima hay que dejar de caminar o pierdes `CONFIG.monstruo.castigo` de cordura. Además, con poca cordura los controles se desvanecen (`CONFIG.desvanecer`, variable CSS `--ver`) pero siguen pulsables a ciegas; el agua es lo último en irse. Audio: `audio/nivel2 ambiente.mp3` y `audio/nivel 2 - mounstro.mp3`. Depuración: "Pasillo oscuro: aparecer", "Probar escena Nivel 2", "Monstruo: venir ya".

**Nivel 3 · "Acuario sin peces" — primera versión jugable**: idea propuesta por MFalls_Official en itch.io (acreditado en `CREDITS.md`); nombre propio provisional. Se llega por "Unas escaleras inundadas", que aparecen en el Nivel 2 tras `CONFIG.escaleras.pasosNivel2` pasos. El pasillo se repite cada 18 m y a veces una pieza cambia (flecha de salida, grieta, banco, cartel). El botón "Enfocar" levanta la cámara y pone recuadros: acertar sube la **Profundidad** (`GameState.profundidad`, +20 % de pasos por nivel mientras estás allí; se reinicia con el No-clip) y fallar quita cordura y devuelve al principio del bucle. Se señala con un modo aparte, no tocando la escena, porque tocar la escena es caminar. Audio: `audio/nivel3 ambiente.mp3`, que no está cortado en bucle y se cose al cargarlo (`cruceS` en `musicaPorNivel`); en los apagones se calla del todo, sin estática. Depuración: "Escaleras: aparecer", "Probar escena Nivel 3", "Acuario: cambiar algo", "Profundidad +1". Números de balance sin probar por el dueño todavía.

**Estilo visual**: low poly. Formas simples, colores planos y sombras en bloques, con el filtro VHS encima. Nada de texturas realistas, curvas suaves ni reflejos fotográficos.

Después:
- Fase 3: mecánica propia del Nivel 1.
- Fase 4: entidades como eventos activos.

Antes de cambiar el balance, preguntar al dueño cómo se siente el ritmo.
