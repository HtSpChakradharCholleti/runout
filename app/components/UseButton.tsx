import { useEffect, useState } from "react"
import { Pressable, View, type ViewStyle } from "react-native"
import * as Haptics from "expo-haptics"

import type { Gly } from "@/domain/glyphs"
import { formatUnits, round2, singularizeUnit } from "@/domain/runway"
import { translate } from "@/i18n/translate"
import { useAppTheme } from "@/theme/context"
import { spacing } from "@/theme/spacing"

import { Glyph } from "./Glyph"
import { Text } from "./Text"

interface UseButtonProps {
  /** the item's name, for the screen-reader label the visible copy omits */
  name: string
  /** the item's unit, plural, e.g. "cups" — the button reads "I used 1 cup" */
  unit: string
  /** default quantity to log — matches the item's schedule when one exists */
  defaultAmount?: number
  onPress: (amount: number) => void
  /** disables input while the item is being created or saved */
  disabled?: boolean
  /** item is already at zero — button stays usable, but reads as a correction */
  depleted?: boolean
}

/**
 * The most-tapped control in RunOut.
 *
 * A big button logs the selected amount; a stepper changes that amount first.
 * That two-control layout is deliberate. The obvious alternative — long-press to
 * rapid-fire uses — sounds clever and fails in practice: it conflicts with
 * scrolling, gives no way to back out mid-gesture, and buries the fact that a
 * multi-unit entry is being written. With a stepper, what will be logged is on
 * screen before anything is committed.
 *
 * The stepper resets to `defaultAmount` (the scheduled quantity, or 1) after
 * each commit, so a one-off larger tap never quietly sticks.
 */
export function UseButton({
  name,
  unit,
  defaultAmount = 1,
  onPress,
  disabled,
  depleted,
}: UseButtonProps) {
  const { theme } = useAppTheme()
  const baseAmount = defaultAmount > 0 ? round2(defaultAmount) : 1
  const [amount, setAmount] = useState(baseAmount)

  useEffect(() => {
    setAmount(baseAmount)
  }, [baseAmount])

  const accent = depleted ? theme.colors.runwayGone : theme.colors.tint
  const stepSize = baseAmount < 1 ? baseAmount : 1
  const minAmount = stepSize

  const bump = (delta: number) =>
    setAmount((n) => round2(Math.min(20, Math.max(minAmount, n + delta * stepSize))))

  const log = () => {
    if (disabled) return
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
    onPress(amount)
    setAmount(baseAmount)
  }

  const singular = amount === 1
  const displayUnit = singular ? singularizeUnit(unit) : unit
  const displayAmount = formatUnits(amount)

  return (
    <View style={$wrap}>
      <View style={$stepper}>
        <StepperButton
          glyph="minus"
          disabled={disabled || amount <= minAmount}
          onPress={() => bump(-1)}
        />
        <View style={$amountReadout}>
          <Text preset="bold" size="sm" style={{ color: theme.colors.text }}>
            {displayAmount}
          </Text>
          <Text size="xxs" style={{ color: theme.colors.textFaint }}>
            {displayUnit}
          </Text>
        </View>
        <StepperButton glyph="plus" disabled={disabled || amount >= 20} onPress={() => bump(1)} />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={translate("runway:logNUsed", {
          count: amount,
          unit: displayUnit,
          name,
        })}
        disabled={disabled}
        onPress={log}
        style={({ pressed }) => [
          $button,
          {
            backgroundColor: disabled ? theme.colors.surfaceRaised : accent,
            opacity: pressed ? 0.88 : 1,
          },
        ]}
      >
        <Text
          preset="bold"
          size="lg"
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{ color: disabled ? theme.colors.textFaint : theme.colors.onTint }}
        >
          {depleted
            ? translate("runway:logDepleted", {
                count: amount,
                unit: displayUnit,
              })
            : translate("runway:logMain", {
                count: amount,
                unit: displayUnit,
              })}
        </Text>
      </Pressable>
    </View>
  )
}

/**
 * The stepper's +/- are glyphs, not characters: a text "+" drifts within the circle
 * as the system font scales, and the two glyphs match every other icon in the app.
 * The label moves to accessibilityLabel, where it names the action rather than the
 * character.
 */
function StepperButton({
  glyph,
  onPress,
  disabled,
}: {
  glyph: Gly
  onPress: () => void
  disabled?: boolean
}) {
  const { theme } = useAppTheme()
  return (
    <Pressable
      accessibilityRole="adjustable"
      accessibilityLabel={
        glyph === "minus" ? translate("runway:decreaseAmount") : translate("runway:increaseAmount")
      }
      accessibilityState={{ disabled: !!disabled }}
      hitSlop={8}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        $stepperButton,
        {
          borderColor: theme.colors.border,
          backgroundColor: theme.colors.surface,
          opacity: disabled ? 0.35 : pressed ? 0.7 : 1,
        },
      ]}
    >
      <Glyph name={glyph} color={theme.colors.text} size={18} />
    </Pressable>
  )
}

const $wrap: ViewStyle = { gap: spacing.sm }

const $stepper: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "center",
  gap: spacing.md,
}

const $stepperButton: ViewStyle = {
  width: 40,
  height: 40,
  borderRadius: 20,
  borderWidth: 1,
  alignItems: "center",
  justifyContent: "center",
}

const $amountReadout: ViewStyle = {
  minWidth: 64,
  alignItems: "center",
}

const $button: ViewStyle = {
  alignItems: "center",
  justifyContent: "center",
  paddingVertical: spacing.md,
  borderRadius: 16,
  minHeight: 60,
}
