/**
 * RunOut palette — dark.
 *
 * The neutral scale is mirrored relative to colors.ts, which is what makes
 * `text`, `background`, `border` and friends flip without touching components.
 *
 * The mirror is deliberately *not* relied on for elevation: in dark mode a card
 * must be LIGHTER than its background, not darker, so `surface*` tokens carry
 * explicit values here instead of pointing at a mirrored neutral.
 */
const palette = {
  neutral100: "#0C0E11",
  neutral200: "#1B1F24",
  neutral300: "#3A4048",
  neutral400: "#5C6470",
  neutral500: "#8C94A0",
  neutral600: "#C2C8D0",
  neutral700: "#DDE1E6",
  neutral800: "#F1F3F5",
  neutral900: "#FFFFFF",

  // signal: brand blue — lifted so it survives a dark ground
  primary100: "#12233F",
  primary200: "#1B3764",
  primary300: "#274F92",
  primary400: "#3D76F0",
  primary500: "#6E9CFB",
  primary600: "#A8C2FD",

  // ink: in dark mode the "ink" fill becomes light-on-dark emphasis
  secondary100: "#171C25",
  secondary200: "#242C3A",
  secondary300: "#3A465C",
  secondary400: "#7E8CA6",
  secondary500: "#DCE3EE",

  // amber
  accent100: "#3A2C12",
  accent200: "#55401A",
  accent300: "#7D5E24",
  accent400: "#D99B2B",
  accent500: "#F3BC5C",

  angry100: "#3B1A1A",
  angry500: "#F07C7C",

  // runway signal colors, lifted for contrast against a dark ground
  runwayOk100: "#14301F",
  runwayOk500: "#54C98D",
  runwayLow100: "#33260D",
  runwayLow500: "#F0B840",
  runwayGone100: "#3A1717",
  runwayGone500: "#F0706B",

  // explicit elevation — lighter than `background` (#1B1F24) when raised
  surfaceCard: "#252B33",
  surfaceWell: "#15181D",

  overlay20: "rgba(0, 0, 0, 0.2)",
  overlay50: "rgba(0, 0, 0, 0.5)",
} as const

export const colors = {
  /**
   * The palette is available to use, but prefer using the name.
   * This is only included for rare, one-off cases. Try to use
   * semantic names as much as possible.
   */
  palette,
  /**
   * A helper for making something see-thru.
   */
  transparent: "rgba(0, 0, 0, 0)",
  /**
   * The default text color in many components.
   */
  text: palette.neutral800,
  /**
   * Secondary text information.
   */
  textDim: palette.neutral600,
  /**
   * Faintest legible text — captions, axis labels, "30 days ago".
   */
  textFaint: palette.neutral500,
  /**
   * The default color of the screen background.
   */
  background: palette.neutral200,
  /**
   * Elevated fill for cards and sheets — sits above `background`.
   */
  surface: palette.surfaceCard,
  /**
   * A fill one step above `surface`, for wells nested inside a card.
   */
  surfaceRaised: palette.surfaceWell,
  /**
   * The default border color.
   */
  border: palette.neutral400,
  /**
   * The main tinting color.
   */
  tint: palette.primary500,
  /**
   * The inactive tinting color.
   */
  tintInactive: palette.neutral300,
  /**
   * A subtle color used for lines.
   */
  separator: palette.neutral300,
  /**
   * Error messages.
   */
  error: palette.angry500,
  /**
   * Error background.
   */
  errorBackground: palette.angry100,
  /**
   * Runway signal colors. These are the app's actual vocabulary —
   * every gauge, chip, and badge resolves through `runwayColor()`.
   */
  runwayOk: palette.runwayOk500,
  runwayOkSoft: palette.runwayOk100,
  runwayLow: palette.runwayLow500,
  runwayLowSoft: palette.runwayLow100,
  runwayGone: palette.runwayGone500,
  runwayGoneSoft: palette.runwayGone100,
  runwayUnknown: palette.neutral500,
  runwayUnknownSoft: palette.neutral300,
  /**
   * Text drawn on top of a solid `tint`/`secondary500` fill.
   */
  onTint: palette.neutral100,
} as const
