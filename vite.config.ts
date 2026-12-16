import { defineConfig } from 'vite';

// Rutas relativas: el mismo build sirve en Vercel (raíz del dominio)
// y en itch.io (dentro de una subcarpeta de su CDN).
export default defineConfig({
  base: './',
});
