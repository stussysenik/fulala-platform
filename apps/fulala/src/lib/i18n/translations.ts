// Single flat CZ/EN/ZH dictionary, composed from per-surface source files in
// ./strings so multiple sweeps can add keys without colliding. Consumers read a
// flat `$t.<key>` (see store.ts) — the namespacing is only at the source level.
import { common } from "./strings/common";
import { marketing } from "./strings/marketing";
import { menu } from "./strings/menu";
import { order } from "./strings/order";
import { tv } from "./strings/tv";
import { admin } from "./strings/admin";
import { adminOps } from "./strings/adminOps";
import { adminConfig } from "./strings/adminConfig";
import { adminTools } from "./strings/adminTools";

export type Lang = "en" | "cs" | "zh";

export const translations = {
  en: {
    ...common.en,
    ...marketing.en,
    ...menu.en,
    ...order.en,
    ...tv.en,
    ...admin.en,
    ...adminOps.en,
    ...adminConfig.en,
    ...adminTools.en,
  },
  cs: {
    ...common.cs,
    ...marketing.cs,
    ...menu.cs,
    ...order.cs,
    ...tv.cs,
    ...admin.cs,
    ...adminOps.cs,
    ...adminConfig.cs,
    ...adminTools.cs,
  },
  // Chinese: full translations for common chrome + marketing (public-facing).
  // Admin/menu/order/tv surfaces fall back to English — staff-facing surfaces
// are not yet translated; the type is satisfied by the en spread.
  zh: {
    ...common.zh,
    ...marketing.zh,
    ...menu.en,
    ...order.en,
    ...tv.en,
    ...admin.en,
    ...adminOps.en,
    ...adminConfig.en,
    ...adminTools.en,
  },
} as const;

// The key set is inferred from the composed English dictionary. Keep cs + en
// symmetric in every strings/*.ts file or this type drifts from reality.
export type TranslationStrings = (typeof translations)["en"];
