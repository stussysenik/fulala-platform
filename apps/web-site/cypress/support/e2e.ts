// Cypress support file for web-site E2E tests
// Loaded before every spec file.

import './commands';

// Silence expected client-side errors in test environments.
Cypress.on('uncaught:exception', (err) => {
  if (
    err.message.includes('WebSocket') ||
    err.message.includes('Failed to connect')
  ) {
    return false;
  }
  return undefined;
});
