/// <reference types="cypress" />

// Custom commands for web-menu testing

/**
 * Log into the admin panel.
 * Uses the password from CYPRESS_ADMIN_PASSWORD env var
 * (defaults to the dev password).
 */
Cypress.Commands.add('adminLogin', (password?: string) => {
  const pw = password || Cypress.env('ADMIN_PASSWORD') || 'fulala2026';
  cy.visit('/admin');
  cy.get('#password').should('be.visible').type(pw);
  cy.get('.login-button').click();
  cy.get('.admin-layout', { timeout: 10000 }).should('be.visible');
});

/**
 * Wait for the menu to finish loading from Convex.
 * Resolves when at least one menu-item is present.
 */
Cypress.Commands.add('waitForMenu', () => {
  cy.get('[data-testid="menu-item"]', { timeout: 15000 }).should('exist');
});

/**
 * Clear app state (localStorage) before a test.
 */
Cypress.Commands.add('clearAppState', () => {
  cy.window().then((win) => {
    win.localStorage.clear();
  });
});

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cypress {
    interface Chainable {
      adminLogin(password?: string): Chainable<void>;
      waitForMenu(): Chainable<void>;
      clearAppState(): Chainable<void>;
    }
  }
}

export {};
