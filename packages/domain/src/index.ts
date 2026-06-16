/**
 * @fulala/domain — the headless restaurant-commerce core.
 *
 * Pure TypeScript with zero UI/DOM dependencies (enforced by `tsconfig` dropping
 * the DOM lib). Every client — web today, native later — and the Convex backend
 * import the same money math, validation, and lifecycle machines, so business
 * rules have exactly one definition.
 */

export * from './money.js';
export * from './pricing.js';
export * from './billSplit.js';
export * from './dayKey.js';
export * from './optionValidation.js';
export * from './holidays.js';
export * from './orderMachine.js';
export * from './tableSessionMachine.js';
