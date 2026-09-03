// E2E test — admin sidebar nav + settings page rendering
// Root cause investigation for empty nav.paper-nav
describe('Admin sidebar nav', () => {
  beforeEach(() => {
    // Clean slate — no stale localStorage
    cy.clearLocalStorage();
    cy.clearCookies();
  });

  it('logs in and renders sidebar nav on /admin', () => {
    // Visit login
    cy.visit('/admin/login');
    cy.get('#email').type('admin@fulala.cz');
    cy.get('#password').type('admin123');
    cy.get('button[type="submit"]').click();

    // Should redirect to /admin
    cy.url().should('include', '/admin');

    // Wait for auth gate to resolve
    cy.get('.paper-app-inner', { timeout: 10000 }).should('exist');

    // The sidebar nav should exist
    cy.get('nav.paper-nav').should('exist');

    // CRITICAL: nav should have children (the nav sections)
    cy.get('nav.paper-nav').children().should('have.length.greaterThan', 0);

    // Should have at least the Overview section
    cy.get('nav.paper-nav').contains('Overview');
    cy.get('nav.paper-nav').contains('Operations');

    // Should have nav items
    cy.get('nav.paper-nav a.paper-nav-item').should('have.length.greaterThan', 0);
  });

  it('renders sidebar nav on /admin/settings', () => {
    // Login first
    cy.visit('/admin/login');
    cy.get('#email').type('admin@fulala.cz');
    cy.get('#password').type('admin123');
    cy.get('button[type="submit"]').click();
    cy.url().should('include', '/admin');

    // Navigate to settings
    cy.visit('/admin/settings');
    cy.url().should('include', '/admin/settings');

    // Admin layout should be used (not default)
    cy.get('.paper-app').should('exist');
    cy.get('.min-h-screen.flex-col').should('not.exist'); // NOT the default layout

    // Sidebar nav should have children
    cy.get('nav.paper-nav').should('exist');
    cy.get('nav.paper-nav').children().should('have.length.greaterThan', 0);

    // Settings content should render
    cy.get('div.nav-settings').should('exist');
    cy.get('div.nav-settings').children().should('have.length.greaterThan', 0);
    cy.get('div.nav-settings').contains('Branding');
    cy.get('div.nav-settings').contains('Sidebar Navigation');
  });

  it('nav items persist across page navigation', () => {
    cy.visit('/admin/login');
    cy.get('#email').type('admin@fulala.cz');
    cy.get('#password').type('admin123');
    cy.get('button[type="submit"]').click();
    cy.get('.paper-app-inner', { timeout: 10000 }).should('exist');

    // Check nav has items on /admin
    cy.get('nav.paper-nav a.paper-nav-item').should('have.length.greaterThan', 0);
    const countOnAdmin = cy.$$('nav.paper-nav a.paper-nav-item').length;

    // Navigate to settings and back
    cy.visit('/admin/settings');
    cy.get('nav.paper-nav a.paper-nav-item').should('have.length.greaterThan', 0);

    cy.visit('/admin');
    cy.get('nav.paper-nav a.paper-nav-item').should('have.length.greaterThan', 0);
  });
});
