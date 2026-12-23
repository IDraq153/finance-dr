import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { viteSingleFile } from 'vite-plugin-singlefile'

// `--mode demo` genera un solo archivo HTML para ver la app sin publicarla.
// El modo normal genera la PWA para GitHub Pages (rutas relativas).
export default defineConfig(({ mode }) => ({
  base: './',
  build: mode === 'demo' ? { outDir: 'dist-demo', assetsInlineLimit: 100_000_000 } : {},
  plugins: [
    react(),
    mode === 'demo'
      ? viteSingleFile()
      : VitePWA({
          registerType: 'autoUpdate',
          includeAssets: ['apple-touch-icon.png'],
          manifest: {
            name: 'Mis gastos',
            short_name: 'Gastos',
            description: 'Registro rápido de gastos en soles',
            lang: 'es-PE',
            display: 'standalone',
            orientation: 'portrait',
            background_color: '#1b1224',
            theme_color: '#1b1224',
            start_url: './',
            scope: './',
            icons: [
              { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
              { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
              { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
            ],
          },
          workbox: { globPatterns: ['**/*.{js,css,html,png,woff2}'] },
        }),
  ],
}))
