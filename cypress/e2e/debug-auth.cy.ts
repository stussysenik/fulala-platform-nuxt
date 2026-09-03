// Debug test — what's on the page after login?
describe('Debug auth flow', () => {
  it('logs in and dumps page state', () => {
    cy.visit('/admin/login');
    cy.get('#email').type('admin@fulala.cz');
    cy.get('#password').type('admin123');
    cy.get('button[type="submit"]').click();

    // Wait and dump URL + page content
    cy.wait(5000);

    cy.url().then(url => {
      cy.log('Current URL: ' + url);
      console.log('CURRENT_URL:', url);
    });

    cy.document().then(doc => {
      const nuxt = doc.getElementById('__nuxt');
      const html = nuxt ? nuxt.innerHTML.substring(0, 2000) : 'NO __nuxt';
      cy.log('Page HTML: ' + html.substring(0, 500));
      console.log('PAGE_HTML:', html);

      // Check what classes exist
      const paperApp = nuxt?.querySelector('.paper-app');
      const paperInner = nuxt?.querySelector('.paper-app-inner');
      const loading = nuxt?.querySelector('.paper-auth-loading');
      const loginUnfold = nuxt?.querySelector('.login-unfold');

      console.log('HAS_PAPER_APP:', !!paperApp);
      console.log('HAS_PAPER_INNER:', !!paperInner);
      console.log('HAS_LOADING:', !!loading);
      console.log('HAS_LOGIN_UNFOLD:', !!loginUnfold);
      console.log('LOADING_DISPLAY:', loading ? getComputedStyle(loading).display : 'N/A');
    });

    // Check localStorage
    cy.window().then(win => {
      console.log('TOKEN:', win.localStorage.getItem('fulala_token'));
    });

    // Check console errors
    cy.window().then(win => {
      console.log('ERRORS:', win.__CYPRESS_ERRORS__ || 'none');
    });

    // Take screenshot
    cy.screenshot('debug-after-login');
  });
});
