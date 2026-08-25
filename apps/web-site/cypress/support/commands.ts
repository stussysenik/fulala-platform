/// <reference types="cypress" />

// Custom commands for web-site testing

/**
 * Wait for the page to reach a stable loaded state.
 */
Cypress.Commands.add('waitForLoad', () => {
  cy.document().its('readyState').should('eq', 'complete');
});

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cypress {
    interface Chainable {
      waitForLoad(): Chainable<void>;
    }
  }
}

export {};
