// Debug: what happens during navigation to /admin/settings?
describe('Debug navigation', () => {
  it('logs in, navigates to settings, dumps state', () => {
    // Login
    cy.visit('/admin/login');
    cy.get('#email').type('admin@fulala.cz');
    cy.get('#password').type('admin123');
    cy.get('button[type="submit"]').click();
    cy.url().should('include', '/admin');
    cy.get('.paper-app-inner', { timeout: 10000 }).should('exist');
    cy.get('nav.paper-nav').children().should('have.length.greaterThan', 0);
    cy.log('✓ /admin works');

    // Now navigate to settings
    cy.visit('/admin/settings');
    cy.wait(5000);

    cy.url().then(url => {
      console.log('URL_AFTER_SETTINGS:', url);
    });

    cy.document().then(doc => {
      const nuxt = doc.getElementById('__nuxt');
      const html = nuxt ? nuxt.innerHTML.substring(0, 2000) : 'NO __nuxt';
      console.log('HTML_AFTER_SETTINGS:', html);

      const paperApp = nuxt?.querySelector('.paper-app');
      const paperInner = nuxt?.querySelector('.paper-app-inner');
      const loading = nuxt?.querySelector('.paper-auth-loading');
      const nav = nuxt?.querySelector('nav.paper-nav');
      const navSettings = doc.querySelector('div.nav-settings');

      console.log('HAS_PAPER_APP:', !!paperApp);
      console.log('HAS_PAPER_INNER:', !!paperInner);
      console.log('HAS_LOADING:', !!loading);
      console.log('LOADING_DISPLAY:', loading ? getComputedStyle(loading).display : 'N/A');
      console.log('HAS_NAV:', !!nav);
      console.log('NAV_CHILDREN:', nav ? nav.children.length : 'N/A');
      console.log('HAS_NAV_SETTINGS:', !!navSettings);
    });

    cy.window().then(win => {
      console.log('TOKEN_AFTER_SETTINGS:', win.localStorage.getItem('fulala_token'));
    });

    cy.screenshot('debug-after-settings-visit');
  });
});
