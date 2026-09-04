// Root cause: what if localStorage has all items hidden?
describe('Root cause: hidden items in localStorage', () => {
  it('reproduces empty nav when all stored items are hidden', () => {
    // Login via API to get token
    cy.request('POST', '/api/auth/login', {
      email: 'admin@fulala.cz',
      password: 'admin123',
    }).then(response => {
      const token = response.body.token

      // Visit with ALL items hidden in localStorage
      cy.visit('/admin', {
        onBeforeLoad(win) {
          win.localStorage.setItem('fulala_token', token)
          // All items hidden — this is what might have happened with old code
          win.localStorage.setItem(
            'fulala:admin-nav',
            JSON.stringify([
              {
                id: 'dashboard',
                to: '/admin',
                labelKey: 'admin.dashboard',
                icon: 'PhHouse',
                sectionId: 'overview',
                visible: false,
                sortOrder: 0,
              },
              {
                id: 'menu',
                to: '/admin/menu',
                labelKey: 'admin.menuEditor',
                icon: 'PhKnife',
                sectionId: 'operations',
                visible: false,
                sortOrder: 1,
              },
              {
                id: 'board',
                to: '/admin/board',
                labelKey: 'admin.board',
                icon: 'PhKanban',
                sectionId: 'operations',
                visible: false,
                sortOrder: 2,
              },
              {
                id: 'analytics',
                to: '/admin/analytics',
                labelKey: 'admin.analytics',
                icon: 'PhChartLineUp',
                sectionId: 'insights',
                visible: false,
                sortOrder: 9,
              },
            ]),
          )
        },
      })

      cy.get('.paper-app-inner', { timeout: 15000 }).should('exist')

      // Nav SHOULD be empty because all items are hidden
      cy.get('nav.paper-nav').should('exist')
      cy.get('nav.paper-nav').then($nav => {
        console.log('NAV_CHILDREN_WITH_HIDDEN_ITEMS:', $nav.children().length)
        // This will be 0 — proving that localStorage data controls nav visibility
      })
    })
  })

  it('reproduces empty nav with empty array in localStorage', () => {
    cy.request('POST', '/api/auth/login', {
      email: 'admin@fulala.cz',
      password: 'admin123',
    }).then(response => {
      const token = response.body.token

      // Empty array — the OLD code might have saved this
      cy.visit('/admin', {
        onBeforeLoad(win) {
          win.localStorage.setItem('fulala_token', token)
          win.localStorage.setItem('fulala:admin-nav', JSON.stringify([]))
        },
      })

      cy.get('.paper-app-inner', { timeout: 15000 }).should('exist')

      cy.get('nav.paper-nav').then($nav => {
        console.log('NAV_CHILDREN_WITH_EMPTY_ARRAY:', $nav.children().length)
        // With empty array, loadFromStorage returns DEFAULT_NAV, so nav should have children
      })
      cy.get('nav.paper-nav').children().should('have.length.greaterThan', 0)
    })
  })

  it('proves the fix: nav works with no localStorage data', () => {
    cy.request('POST', '/api/auth/login', {
      email: 'admin@fulala.cz',
      password: 'admin123',
    }).then(response => {
      const token = response.body.token

      // NO nav data in localStorage — fresh state
      cy.visit('/admin', {
        onBeforeLoad(win) {
          win.localStorage.setItem('fulala_token', token)
          // Don't set fulala:admin-nav at all
        },
      })

      cy.get('.paper-app-inner', { timeout: 15000 }).should('exist')

      cy.get('nav.paper-nav').then($nav => {
        console.log('NAV_CHILDREN_NO_STORAGE:', $nav.children().length)
      })
      cy.get('nav.paper-nav').children().should('have.length.greaterThan', 0)
      cy.get('nav.paper-nav').contains('Overview')
    })
  })
})
