// Root cause test — check localStorage state and nav rendering
describe('Root cause: empty nav', () => {
  it('clears storage, logs in, checks nav + dumps state', () => {
    // Start clean
    cy.clearLocalStorage()
    cy.clearCookies()

    // Verify storage is clear
    cy.window().then(win => {
      console.log(
        'STORAGE_BEFORE_LOGIN:',
        JSON.stringify(win.localStorage.getItem('fulala:admin-nav')),
      )
    })

    // Login
    cy.visit('/admin/login')
    cy.get('#email').type('admin@fulala.cz')
    cy.get('#password').type('admin123')
    cy.get('button[type="submit"]').click()
    cy.url().should('include', '/admin')

    // Wait for auth gate
    cy.get('.paper-app-inner', { timeout: 15000 }).should('exist')

    // Check nav
    cy.get('nav.paper-nav').then($nav => {
      console.log('NAV_CHILDREN_COUNT:', $nav.children().length)
      console.log('NAV_INNER_HTML:', $nav.html()?.substring(0, 500))

      // Dump localStorage
      cy.window().then(win => {
        console.log('NAV_STORAGE:', win.localStorage.getItem('fulala:admin-nav'))
        console.log('TOKEN:', win.localStorage.getItem('fulala_token') ? 'YES' : 'NO')
      })

      // Assert
      expect($nav.children().length).to.be.greaterThan(0)
    })

    cy.screenshot('root-cause-admin')
  })

  it('checks if stale localStorage causes empty nav', () => {
    // Simulate stale data — all items hidden
    const hiddenItems = [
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
    ]
    cy.window().then(win => {
      win.localStorage.setItem('fulala:admin-nav', JSON.stringify(hiddenItems))
      win.localStorage.setItem('fulala_token', 'fake-token')
    })

    cy.visit('/admin')
    cy.wait(3000)

    cy.document().then(doc => {
      const nav = doc.querySelector('nav.paper-nav')
      console.log('WITH_STALE_DATA_NAV_CHILDREN:', nav?.children.length)
      console.log('HAS_LOADING:', !!doc.querySelector('.paper-auth-loading'))
      console.log('HAS_INNER:', !!doc.querySelector('.paper-app-inner'))
    })
  })
})
