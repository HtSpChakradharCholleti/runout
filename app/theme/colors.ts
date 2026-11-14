/**
 * RunOut palette — light.
 *
 * Cool "paper" neutrals so the runway signal colors (green/amber/red) read as
 * data rather than decoration. The neutral scale is deliberately inverted in
 * colorsDark.ts, which is what lets `background`/`text` flip automatically.
 */
const palette = {
  neutral100: "#FFFFFF",
  neutral200: "#F1F3F5",
  neutral300: "#DDE1E6",
  neutral400: "#C2C8D0",
  neutral500: "#8C94A0",
  neutral600: "#5C6470",
  neutral700: "#3A4048",
  neutral800: "#1B1F24",
  neutral900: "#0C0E11",

  // signal: brand blue — healthy runway, primary actions
  primary100: "#E3ECFE",
  primary200: "#C7D8FD",
  primary300: "#9BBAFB",
  primary400: "#5F90F8",
  primary500: "#2B6CF6",
  primary600: "#1E54C8",

  // ink: deep blue-grey — default button fill, secondary emphasis
  secondary100: "#E7EBF1",
  secondary200: "#C9D1DD",
  secondary300: "#9EAABF",
  secondary400: "#5C6B85",
  secondary500: "#22304A",

  // amber: warm accent — "you should notice this"
  accent100: "#FDF0DA",
  accent200: "#FAE0B4",
  accent300: "#F6CC82",
  accent400: "#F2B84F",
  accent500: "#E8A020",

  angry100: "#FBE3E3",
  angry500: "#D64545",

  // runway signal colors, resolved per theme
  runwayOk100: "#DFF3E8",
  runwayOk500: "#2F9E68",
  runwayLow100: "#FCEFD8",
  runwayLow500: "#D98A12",
  runwayGone100: "#FBE3E3",
  runwayGone500: "#D64545",

  overlay20: "rgba(12, 14, 17, 0.2)",
  overlay50: "rgba(12, 14, 17, 0.5)",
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
  surface: palette.neutral100,
  /**
   * A fill one step above `surface`, for wells nested inside a card.
   */
  surfaceRaised: palette.neutral200,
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
