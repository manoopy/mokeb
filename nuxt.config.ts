export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },
  modules: ['@nuxt/ui'],
  css: ['~/assets/css/main.css'],

  app: {
    head: {
      htmlAttrs: {
        lang: 'fa',
        dir: 'rtl'
      },
      title: 'حسابداری موکب',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' }
      ],
      link: [
        {
          rel: 'stylesheet',
          href: 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/Vazirmatn-font-face.css'
        }
      ]
    }
  },

  ui: {
    fonts: false
  },

  runtimeConfig: {
    sessionSecret: process.env.SESSION_SECRET || 'mokeb-najaf-secret-key-change-in-prod-1404',
    dbPath: process.env.DB_PATH || './data/mokeb.db'
  }
})
