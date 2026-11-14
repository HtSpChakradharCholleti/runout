import { View, type ViewStyle } from "react-native"

import { Text } from "@/components/Text"
import type { DayBucket } from "@/domain/types"
import { useAppTheme } from "@/theme/context"

interface UsageSparklineProps {
  buckets: DayBucket[]
  /** bar color; peak bar uses `color` and the rest use `color` at lower opacity */
  color: string
  height?: number
  /** hide the axis row (used in tight card layouts) */
  dense?: boolean
}

/**
 * Thirty days of usage as a column chart.
 *
 * Rendered with Views rather than an SVG library for two reasons: the template
 * ships no SVG dependency, and a dozen tiny Views is genuinely cheaper to lay
 * out than a path. The result reads like the sparkline strip on a revenue
 * dashboard — which is the vibe we're after for "your consumption".
 *
 * The peak bar is emphasised and the rest are dimmed, so the shape of the habit
 * (weekday grind vs weekend off) is legible at a glance.
 */
export function UsageSparkline({ buckets, color, height = 46, dense }: UsageSparklineProps) {
  const { theme } = useAppTheme()

  const peak = Math.max(1, ...buckets.map((b) => b.units))
  const total = buckets.reduce((sum, b) => sum + b.units, 0)

  if (total === 0) {
    return (
      <View style={[$empty, { height }]}>
        <Text size="xs" style={{ color: theme.colors.textFaint }}>
          No uses in the last 30 days
        </Text>
      </View>
    )
  }

  return (
    <View>
      <View style={[$row, { height }]}>
        {buckets.map((b) => {
          const isPeak = b.units === peak && b.units > 0
          const ratio = b.units / peak
          // the peak bar is full opacity, other days are dimmed, and an empty day
          // stays faintly visible so the gaps in the habit are readable too
          const $tier = b.units === 0 ? $barEmpty : isPeak ? undefined : $barDim
          return (
            <View key={b.at} style={$column}>
              <View
                style={[
                  $bar,
                  $tier,
                  { height: Math.max(2, ratio * (height - 2)), backgroundColor: color },
                ]}
              />
            </View>
          )
        })}
      </View>
      {!dense && (
        <View style={$axis}>
          <Text size="xxs" style={{ color: theme.colors.textFaint }}>
            30d ago
          </Text>
          <Text size="xxs" weight="medium" style={{ color }}>
            peak {peak}/day
          </Text>
          <Text size="xxs" style={{ color: theme.colors.textFaint }}>
            today
          </Text>
        </View>
      )}
    </View>
  )
}

const $row: ViewStyle = {
  flexDirection: "row",
  alignItems: "flex-end",
  gap: 2,
  width: "100%",
}

const $column: ViewStyle = {
  flex: 1,
  justifyContent: "flex-end",
  height: "100%",
}

const $bar: ViewStyle = {
  width: "100%",
  borderRadius: 2,
}

const $barDim: ViewStyle = { opacity: 0.42 }

const $barEmpty: ViewStyle = { opacity: 0.12 }

const $axis: ViewStyle = {
  flexDirection: "row",
  justifyContent: "space-between",
  marginTop: 4,
}

const $empty: ViewStyle = {
  alignItems: "center",
  justifyContent: "center",
  borderTopWidth: 1,
  borderTopColor: "transparent",
}
