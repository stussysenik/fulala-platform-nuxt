// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-01-01',
  devtools: { enabled: false },

  experimental: {
    appManifest: false,
    inlineSSRStyles: false,
  },

  // Pure SPA mode — no SSR, all rendering happens client-side.
  // The Swan2 Android WebView loads the app once and navigates between
  // screens instantly because everything is bundled into a flat structure
  // (no per-route code splitting → no chunk-load lag on navigation).
  ssr: false,

  css: [
    '~/assets/css/tokens.css',
    '~/assets/css/ruler-grid.css',
    '~/assets/css/fluid-scroll.css',
    '@fontsource/poppins/600.css',
    '@fontsource/outfit/400.css',
    '@fontsource/outfit/500.css',
    '@fontsource/outfit/600.css',
  ],

  modules: ['@unocss/nuxt'],

  unocss: {
    preflights: [
      {
        layer: 'overflow-guard',
        getCSS: () => `
          html, body { max-width: 100%; overflow-x: clip; }
          img, video, svg, canvas, iframe, embed, object { max-width: 100%; }
          :where(p, h1, h2, h3, h4, h5, h6, span, a, li, td, th) {
            overflow-wrap: break-word;
          }
        `,
      },
    ],
  },

  postcss: {
    plugins: {
      'postcss-import': {},
      autoprefixer: {},
      cssnano: {
        preset: 'default',
      },
    },
  },

  app: {
    head: {
      title: 'FULALA - Old School New Soul',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        {
          name: 'description',
          content: 'Comfort Chinese dishes in Prague. Handmade dumplings with love.',
        },
      ],
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    },
  },

  // Public origin for QR codes. QR codes are printed and stuck on tables, so
  // they MUST encode the public production origin — never the request host
  // (which is localhost in dev, or whatever edge handled the admin API call).
  // Override in any environment with NUXT_PUBLIC_SITE_URL.
  runtimeConfig: {
    public: {
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL || 'https://fulala-platform-nuxt.vercel.app',
    },
  },

  typescript: {
    strict: true,
  },

  // Dev server: listen on all interfaces so LAN devices (Swan2 POS terminal,
  // phones for QR testing) can connect. Access via http://<host-ip>:3000.
  devServer: {
    host: '0.0.0.0',
    port: 3000,
  },

  nitro: {
    rollupConfig: {
      external: ['node:sqlite'],
    },
  },

  // Flat bundle: inline all dynamic imports into a single entry chunk.
  // SvelteKit calls this "bundleStrategy: 'single'". The effect: the WebView
  // loads ONE JS file on boot, then all route transitions are instant — no
  // per-route chunk fetching that causes navigation lag on the Swan2.
  vite: {
    build: {
      rollupOptions: {
        output: {
          inlineDynamicImports: true,
        },
      },
    },
  },

})
