import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  const disableHmr = process.env.DISABLE_HMR === 'true';

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'disable-hmr-client-ws',
        apply: 'serve' as const,
        enforce: 'post' as const,
        transform(code: string, id: string) {
          if (!disableHmr) return null;
          if (!id.endsWith('/vite/dist/client/client.mjs') && !id.includes('@vite/client')) {
            return null;
          }
          const startMarker = 'const transport = normalizeModuleRunnerTransport((() => {';
          const endMarker = 'let willUnload = false;';
          const startIdx = code.indexOf(startMarker);
          const endIdx = code.indexOf(endMarker);
          if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
            const noopTransport = [
              'const transport = normalizeModuleRunnerTransport({',
              '  async connect() {},',
              '  async disconnect() {},',
              '  send() {},',
              '});',
              '',
            ].join('\n');
            return {
              code: code.slice(0, startIdx) + noopTransport + code.slice(endIdx),
              map: null,
            };
          }
          return null;
        },
      },
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: null,
        filename: 'sw.js',
        manifest: false,
        includeAssets: [
          'manifest.json',
          'icon.svg',
          'favicon.ico',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-192x192.png',
          'pwa-maskable-512x512.png',
          'push-sw.js',
        ],
        workbox: {
          importScripts: ['/push-sw.js'],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//],
          maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2,json}'],
          globIgnores: ['**/assets/aistudio/**'],
          runtimeCaching: [
            {
              urlPattern: ({ url }) => url.pathname.startsWith('/assets/aistudio/'),
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'school-media-assets',
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            // Do NOT intercept /api/* (including SSE /api/sync/stream), Firebase
            // (firestore/identitytoolkit/securetoken.googleapis.com), or Supabase
            // inside the Service Worker; even NetworkOnly SW interception can stall
            // Firestore WebChannel/Fetch streams and trigger 10-second timeouts.
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
          type: 'classic',
        },
      }),
    ],
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'lucide-react',
        'firebase/app',
        'firebase/auth',
        'firebase/firestore',
        'qrcode',
      ],
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    build: {
      chunkSizeWarningLimit: 1000,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/scheduler/')) {
              return 'vendor-react';
            }
            if (id.includes('/lucide-react/')) {
              return 'vendor-icons';
            }
            if (id.includes('/firebase/') || id.includes('/@firebase/')) {
              return 'vendor-firebase';
            }
            if (id.includes('/recharts/') || id.includes('/d3-') || id.includes('/victory-vendor/')) {
              return 'vendor-charts';
            }
            if (id.includes('/jspdf/') || id.includes('/html2canvas/') || id.includes('/canvg/')) {
              return 'vendor-pdf';
            }
            if (id.includes('/xlsx/')) {
              return 'vendor-xlsx';
            }
            if (id.includes('/html5-qrcode/') || id.includes('/qrcode/')) {
              return 'vendor-qr';
            }
            return undefined;
          },
        },
      },
    },
    server: {
      allowedHosts: true as const,
      hmr: !disableHmr,
      ws: disableHmr ? (false as const) : undefined,
      watch: disableHmr ? null : {},
    },
  };
});
