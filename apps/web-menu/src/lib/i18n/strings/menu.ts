// Menu / landing surface strings. Owned by the menu-i18n sweep. Add keys in cs+en+zh.
export const menu = {
  en: {
    subtitle: "Fresh Noodles & Dumplings & Snacks",
    itemUnavailable: "currently unavailable",
    allergenLegendLabel: "Allergen legend",
    allergenLabel: "Allergen",
    customerInfoLabel: "Customer information",
    scheduleLabel: "Menu schedule",
  },
  cs: {
    subtitle: "Čerstvé nudle, taštičky a občerstvení",
    itemUnavailable: "momentálně nedostupné",
    allergenLegendLabel: "Seznam alergenů",
    allergenLabel: "Alergen",
    customerInfoLabel: "Informace pro zákazníky",
    scheduleLabel: "Rozvrh menu",
  },
  zh: {
    subtitle: "新鲜面条、饺子和小吃",
    itemUnavailable: "暂时不可用",
    allergenLegendLabel: "过敏原图例",
    allergenLabel: "过敏原",
    customerInfoLabel: "顾客信息",
    scheduleLabel: "菜单时间表",
  },
} satisfies Record<"en" | "cs" | "zh", Record<string, string>>;
