// Menu/guest surface translations (web-menu origin).
// Flat CZ/EN dictionary composed from per-surface source files in ./menu-strings.
import { common } from "./menu-strings/common";
import { menu } from "./menu-strings/menu";
import { order } from "./menu-strings/order";
import { tv } from "./menu-strings/tv";
import { admin } from "./menu-strings/admin";
import { adminOps } from "./menu-strings/adminOps";
import { adminConfig } from "./menu-strings/adminConfig";
import { adminTools } from "./menu-strings/adminTools";

export type Lang = "en" | "cs";

export const translations = {
  en: { ...common.en, ...menu.en, ...order.en, ...tv.en, ...admin.en, ...adminOps.en, ...adminConfig.en, ...adminTools.en },
  cs: { ...common.cs, ...menu.cs, ...order.cs, ...tv.cs, ...admin.cs, ...adminOps.cs, ...adminConfig.cs, ...adminTools.cs },
} as const;

export type TranslationStrings = (typeof translations)[Lang];
