// Menu / landing surface strings. Owned by the menu-i18n sweep. Add keys in cs+en.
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
} satisfies Record<"en" | "cs", Record<string, string>>;
