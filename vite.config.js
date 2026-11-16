import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  base: '/Portfolio/',  // Cambia 'Portfolio' por el nombre exacto de tu repositorio
  build: {
    // Dos páginas: el portafolio y la 404 que GitHub Pages sirve en rutas inexistentes.
    rollupOptions: {
      input: { main: 'index.html', 404: '404.html' },
    },
  },
})
