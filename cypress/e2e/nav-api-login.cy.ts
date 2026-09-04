// Bypass login — set token directly, test nav rendering
describe('Nav rendering (no login)', () => {
  it('renders nav when token is already in localStorage', () => {
    // Set up auth token + nav data BEFORE visiting
    cy.visit('/admin', {
      onBeforeLoad(win) {
        // We need a valid token. First let's get one by logging in via API.
        // But for now, just set some token and see what happens.
        win.localStorage.setItem(
          'fulala:admin-nav',
          JSON.stringify([
            {
              id: 'dashboard',
              to: '/admin',
              labelKey: 'admin.dashboard',
              icon: 'PhHouse',
              sectionId: 'overview',
              visible: true,
              sortOrder: 0,
            },
            {
              id: 'menu',
              to: '/admin/menu',
              labelKey: 'admin.menuEditor',
              icon: 'PhKnife',
              sectionId: 'operations',
              visible: true,
              sortOrder: 1,
            },
          ]),
        )
      },
    })

    // Check what we see
    cy.wait(3000)
    cy.document().then(doc => {
      const loading = doc.querySelector('.paper-auth-loading')
      const inner = doc.querySelector('.paper-app-inner')
      const login = doc.querySelector('.login-unfold')
      console.log('LOADING:', !!loading)
      console.log('INNER:', !!inner)
      console.log('LOGIN:', !!login)
      console.log('URL:', win.location.href)
    })
  })

  it('logs in via API then tests nav', () => {
    // Login via API to get a real token
    cy.request('POST', '/api/auth/login', {
      email: 'admin@fulala.cz',
      password: 'admin123',
    }).then(response => {
      const token = response.body.token
      console.log('GOT TOKEN:', token ? 'YES' : 'NO')

      // Visit with token preset
      cy.visit('/admin', {
        onBeforeLoad(win) {
          win.localStorage.setItem('fulala_token', token)
          win.localStorage.setItem(
            'fulala:admin-nav',
            JSON.stringify([
              {
                id: 'dashboard',
                to: '/admin',
                labelKey: 'admin.dashboard',
                icon: 'PhHouse',
                sectionId: 'overview',
                visible: true,
                sortOrder: 0,
              },
              {
                id: 'menu',
                to: '/admin/menu',
                labelKey: 'admin.menuEditor',
                icon: 'PhKnife',
                sectionId: 'operations',
                visible: true,
                sortOrder: 1,
              },
            ]),
          )
        },
      })

      // Auth gate should resolve
      cy.get('.paper-app-inner', { timeout: 15000 }).should('exist')

      // Nav should have children
      cy.get('nav.paper-nav').should('exist')
      cy.get('nav.paper-nav').children().should('have.length.greaterThan', 0)
      cy.get('nav.paper-nav').contains('Overview')

      cy.screenshot('nav-with-api-token')
    })
  })

  it('checks if SSR + hydration preserves nav', () => {
    // Login via API
    cy.request('POST', '/api/auth/login', {
      email: 'admin@fulala.cz',
      password: 'admin123',
    }).then(response => {
      const token = response.body.token

      // First visit to /admin (SSR + hydration)
      cy.visit('/admin', {
        onBeforeLoad(win) {
          win.localStorage.setItem('fulala_token', token)
        },
      })
      cy.get('.paper-app-inner', { timeout: 15000 }).should('exist')
      cy.get('nav.paper-nav').children().should('have.length.greaterThan', 0)
      console.log('FIRST VISIT NAV CHILDREN:', cy.$$('nav.paper-nav').children().length)

      // Navigate to settings (client-side nav)
      cy.visit('/admin/settings', {
        onBeforeLoad(win) {
          win.localStorage.setItem('fulala_token', token)
        },
      })
      cy.get('.paper-app-inner', { timeout: 15000 }).should('exist')
      cy.get('nav.paper-nav').should('exist')
      console.log('SETTINGS NAV CHILDREN:', cy.$$('nav.paper-nav').children().length)
    })
  })
})
