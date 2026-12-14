# Backrooms Idle

Incremental ambientado en las Backrooms. Vite + TypeScript, sin frameworks.

## Ejecutar

```bash
npm install
npm run dev      # desarrollo en http://localhost:5173
npm run build    # genera dist/
```

## Desplegar en Vercel

Sube el repo a GitHub e impórtalo en Vercel. Detecta Vite solo
(build: `npm run build`, salida: `dist`). No hace falta configurar nada más.

## Estructura

| Archivo | Qué hace |
|---|---|
| `src/config.ts` | Todos los números de balance (costes, tasas, umbrales) |
| `src/state.ts` | Forma del estado de la partida |
| `src/game.ts` | Lógica pura: fórmulas, acciones, tick, progreso offline |
| `src/story.ts` | Mensajes, notas y susurros (contenido narrativo) |
| `src/ui.ts` | HTML, render y efectos de cordura baja |
| `src/save.ts` | Guardado en localStorage |
| `src/main.ts` | Arranque, controles y bucle principal |

## Fase actual: 1 — Nivel 0

- [x] Caminar (clic) → pasos
- [x] Cordura que baja con el tiempo; agua de almendra la recupera
- [x] Vagabundos (automatización) y zapatos (mejora de clic)
- [x] Interfaz que se rompe con cordura baja
- [x] Notas de lore y registro de eventos
- [x] Guardado automático + progreso offline

## Próximas fases

2. No-clip (primer prestigio) y Fragmentos de Realidad
3. Nivel 1 con mecánica nueva
4. Entidades como eventos activos (Smiler)
