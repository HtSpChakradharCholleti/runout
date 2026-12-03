import { View, type TextStyle, type ViewStyle } from "react-native"

import { Text } from "@/components/Text"
import { formatRunway } from "@/domain/runway"
import type { Runway } from "@/domain/types"
import { translate } from "@/i18n/translate"
import { useAppTheme } from "@/theme/context"
import { spacing } from "@/theme/spacing"
import { toneFor } from "@/utils/tones"

interface StatusPillProps {
  runway: Runway
  /** "solid" fills with the status color; "soft" tints a pale background */
  variant?: "soft" | "solid" | "outline"
}

/**
 * The runway readout: a short phrase in the color that matches its urgency.
 *
 * Copy rules are strict here because this string is what people actually act on.
 * "gone" and "today" are absolute; everything else is a projection, and the
 * wording says so. We never show a decimal day count — "4.2 days" implies a
 * precision the burn rate does not have.
 *
 * The pill wraps a single line and truncates rather than wrapping, because it sits
 * on a row with the item name and a longer copy is the thing that used to spill
 * past its own rounded background. Every phrase below is also short enough to
 * survive a non-English locale and a large text size without reaching the ellipsis.
 */
export function StatusPill({ runway, variant = "soft" }: StatusPillProps) {
  const { theme } = useAppTheme()
  const tone = toneFor(runway.status, theme.colors)

  const copy =
    runway.status === "gone"
      ? translate("runway:goneToday")
      : runway.status === "unknown"
        ? runway.isWarmingUp
          ? translate("runway:learning")
          : translate("runway:steady")
        : !runway.hasPredefinedStock && runway.hasSchedule
          ? translate("runway:scheduled")
          : runway.isWarmingUp
            ? `${formatRunway(runway.daysLeft)} · ${translate("runway:estimated")}`
            : formatRunway(runway.daysLeft)

  return (
    <View
      style={[
        $pill,
        variant === "soft" && { backgroundColor: tone.soft },
        variant === "solid" && { backgroundColor: tone.color },
        variant === "outline" && { borderColor: tone.color },
      ]}
    >
      <Text
        size="xxs"
        weight="bold"
        numberOfLines={1}
        style={[$copy, { color: variant === "solid" ? theme.colors.onTint : tone.color }]}
      >
        {copy}
      </Text>
    </View>
  )
}

const $pill: ViewStyle = {
  paddingHorizontal: spacing.xs,
  paddingVertical: 3,
  borderRadius: 999,
  borderWidth: 0,
  alignSelf: "flex-start",
  // long copy truncates inside the pill instead of overflowing past its edge
  maxWidth: 148,
}

const $copy: TextStyle = {
  // without this the text can be measured wider than the pill's content box and
  // the tail renders outside the background
  flexShrink: 1,
}
