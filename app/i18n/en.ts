const en = {
  common: {
    ok: "OK",
    cancel: "Cancel",
    back: "Back",
    save: "Save",
    done: "Done",
    delete: "Delete",
    undo: "Undo",
    today: "Today",
    yesterday: "Yesterday",
    days: "days",
    day: "day",
    perDay: "/day",
    none: "None",
    never: "Never",
    unit: "unit",
    units: "units",
    close: "Close",
    confirm: "Confirm",
    somethingWrong: "Something went wrong",
  },

  app: {
    name: "RunOut",
    tagline: "What's about to run out",
  },

  runway: {
    title: "Runway",
    greeting: {
      /** count-aware header; reads differently when nothing needs attention */
      urgent_one: "{{count}} thing needs you",
      urgent_other: "{{count}} things need you",
      clear: "Nothing's running out",
      clearBody: "Your shelf is stocked. RunOut will flag it as things get close.",
      empty: "Track your first thing",
      emptyBody:
        "Set a schedule for how much you use, or log uses as you go. Add quantities on hand anytime if you want run-out dates too.",
      firstAction: "Add something",
    },
    sections: {
      dueSchedule: "Due on schedule",
      gone: "Out now",
      low: "Running low",
      steady: "Sorted",
      learning: "Still learning",
      watch: "Worth watching",
    },
    emptySection: {
      gone: "Nothing's out. Rare and beautiful.",
      low: "Nothing's close. Check back in a few days.",
      steady: "Nothing comfortable yet — add a schedule or log uses.",
      learning: "Add a couple of uses and this fills in.",
    },
    daysLeft: "{{days}} left",
    goneToday: "Out",
    steady: "Steady",
    scheduled: "Scheduled",
    /** the status pill's short form of "still learning your habits" */
    learning: "Learning",
    /** appended to a projection that rests on thin history: "4 days · est" */
    estimated: "est",
    learningHint: "Not enough history yet",
    burnRate: "{{rate}} {{unit}}/day",
    noBurn: "No recent use",
    /** the mid-sentence form, for "4 rolls · no recent use" */
    noBurnInline: "no recent use",
    usesCount: "{{count}} uses",
    typicalInterval: "usually every {{days}} days",
    learningPattern: "still learning your pattern",
    usedToday: "{{count}} used today",
    logUse: "Log a use",
    /** the main logging button, first person because it reads as a statement you make */
    logMain: "I used {{count}} {{unit}}",
    /** same control at zero stock: logging is still right, just no longer obvious */
    logDepleted: "Log {{count}} {{unit}} anyway",
    /** a11y label on the one-tap control in a runway row */
    quickLog: "Log {{count}} {{unit}} of {{name}} used",
    /** a11y label on the main logging button, which names the item the visible copy omits */
    logNUsed: "Log {{count}} {{unit}} of {{name}} used",
    increaseAmount: "Increase amount",
    decreaseAmount: "Decrease amount",
    refilled: "Refilled",
    stockNow: "{{count}} {{unit}} left",
    reminderOn: "Reminder on",
    reminderOff: "Reminder off",
    reminderMuted: "Muted",
  },

  shelf: {
    title: "Shelf",
    searchPlaceholder: "Search your shelf",
    searchEmpty: "Nothing matches “{{query}}”",
    clearSearch: "Clear",
    filters: {
      all: "All",
      scheduled: "Scheduled",
      alerts: "Alerts",
    },
    archived: {
      label: "Archived",
      count: "{{count}} archived",
      show: "Show archived",
      hide: "Hide archived",
      empty: "Nothing archived",
      restore: "Restore",
    },
    empty: {
      heading: "Your shelf is empty",
      content: "Add the things you actually run out of — filters, beans, blades.",
      action: "Add an item",
    },
    noMatches: {
      heading: "No matches",
      content: "Try another filter, or add the item you're looking for.",
    },
    itemSubtitle: "{{stock}} {{unit}} · {{runway}}",
    starter: {
      heading: "Start from a shelf",
      content:
        "Load a starter shelf of twelve everyday things with four weeks of history, so you can see how runway reads before you enter anything.",
      action: "Load starter shelf",
      loading: "Loading…",
    },
  },

  item: {
    title: "Item",
    notFound: "That item is gone",
    notFoundBody: "It may have been deleted. Head back to your shelf.",
    backToShelf: "Back to shelf",

    runway: {
      out: "You're out",
      outSince: "Out since {{date}}",
      daysLeft: "{{days}} left",
      steady: "Not being used",
      learning: "Still learning your habits",
      projectionDate: "Empty around {{date}}",
      refillsBeforeToday: "You've run out {{count}} times",
      onceRefillsBeforeToday: "You've run out once",
      avgRefill: "Usually every {{days}} days",
    },

    stock: {
      has: "{{count}} {{unit}} on hand",
      isOut: "None left",
      correct: "Correct the count",
      correctHint: "Use this when RunOut's math drifts from what's on the shelf.",
      predefineOptional: "Predefine quantity on hand",
      predefineOptionalHint:
        "Optional — add how many you have right now to project when it runs out.",
      set: "Set to {{count}}",
    },

    actions: {
      use: "Use one",
      useMany: "Log a use",
      refill: "Refilled",
      refillAmount: "How many did you buy?",
      undoUse: "Undo last use",
      undoRefill: "Undo refill",
      nothingToUndo: "Nothing to undo yet",
    },

    history: {
      last30: "Last 30 days",
      last30Empty: "No uses logged in the last 30 days",
      /**
       * The three ledger kinds, as nouns. The row shows the noun beside a sign and
       * a glyph, so `use` must not read like the verb "Use one" on the detail screen.
       */
      kinds: {
        use: "Use",
        refill: "Refill",
        baseline: "Starting count",
      },
      /** a11y label for removing one ledger row: "Remove this refill" */
      removeEntry: "Remove this {{kind}}",
      busiestDay: "Busiest day: {{count}} {{unit}}",
      total: "{{count}} {{unit}} used in 30 days",
      ledger: "Ledger",
      ledgerEmpty: "Only the starting count so far",
      reset: "Reset history",
      resetConfirm:
        "This clears every logged use and refill for this item, keeping its starting count.",
      resetDone: "History cleared",
      entries: "{{count}} entries",
    },

    detail: {
      burnRate: "Burn rate",
      category: "Category",
      packSize: "Pack size",
      lowThreshold: "Alert threshold",
      lowThresholdValue: "Under {{days}} days",
      created: "Tracking since {{date}}",
      note: "Note",
      edit: "Edit item",
      archive: "Archive item",
      archiveConfirm: "Archived items keep their history and can be restored later.",
      delete: "Delete item",
      deleteConfirm: "This permanently removes the item and its entire ledger.",
    },
    consumption: {
      subtitle: "Usage & schedule tracking",
      learning: "No predefined stock — tracking from your logged uses.",
      scheduledSummary: "{{used}} {{unit}} logged in the last 30 days.",
      paceFromSchedule: "Pace from schedule: {{rate}} {{unit}}/day",
      insight: "{{count}} uses in the last 30 days · usually every {{interval}} days",
    },
    routine: {
      heading: "Schedule",
      empty: "Track quantities on a schedule and optionally get reminders.",
      setup: "Set up schedule",
      edit: "Edit schedule",
      howOften: "How often?",
      everyDay: "Every day",
      everyNDays: "Every N days",
      selectedDays: "Selected days",
      asNeeded: "As needed",
      asNeededHint: "No fixed schedule — log uses whenever they happen.",
      repeatEvery: "Repeat every N days",
      repeatEveryHint: "N is the number of days between scheduled uses.",
      selectedDaysHint: "Choose one or more days.",
      when: "When?",
      chooseTime: "Choose schedule time",
      changeTime: "Change time",
      howMuch: "How much?",
      quantityPerReminder: "Quantity per reminder",
      quantityPerUse: "Quantity per use",
      quantityHint: "How many {{unit}} are used each time?",
      remindOnSchedule: "Remind me on schedule",
      pacePreview: "Tracks {{rate}} {{unit}}/day on this schedule",
      save: "Save schedule",
      remove: "Remove schedule",
      dueAt: "Due {{when}}",
      later: "Later",
      skip: "Skip",
      summaryEveryDays: "Every {{days}} days",
      summarySelectedDays: "{{days}}",
    },
  },

  addItem: {
    title: "New item",
    editTitle: "Edit item",
    name: "What is it?",
    namePlaceholder: "Coffee filters, vitamins, razor blades…",
    emoji: "Pick a mark",
    unit: "What do you count it in?",
    unitPlaceholder: "cups, rolls, tablets, km",
    unitHint: "One word, plural. RunOut will say “2 rolls left”.",
    scheduleHeading: "Usage schedule",
    predefineQuantity: "Predefine quantity on hand",
    predefineQuantityHint:
      "Optional — add your current count and pack size if you want run-out dates.",
    runwayPreview: "At this schedule, your current quantity lasts about {{days}}.",
    currentQuantity: "How many do you have now?",
    trackingMode: "How do you want to track it?",
    inventoryMode: "Inventory",
    inventoryModeHint: "Track what you have and when it may run out.",
    consumptionMode: "Consumption only",
    consumptionModeHint: "Just log uses and let RunOut learn your pattern.",
    moreOptions: "More options",
    moreOptionsHint: "Icon, category, and notes",
    packSize: "How many in a full top-up?",
    packSizeHint: "Used to size the refill bar.",
    category: "Where does it live?",
    startingStock: "How many are on the shelf right now?",
    startingStockHint: "RunOut counts down from here.",
    lowThreshold: "Warn me when I'm under",
    lowThresholdValue: "{{days}} days",
    note: "Note",
    notePlaceholder: "Optional — where you buy it, what size…",
    save: "Start tracking",
    saveEdit: "Save changes",
    errors: {
      name: "Give it a name",
      unit: "Give it a unit",
      quantity: "Enter a quantity of 0 or more",
      packSize: "Pack size must be at least 1",
      scheduleQuantity: "Enter a quantity greater than 0",
      intervalDays: "Enter 1 or more days",
    },
    success: "Tracking “{{name}}”",
    successEdit: "Saved",
    preview: {
      heading: "What you'll see",
      body: "RunOut needs a few uses before it can project anything. Until then this reads “still learning”.",
    },
  },

  reminders: {
    title: "Reminders",
    subtitle: "RunOut pings you when something drops into its warning window.",
    permission: {
      heading: "Turn on notifications",
      body: "RunOut only notifies about items you switch on, and only once per run-out. No account, no server — every alert is scheduled on this device.",
      action: "Enable notifications",
      denied: {
        heading: "Notifications are off",
        body: "Enable them in Settings → Notifications → RunOut. Until then the dashboard is your only signal, which is fine too.",
        openSettings: "Open settings",
      },
      notInstalled: {
        heading: "Notifications aren't installed in this build",
        body: "Your reminder choices below are saved and shown on the dashboard, but nothing can wake your phone until the notifications module is added (expo-notifications) and a scheduler is wired up.",
      },
    },
    perItem: {
      label: "Remind me",
      hint: "Off items never notify, even when they're out.",
    },
    schedule: {
      heading: "Coming up",
      empty: "Nothing scheduled. Switch on a reminder and it appears here.",
      soon: "Next: {{name}} {{when}}",
    },
    settings: {
      heading: "Delivery",
      dailyTime: "Check daily at",
      dailyTimeHint: "Low items are announced at this time, and immediately once they hit zero.",
      always: "Notify the moment something hits zero",
    },
    test: {
      heading: "Notification diagnostics",
      body: "Scheduling confirms RunOut handed the request to the OS. Wait for the notification to confirm delivery; actions are safe and never change inventory.",
      action: "Send a test notification",
      permissionGranted: "Notifications are enabled.",
      permissionDenied: "Notification permission is denied. Enable it in system settings.",
      permissionUnknown: "Notification permission has not been granted yet.",
      unsupported: "Notifications are unavailable on this platform.",
      channelReady: "Android channel is configured",
      channelMissing: "Android channel is unavailable",
      scheduled:
        "Test scheduled ({{identifier}}). Delivery still needs to be confirmed on the device.",
      failed: "Test scheduling failed: {{reason}}",
      lastStatus: "Last test status: {{status}}",
    },
  },

  tutorial: {
    title: "Quick tour",
    open: "How this works",
    close: "Close tutorial",
    progress: "Step {{current}} of {{total}}",
    next: "Next",
    back: "Back",
    skip: "Skip",
    done: "Done",
    steps: {
      focus: {
        title: "Track quantities by your schedule",
        body: "Start with how often and how much you use something. Due schedule items and urgent alerts appear right at the top of Runway.",
      },
      log: {
        title: "Check off or log real uses",
        body: "Mark scheduled items Done or tap to log any amount. Optionally predefine quantities on hand whenever you want run-out dates.",
      },
      learn: {
        title: "Schedules power your pace",
        body: "When an item has a schedule, RunOut knows its pace immediately. Unscheduled items learn from your logged history over time.",
      },
      reminders: {
        title: "Turn on reminders when you want nudges",
        body: "Schedule reminders per item or check upcoming alerts in Reminders. Everything stays local on your device.",
      },
    },
  },

  emptyStateComponent: {
    generic: {
      heading: "So empty... so sad",
      content: "No data found yet. Try clicking the button to refresh or reload the app.",
      button: "Let's try this again",
    },
  },

  errorScreen: {
    title: "Something went wrong!",
    friendlySubtitle:
      "RunOut hit an error it couldn't recover from. Resetting clears the in-memory state — your logged history stays on the device.",
    reset: "RESTART RUNOUT",
    traceTitle: "Error from %{name} stack",
  },

  ota: {
    heading: "System updates",
    status: {
      idle: "Ready to check",
      testing: "Testing connection…",
      checking: "Checking for updates…",
      downloading: "Downloading… {{percent}}%",
      connected: "Connected",
      upToDate: "Up to date",
      error: "Connection failed",
    },
    meta: {
      version: "VERSION",
      bundle: "BUNDLE",
      channel: "CHANNEL",
    },
    actions: {
      testConnection: "Test connection",
      testing: "Testing…",
      checkUpdates: "Check for updates",
      checking: "Checking…",
      downloading: "Downloading…",
    },
    alerts: {
      connectionFailed: "Connection failed",
      serverUnreachable: "Internet OK, but OTA server is unreachable.",
      noInternet: "No internet connection.",
      updateFailed: "Update failed",
    },
  },
}

export default en
export type Translations = typeof en
