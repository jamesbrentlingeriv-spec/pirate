import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/*.png'],
      manifest: {
        name: "A Blackened Flag — Open-World Pirate Action",
        short_name: 'A Blackened Flag',
        description:
          '3D open-world pirate sailing, broadside naval combat, ship boarding, and port upgrading PWA.',
        start_url: '/',
        display: 'fullscreen',
        orientation: 'landscape',
        background_color: '#f3ead4',
        theme_color: '#8c7458',
        categories: ['games', 'entertainment'],
        icons: [
          {
            src: '/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: '/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: '/favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,wasm}'],
        maximumFileSizeToCacheInBytes: 35 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /\/models\/.*\.glb$/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'pirate-glb-models-v2',
              expiration: {
                maxEntries: 30,
                maxAgeSeconds: 60 * 60 * 24 * 60,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /\/sounds\/.*\.(mp3|ogg|wav|webm)$/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'pirate-sound-assets-v1',
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 60 * 24 * 60,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
    }),
  ],
  optimizeDeps: {
    exclude: ['@react-three/rapier'],
  },
});
