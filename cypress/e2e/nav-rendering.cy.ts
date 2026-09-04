// Focused test — nav rendering with controlled localStorage
describe('Root cause: nav rendering', () => {
  beforeEach(() => {
    // Set auth token BEFORE visiting (skip login flow timing issues)
    cy.visit('/admin/login', {
      onBeforeLoad(win) {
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
  })

  it('renders nav with items from localStorage', () => {
    // Login
    cy.get('#email').type('admin@fulala.cz')
    cy.get('#password').type('admin123')
    cy.get('button[type="submit"]').click()
    cy.url().should('include', '/admin')

    // Check nav
    cy.get('nav.paper-nav', { timeout: 15000 }).should('exist')
    cy.get('nav.paper-nav').children().should('have.length.greaterThan', 0)
  })

  it('renders empty nav when all items are hidden in localStorage', () => {
    // Override with hidden items
    cy.window().then(win => {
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
        ]),
      )
    })

    cy.get('#email').type('admin@fulala.cz')
    cy.get('#password').type('admin123')
    cy.get('button[type="submit"]').click()
    cy.url().should('include', '/admin')
    cy.get('.paper-app-inner', { timeout: 15000 }).should('exist')

    // Nav should be empty (no visible items)
    cy.get('nav.paper-nav').should('exist')
    cy.get('nav.paper-nav').children().should('have.length', 0)
  })
})
