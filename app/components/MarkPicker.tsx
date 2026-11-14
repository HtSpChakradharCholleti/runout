import { Pressable, ScrollView, View, type TextStyle, type ViewStyle } from "react-native"

import type { Gly } from "@/domain/glyphs"
import { MARKS } from "@/domain/marks"
import { useAppTheme } from "@/theme/context"
import { spacing } from "@/theme/spacing"

import { Glyph } from "./Glyph"
import { Text } from "./Text"

interface MarkPickerProps {
  value: string
  onChange: (mark: string) => void
}

/**
 * Horizontal row of emoji choices.
 *
 * Emoji stay emoji here rather than becoming glyphs: this is the one place a
 * *person* picks a picture for their own item, and the set is deliberately more
 * specific than any category ("razor blades" narrows further than Bathroom does).
 * The app's own chrome uses `Glyph`; user-chosen marks are content, and they are
 * persisted, so an existing shelf keeps exactly the marks its owner chose.
 *
 * The selected mark fills with the tint so the current pick is obvious without
 * reading the row twice. Horizontal scroll rather than a wrapped grid because the
 * row sits inside a scrolling form — nested vertical scrolling is miserable, and
 * a wrapped grid would push every field below it off-screen.
 */
export function MarkPicker({ value, onChange }: MarkPickerProps) {
  const { theme } = useAppTheme()

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={$marks}>
      {MARKS.map((mark) => {
        const selected = mark === value
        return (
          <Pressable
            key={mark}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(mark)}
            style={({ pressed }) => [
              $mark,
              {
                backgroundColor: selected ? theme.colors.tint : theme.colors.surface,
                borderColor: selected ? theme.colors.tint : theme.colors.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Text size="md">{mark}</Text>
          </Pressable>
        )
      })}
    </ScrollView>
  )
}

/** Same control shape, driven by a list of {value, label} — categories, thresholds. */
export function ChoiceChips<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: T; label: string; glyph?: Gly }>
  value: T
  onChange: (value: T) => void
}) {
  const { theme } = useAppTheme()

  return (
    <View style={$chips}>
      {options.map((option) => {
        const selected = option.value === value
        const tint = selected ? theme.colors.onTint : theme.colors.textDim
        return (
          <Pressable
            key={String(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              $chip,
              {
                backgroundColor: selected ? theme.colors.tint : theme.colors.surface,
                borderColor: selected ? theme.colors.tint : theme.colors.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            {option.glyph ? <Glyph name={option.glyph} color={tint} size={15} /> : null}
            <Text size="xs" weight="medium" numberOfLines={1} style={{ color: tint }}>
              {option.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const $marks: ViewStyle = { gap: spacing.xs, paddingVertical: 2 }

const $mark: ViewStyle = {
  width: 44,
  height: 44,
  borderRadius: 12,
  borderWidth: 1,
  alignItems: "center",
  justifyContent: "center",
}

const $chips: ViewStyle = {
  flexDirection: "row",
  flexWrap: "wrap",
  gap: spacing.xs,
}

/** glyph and label share a line; the chip hugs them rather than filling a row */
const $chip: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  gap: spacing.xxs,
  paddingHorizontal: spacing.sm,
  paddingVertical: spacing.xs,
  borderRadius: 999,
  borderWidth: 1,
}
