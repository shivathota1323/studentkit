import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'node:path';

const basePath = process.env.VITE_BASE_PATH || '/';

export default defineConfig({
  base: basePath,
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'studentkit-base-html',
      transformIndexHtml(html) {
        return html
          .replace('href="./favicon.svg"', `href="${basePath}favicon.svg"`)
          .replace('href="./icons/apple-touch-icon.png"', `href="${basePath}icons/apple-touch-icon.png"`)
          .replace('content="./og-image.svg"', `content="${basePath}og-image.svg"`);
      },
    },
    VitePWA({
      // Auto-update: the new service worker takes over immediately and the
      // page reloads, so users can never get stuck on a stale cached shell
      // (the old 'prompt' mode showed an update banner only in the dashboard
      // shell, leaving the Explore page stuck on old cached files forever).
      registerType: 'autoUpdate',
      includeAssets: [
        'favicon.svg',
        'og-image.svg',
        'robots.txt',
        'sitemap.xml',
        'icons/icon-192.png',
        'icons/icon-512.png',
        'icons/icon-maskable-512.png',
        'icons/apple-touch-icon.png',
      ],
      manifest: {
        id: basePath,
        name: 'StudentKit — All-in-One Student Productivity App',
        short_name: 'StudentKit',
        description:
          'Study smarter. Achieve more. 10 integrated student tools in one private, offline-first PWA.',
        theme_color: '#4F46E5',
        background_color: '#080B14',
        display: 'standalone',
        orientation: 'any',
        scope: basePath,
        start_url: basePath,
        categories: ['education', 'productivity', 'utilities'],
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2,mjs}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        navigateFallback: `${basePath}index.html`,
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.destination === 'font',
            handler: 'CacheFirst',
            options: {
              cacheName: 'studentkit-fonts',
              expiration: {
                maxEntries: 30,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
            },
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  server: {
    allowedHosts: true,
  },
  preview: {
    allowedHosts: true,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-three': ['three'],
          'vendor-pdf': ['pdf-lib'],
          'vendor-math': ['mathjs'],
          'vendor-db': ['dexie', 'date-fns'],
        },
      },
    },
  },
});
