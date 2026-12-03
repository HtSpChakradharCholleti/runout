import { View, type TextStyle, type ViewStyle } from "react-native"

import { RunwayGauge } from "@/components/RunwayGauge"
import { formatScheduleCadence } from "@/components/ScheduleEditor"
import { StatusPill } from "@/components/StatusPill"
import { Text } from "@/components/Text"
import { formatUnits, stockFraction } from "@/domain/runway"
import type { ConsumptionRoutine, Item, Runway } from "@/domain/types"
import { translate } from "@/i18n/translate"
import { useAppTheme } from "@/theme/context"
import { spacing } from "@/theme/spacing"
import { toneFor } from "@/utils/tones"

interface ItemRowProps {
  item: Item
  runway: Runway
  routine?: ConsumptionRoutine
  /** compact drops the gauge for dense list contexts */
  dense?: boolean
}

/**
 * The row body shared by the runway list and the shelf list.
 *
 * Schedule-based items lead with their scheduled pace and cadence; items that also
 * carry optional predefined stock lead with what is on the shelf plus the burn rate.
 */
export function ItemRow({ item, runway, routine, dense }: ItemRowProps) {
  const { theme } = useAppTheme()
  const tone = toneFor(runway.status, theme.colors)

  return (
    <View style={$row}>
      {/*
        The mark stays an emoji deliberately: it is the one icon the user chose, it
        is more specific than any category glyph (a razor emoji means "razor blades",
        a Bathroom glyph only narrows the shelf), and it renders identically on every
        device they own. Only the app's own chrome uses `Glyph`.
      */}
      <View style={[$mark, { backgroundColor: theme.colors.surfaceRaised }]}>
        <Text size="xl" style={$markGlyph}>
          {item.emoji}
        </Text>
      </View>

      <View style={$body}>
        <View style={$titleRow}>
          <Text
            preset="bold"
            size="sm"
            numberOfLines={1}
            style={[$title, { color: theme.colors.text }]}
          >
            {item.name}
          </Text>
          <StatusPill runway={runway} />
        </View>

        {!runway.hasPredefinedStock ? (
          runway.hasSchedule ? (
            <Text size="xs" numberOfLines={1} style={{ color: theme.colors.textDim }}>
              <Text preset="bold" size="xs" style={{ color: tone.color }}>
                {translate("runway:burnRate", {
                  rate: formatUnits(runway.scheduledBurnPerDay),
                  unit: item.unit,
                })}
              </Text>
              {routine ? ` · ${formatScheduleCadence(routine.frequency)}` : ""}
            </Text>
          ) : (
            <Text size="xs" numberOfLines={1} style={{ color: theme.colors.textDim }}>
              <Text preset="bold" size="xs" style={{ color: tone.color }}>
                {translate("runway:usesCount", { count: runway.useCount })}
              </Text>
              {runway.avgUseIntervalDays
                ? ` · ${translate("runway:typicalInterval", {
                    days: runway.avgUseIntervalDays,
                  })}`
                : ` · ${translate("runway:learningPattern")}`}
            </Text>
          )
        ) : (
          <Text size="xs" numberOfLines={1} style={{ color: theme.colors.textDim }}>
            <Text preset="bold" size="xs" style={{ color: tone.color }}>
              {runway.stock <= 0 ? translate("common:none") : formatUnits(runway.stock)}
            </Text>
            {` ${item.unit}`}
            {runway.burnPerDay > 0
              ? ` · ${translate("runway:burnRate", {
                  rate: formatUnits(runway.burnPerDay),
                  unit: item.unit,
                })}`
              : ` · ${translate("runway:noBurnInline")}`}
          </Text>
        )}

        {!dense && runway.hasPredefinedStock && item.packSize > 0 && (
          <RunwayGauge
            fraction={stockFraction(runway, item.packSize)}
            color={tone.color}
            height={8}
            style={$gauge}
          />
        )}
      </View>
    </View>
  )
}

const $row: ViewStyle = {
  flexDirection: "row",
  alignItems: "flex-start",
  gap: spacing.sm,
}

const $mark: ViewStyle = {
  width: 40,
  height: 40,
  borderRadius: 12,
  alignItems: "center",
  justifyContent: "center",
}

const $body: ViewStyle = {
  flex: 1,
  gap: 2,
}

const $titleRow: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "space-between",
  gap: spacing.xs,
}

/** keeps the emoji on the same baseline as the two-line body it sits beside */
const $markGlyph: TextStyle = {
  lineHeight: 28,
}

/** lets a long name truncate instead of pushing the status pill off-screen */
const $title: TextStyle = {
  flexShrink: 1,
}

const $gauge: ViewStyle = {
  marginTop: spacing.xs,
}
