// Single flat CZ/EN dictionary, composed from per-surface source files in
// ./strings so multiple sweeps can add keys without colliding. Consumers read a
// flat `$t.<key>` (see store.ts) — the namespacing is only at the source level.
import { common } from "./strings/common";
import { menu } from "./strings/menu";
import { order } from "./strings/order";
import { tv } from "./strings/tv";
import { admin } from "./strings/admin";
import { adminOps } from "./strings/adminOps";
import { adminConfig } from "./strings/adminConfig";
import { adminTools } from "./strings/adminTools";
import { reservations } from "./strings/reservations";

export type Lang = "en" | "cs";

export const translations = {
  en: { ...common.en, ...menu.en, ...order.en, ...tv.en, ...admin.en, ...adminOps.en, ...adminConfig.en, ...adminTools.en, ...reservations.en },
  cs: { ...common.cs, ...menu.cs, ...order.cs, ...tv.cs, ...admin.cs, ...adminOps.cs, ...adminConfig.cs, ...adminTools.cs, ...reservations.cs },
} as const;

// The key set is inferred from the composed English dictionary. Keep cs + en
// symmetric in every strings/*.ts file or this type drifts from reality.
export type TranslationStrings = (typeof translations)["en"];
