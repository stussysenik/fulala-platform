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

export type Lang = "en" | "cs" | "zh";

export const translations = {
  en: { ...common.en, ...menu.en, ...order.en, ...tv.en, ...admin.en, ...adminOps.en, ...adminConfig.en, ...adminTools.en },
  cs: { ...common.cs, ...menu.cs, ...order.cs, ...tv.cs, ...admin.cs, ...adminOps.cs, ...adminConfig.cs, ...adminTools.cs },
  zh: { ...common.zh, ...menu.zh, ...order.zh, ...tv.zh, ...admin.zh, ...adminOps.zh, ...adminConfig.zh, ...adminTools.zh },
} as const;

// The key set is inferred from the composed English dictionary. Keep cs + en + zh
// symmetric in every strings/*.ts file or this type drifts from reality.
export type TranslationStrings = (typeof translations)["en"];
