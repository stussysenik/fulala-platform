// Fulala domain logic — the single source of truth for order lifecycle rules,
// board transforms, urgency, staff actions, display composition, menu-item
// readiness, and allergens. Imported by both the admin UI (packages/admin) and
// the Convex backend (apps/web-menu/convex).
export * from "./board";
export * from "./orderType";
export * from "./orderNumber";
export * from "./orderPayments";
export * from "./orderStateMachine";
export * from "./staffActions";
export * from "./urgency";
export * from "./sectionConfig";
export * from "./sectionConfig";
export * from "./menuItem";
export * from "./allergens";
export * from "./seasons";
