import { useEffect } from "react"
import { View, type ViewStyle } from "react-native"
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withClamp,
  withTiming,
} from "react-native-reanimated"

import { useAppTheme } from "@/theme/context"
import { spacing } from "@/theme/spacing"

interface RunwayGaugeProps {
  /** 0..1 — fraction of a full pack currently on the shelf */
  fraction: number
  /** fill color */
  color: string
  /** show the threshold tick that marks the warning level */
  threshold?: number
  /** renders the two-row "shelf" variant used on cards */
  segments?: number
  height?: number
  style?: ViewStyle
}

/**
 * The depletion bar — RunOut's central visual.
 *
 * Deliberately a *shelf of segments* rather than a smooth progress bar. A smooth
 * bar invites "it's 60%, I'm fine" glances; discrete segments make the last one
 * or two visually obvious, which is the whole point of the app.
 *
 * The threshold tick is drawn where the item's own warning level sits, so a
 * slow-moving filter and a fast-moving one are not judged by the same tick.
 */
export function RunwayGauge({
  fraction,
  color,
  threshold,
  segments = 10,
  height = 10,
  style,
}: RunwayGaugeProps) {
  const { theme } = useAppTheme()
  const gap = 2

  return (
    <View style={[$track, { height, gap }, style]}>
      {Array.from({ length: segments }).map((_, i) => {
        // segment i covers the fraction band [i/segments, (i+1)/segments)
        const lit = fraction * segments > i
        const partial = lit && fraction * segments - i < 1
        const crossed =
          threshold !== undefined && threshold > 0 && i / segments < threshold && fraction > 0
        return (
          <Segment
            key={i}
            index={i}
            lit={lit}
            partial={partial}
            partialAmount={partial ? fraction * segments - i : lit ? 1 : 0}
            color={color}
            empty={theme.colors.surfaceRaised}
            warnOutline={crossed && !lit}
            height={height}
            radius={Math.min(3, height / 2)}
          />
        )
      })}
    </View>
  )
}

/**
 * A single segment.
 *
 * The leading segment is allowed to render partially — otherwise a 3.4-unit
 * item always reads as a hard 3/10 and the eye loses the remainder, which is
 * exactly the part that matters when you are near the end.
 */
function Segment({
  lit,
  partial,
  partialAmount,
  color,
  empty,
  warnOutline,
  height,
  radius,
}: {
  index: number
  lit: boolean
  partial: boolean
  partialAmount: number
  color: string
  empty: string
  warnOutline: boolean
  height: number
  radius: number
}) {
  const width = useSharedValue(lit ? (partial ? partialAmount : 1) : 0)

  useEffect(() => {
    width.value = withClamp(
      { min: 0, max: 1 },
      withTiming(lit ? (partial ? partialAmount : 1) : 0, { duration: 260 }),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lit, partial, partialAmount])

  const animated = useAnimatedStyle(() => ({ width: `${width.value * 100}%` }))

  // A segment that the burn has run past but never filled reads as an outlined
  // ghost — the "you are below your own warning line" cue. A segment that was
  // once full and is now empty is just empty, so it stays solid track colour.
  const ghost = warnOutline && !lit

  return (
    <View
      style={[
        $segment,
        { height, borderRadius: radius },
        ghost ? $ghost : { backgroundColor: empty },
        { borderColor: color },
      ]}
    >
      {lit ? (
        <Animated.View
          style={[animated, $fill, { backgroundColor: color, borderRadius: radius }]}
        />
      ) : null}
    </View>
  )
}

const $track: ViewStyle = {
  flexDirection: "row",
  width: "100%",
}

const $segment: ViewStyle = {
  flex: 1,
  overflow: "hidden",
}

/** the outlined, dimmed look of a segment the burn has run past */
const $ghost: ViewStyle = {
  borderWidth: 1,
  opacity: 0.35,
}

const $fill: ViewStyle = {
  position: "absolute",
  left: 0,
  top: 0,
  bottom: 0,
}

export const $gaugeMargin = { marginTop: spacing.xs }
