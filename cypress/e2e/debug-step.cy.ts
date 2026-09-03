// Debug: step-by-step auth flow
describe('Debug auth step by step', () => {
  it('checks each step', () => {
    cy.visit('/admin/login');
    cy.get('#email').type('admin@fulala.cz');
    cy.get('#password').type('admin123');
    cy.get('button[type="submit"]').click();

    // Check URL immediately
    cy.wait(2000);
    cy.url().then(url => console.log('URL_AFTER_SUBMIT:', url));

    // Check if token exists
    cy.window().then(win => {
      console.log('TOKEN_AFTER_SUBMIT:', win.localStorage.getItem('fulala_token'));
    });

    // Check page content
    cy.document().then(doc => {
      const nuxt = doc.getElementById('__nuxt');
      console.log('NUXT_CHILDREN_COUNT:', nuxt?.children.length);
      console.log('FIRST_CHILD_CLASS:', nuxt?.children[0]?.className);
      console.log('HAS_LOADING:', !!nuxt?.querySelector('.paper-auth-loading'));
      console.log('HAS_PAPER_INNER:', !!nuxt?.querySelector('.paper-app-inner'));
      console.log('HAS_LOGIN_UNFOLD:', !!nuxt?.querySelector('.login-unfold'));
    });

    // Wait longer
    cy.wait(5000);
    cy.url().then(url => console.log('URL_AFTER_WAIT:', url));

    cy.document().then(doc => {
      const nuxt = doc.getElementById('__nuxt');
      console.log('AFTER_WAIT_HAS_INNER:', !!nuxt?.querySelector('.paper-app-inner'));
      console.log('AFTER_WAIT_HAS_LOADING:', !!nuxt?.querySelector('.paper-auth-loading'));
    });
  });
});
