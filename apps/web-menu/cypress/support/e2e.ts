// Cypress support file for web-menu E2E tests
// Loaded before every spec file.

import './commands';

// Cypress fails tests on uncaught client exceptions by default.
// Convex WebSocket reconnection errors during page transitions are
// expected in test environments — silence them so they don't mask
// real failures.
Cypress.on('uncaught:exception', (err) => {
  if (
    err.message.includes('WebSocket') ||
    err.message.includes('VITE_CONVEX_URL') ||
    err.message.includes('Failed to connect')
  ) {
    return false;
  }
  return undefined;
});
