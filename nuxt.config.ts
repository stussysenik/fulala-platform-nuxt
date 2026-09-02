// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-01-01',
  devtools: { enabled: true },

  experimental: {
    appManifest: false,
  },

  // Hybrid rendering: SSG for public pages, SSR for admin/dynamic
  routeRules: {
    '/': { static: true },
    '/admin': { ssr: true },
    '/admin/**': { ssr: true },
  },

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

  app: {
    head: {
      title: 'FULALA - Old School New Soul',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'description', content: 'Comfort Chinese dishes in Prague. Handmade dumplings with love.' },
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
      ],
    },
  },

  typescript: {
    strict: true,
  },

  nitro: {
    rollupConfig: {
      external: ["node:sqlite"],
    },
  },
})
