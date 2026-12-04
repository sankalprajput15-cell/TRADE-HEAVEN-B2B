import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';

/**
 * Automatically injects exact hashed responsive Hero LCP WebP <link rel="preload">
 * and populates the static above-the-fold Hero LCP shell inside dist/index.html
 * so BOTH static nginx hosting (www.tradeheaven.net) and Node/Express achieve instant LCP.
 */
function heroLcpPreloadPlugin(): Plugin {
  return {
    name: 'tradeheaven-hero-lcp-preload',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const bundle = ctx.bundle;
        if (!bundle) return html;
        let mobileHeroUrl = '';
        let desktopHeroUrl = '';
        for (const fileName of Object.keys(bundle)) {
          if (fileName.includes('b2b_global_logistics_hero_640w') && fileName.endsWith('.webp')) {
            mobileHeroUrl = '/' + fileName.replace(/^\/+/, '');
          } else if (fileName.includes('b2b_global_logistics_hero_960w') && fileName.endsWith('.webp')) {
            desktopHeroUrl = '/' + fileName.replace(/^\/+/, '');
          }
        }
        if (!mobileHeroUrl && !desktopHeroUrl) return html;
        const primaryHref = desktopHeroUrl || mobileHeroUrl;
        const srcSetAttr =
          mobileHeroUrl && desktopHeroUrl
            ? `${mobileHeroUrl} 640w, ${desktopHeroUrl} 960w`
            : primaryHref;
        const preloadTag = `<link rel="preload" as="image" type="image/webp" href="${primaryHref}" imagesrcset="${srcSetAttr}" imagesizes="(max-width: 1024px) 100vw, 50vw" fetchpriority="high" />`;
        let out = html.replace('</head>', `    ${preloadTag}\n  </head>`);
        out = out
          .replace(/__TH_HERO_MOBILE_WEBP__/g, mobileHeroUrl || primaryHref)
          .replace(/__TH_HERO_DESKTOP_WEBP__/g, primaryHref)
          .replace(/__TH_HERO_SRCSET__/g, srcSetAttr);
        // Convert the main entry stylesheet to non-render-blocking async preload
        // (index.html already inlines critical above-the-fold CSS for #th-ssr-shell,
        // and src/main.tsx ensures #th-main-css is active before React replaces the shell -> 0ms render-blocking, 0 FOUC)
        out = out.replace(
          /<link\s+rel="stylesheet"\s+crossorigin\s+href="(\/assets\/index-[^"]+\.css)">/i,
          '<link id="th-main-css" rel="preload" as="style" crossorigin href="$1" onload="this.onload=null;this.rel=\'stylesheet\'" />\n    <noscript><link rel="stylesheet" crossorigin href="$1" /></noscript>'
        );
        return out;
      },
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), heroLcpPreloadPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    optimizeDeps: {
      include: ['react', 'react-dom', 'lucide-react'],
      exclude: ['nodemailer'],
    },
    build: {
      target: 'es2020',
      minify: 'esbuild',
      cssCodeSplit: true,
      assetsInlineLimit: 2048,
      sourcemap: false,
      chunkSizeWarningLimit: 1200,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('vite/preload-helper') || id.includes('\0vite/')) {
              return 'vendor-react';
            }
            if (id.includes('node_modules')) {
              // Strict minimal React core runtime ONLY (~145KB raw / ~48KB gzip)
              if (
                id.includes('/node_modules/react/') ||
                id.includes('/node_modules/react-dom/') ||
                id.includes('/node_modules/scheduler/') ||
                id.includes('/node_modules/react-helmet-async/') ||
                id.includes('/node_modules/react-fast-compare/') ||
                id.includes('/node_modules/invariant/') ||
                id.includes('/node_modules/shallowequal/') ||
                id.includes('/node_modules/object-assign/')
              ) {
                return 'vendor-react';
              }
              // PDF / Canvas export & ALL its transitive dependencies
              if (
                id.includes('/jspdf') ||
                id.includes('/html2canvas/') ||
                id.includes('/canvg/') ||
                id.includes('/fflate/') ||
                id.includes('/pako/') ||
                id.includes('/dompurify/') ||
                id.includes('/fast-png/') ||
                id.includes('/iobuffer/') ||
                id.includes('/svg-pathdata/') ||
                id.includes('/stackblur-canvas/') ||
                id.includes('/rgbcolor/') ||
                id.includes('/core-js/') ||
                id.includes('/raf/') ||
                id.includes('/performance-now/')
              ) {
                return 'vendor-pdf';
              }
              // QR generator & its transitive dependencies
              if (id.includes('/qrcode') || id.includes('/dijkstrajs/')) {
                return 'vendor-qr';
              }
              // Recharts + D3 + Redux Toolkit (Recharts v3 internal store) & transitive deps
              if (
                id.includes('/recharts/') ||
                id.includes('/d3-') ||
                id.includes('/d3/') ||
                id.includes('/topojson-client/') ||
                id.includes('/victory-vendor/') ||
                id.includes('/@reduxjs/toolkit/') ||
                id.includes('/redux/') ||
                id.includes('/react-redux/') ||
                id.includes('/immer/') ||
                id.includes('/reselect/') ||
                id.includes('/decimal.js-light/') ||
                id.includes('/es-toolkit/') ||
                id.includes('/eventemitter3/') ||
                id.includes('/use-sync-external-store/') ||
                id.includes('/react-is/') ||
                id.includes('/react-smooth/') ||
                id.includes('/clsx/')
              ) {
                return 'vendor-charts';
              }
              if (id.includes('/lucide-react/')) {
                return 'vendor-icons';
              }
              // Let Rollup place any other library automatically into the lazy chunk that imports it!
              return undefined;
            }
            if (id.includes('/src/data/worldCountriesAndBuyOrders')) {
              return 'world-countries';
            }
            if (
              id.includes('/src/data/mockData') ||
              id.includes('/src/data/mappedCatalogDatabase') ||
              id.includes('/src/data/normalizedDatabase') ||
              id.includes('/src/data/b2bTradeMetrics')
            ) {
              return 'b2b-catalog-data';
            }
            if (id.includes('/src/data/detailedVendorProfiles')) {
              return 'b2b-vendor-profiles';
            }
            if (id.includes('/src/utils/imageUrlUtils')) {
              return 'vendor-react';
            }
            if (id.includes('/src/services/visualProductImageService')) {
              return 'visual-image-studio';
            }
            if (id.includes('/src/data/translationsData')) {
              return 'app-translations';
            }
          },
        },
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      hmr: false,
      ws: false,
      allowedHosts: true,
      watch: null,
    },
  };
});

