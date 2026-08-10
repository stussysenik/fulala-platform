// Guest reservation-surface strings (the `/reserve` picker and its calendar).
// Owned by the reservation-i18n sweep. Add keys cs+en symmetric; zh lands in
// task 3.3.
export const reservations = {
  en: {
    // picker shell
    reserveTitle: "Reserve a table",
    reserveSubtitle: "Pick a day and time — we'll hold it for you.",
    reserveDateLabel: "Date",
    reservePartyLabel: "Party size",
    reservePartyUnit: "guests",
    reserveGuestNameLabel: "Your name",
    reserveGuestNamePlaceholder: "Tereza Nováková",
    reservePhoneLabel: "Phone",
    reservePhonePlaceholder: "+420 777 123 456",
    reserveEmailLabel: "Email",
    reserveEmailPlaceholder: "tereza@example.com",
    reserveNotesLabel: "Note for the restaurant",
    reserveNotesPlaceholder: "Allergies, high chair, birthday…",
    reserveSubmit: "Reserve",
    reserveSubmitting: "Holding your table…",

    // slot states
    reserveClosed: "Closed",
    reserveNoTables: "No tables left",
    reserveKitchenFull: "Kitchen at capacity",
    reserveSelected: "Selected",
    reservePickTimeFirst: "Pick a time to continue.",

    // confirm dialog
    reserveConfirmTitle: "Confirm your reservation",
    reserveConfirmWhen: "When",
    reserveConfirmParty: "Party",
    reserveConfirmConfirm: "Confirm reservation",
    reserveConfirmCancel: "Cancel",
    reserveConfirmEdit: "Edit",

    // pre-order (dishes the table is reserved for — optional)
    reservePreorderTitle: "Pre-order your dishes",
    reservePreorderHint: "Optional — add now to pay ahead, or order on-site.",
    reserveRemoveItem: "Remove",
    reserveTotal: "Total",

    // inline payment step (held reservation → Stripe or Qerko)
    reservePayTitle: "Pay your pre-order",
    reservePaySubtitle: "Secures your table and dishes",
    reservePayPreparing: "Preparing secure checkout…",
    reservePayConfirm: "Pay now",
    reservePayNotConfigured: "Payments are not configured yet.",
    reservePayInitFailed: "Could not start the payment form.",
    reservePayFailed: "Payment did not go through — your table was released.",
    reserveTenderCard: "Card",
    reserveTenderQerko: "Qerko",
    reserveQerkoWaiting: "Waiting for payment in the Qerko app…",
    reserveQerkoOpen: "Open Qerko app",

    // result states
    reserveSuccessTitle: "You're booked!",
    reserveSuccessBody:
      "We've reserved your table. A confirmation will arrive by email.",
    reserveSlotFullTitle: "That slot just filled up",
    reserveSlotFullBody:
      "Another guest booked the last table at that time. Pick another slot.",
    reserveErrorTitle: "Couldn't complete the reservation",
    reserveErrorBody: "Please try again or choose another time.",
    reserveRetry: "Try again",
    reserveDone: "Done",
  },
  cs: {
    // picker shell
    reserveTitle: "Rezervovat stůl",
    reserveSubtitle: "Vyberte den a čas — stůl vám podržíme.",
    reserveDateLabel: "Datum",
    reservePartyLabel: "Počet osob",
    reservePartyUnit: "osob",
    reserveGuestNameLabel: "Vaše jméno",
    reserveGuestNamePlaceholder: "Tereza Nováková",
    reservePhoneLabel: "Telefon",
    reservePhonePlaceholder: "+420 777 123 456",
    reserveEmailLabel: "E-mail",
    reserveEmailPlaceholder: "tereza@example.com",
    reserveNotesLabel: "Poznámka pro restauraci",
    reserveNotesPlaceholder: "Alergě, dětské křeslo, narozeniny…",
    reserveSubmit: "Rezervovat",
    reserveSubmitting: "Držíme vám stůl…",

    // slot states
    reserveClosed: "Zavřeno",
    reserveNoTables: "Žádné volné stoly",
    reserveKitchenFull: "Kuchyně je plná",
    reserveSelected: "Vybráno",
    reservePickTimeFirst: "Nejdřív vyberte čas.",

    // confirm dialog
    reserveConfirmTitle: "Potvrďte rezervaci",
    reserveConfirmWhen: "Kdy",
    reserveConfirmParty: "Počet osob",
    reserveConfirmConfirm: "Potvrdit rezervaci",
    reserveConfirmCancel: "Zrušit",
    reserveConfirmEdit: "Upravit",

    // pre-order (dishes the table is reserved for — optional)
    reservePreorderTitle: "Předobjednejte si jídlo",
    reservePreorderHint: "Volitelné – přidejte teď a zaplatěte předem, nebo objednejte na místě.",
    reserveRemoveItem: "Odebrat",
    reserveTotal: "Celkem",

    // inline payment step (held reservation → Stripe or Qerko)
    reservePayTitle: "Zaplaťte předobjednávku",
    reservePaySubtitle: "Zajistí váš stůl a jídlo",
    reservePayPreparing: "Připravujeme bezpečnou platbu…",
    reservePayConfirm: "Zaplatit",
    reservePayNotConfigured: "Platby ještě nejsou nastaveny.",
    reservePayInitFailed: "Platební formulář se nepodařilo spustit.",
    reservePayFailed: "Platba neprošla – váš stůl jsme uvolnili.",
    reserveTenderCard: "Karta",
    reserveTenderQerko: "Qerko",
    reserveQerkoWaiting: "Čekáme na platbu v aplikaci Qerko…",
    reserveQerkoOpen: "Otevřít aplikaci Qerko",

    // result states
    reserveSuccessTitle: "Místa máme!",
    reserveSuccessBody: "Váš stůl je rezervovaný. Potvrzení vám přijde e-mailem.",
    reserveSlotFullTitle: "Tento čas právě došel",
    reserveSlotFullBody:
      "Jiný host si právě rezervoval poslední stůl v tomto čase. Vyberte jiný.",
    reserveErrorTitle: "Rezervaci se nepodařilo dokončit",
    reserveErrorBody: "Zkuste to prosím znovu nebo vyberte jiný čas.",
    reserveRetry: "Zkusit znovu",
    reserveDone: "Hotovo",
  },
} satisfies Record<"en" | "cs", Record<string, string>>;
