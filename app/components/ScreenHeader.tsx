import { type ReactNode } from "react"
import { Platform, Pressable, View, type ViewStyle } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { Glyph } from "@/components/Glyph"
import { Text } from "@/components/Text"
import { useAppTheme } from "@/theme/context"
import { spacing } from "@/theme/spacing"

interface ScreenHeaderProps {
  title: string
  subtitle?: string
  /** renders a back chevron; omit for root screens */
  onBack?: () => void
  right?: ReactNode
  /** large display title, used on the two tab roots */
  display?: boolean
}

/**
 * A single header for every screen.
 *
 * Native stack headers are switched off app-wide: RunOut's headers carry a live
 * status subtitle ("2 need you"), which a platform header cannot render without
 * fighting the template's theming. This keeps one safe-area code path for iOS
 * and Android instead of two.
 */
export function ScreenHeader({ title, subtitle, onBack, right, display }: ScreenHeaderProps) {
  const { theme } = useAppTheme()
  const insets = useSafeAreaInsets()

  return (
    <View
      style={[
        $header,
        {
          paddingTop: insets.top + (Platform.OS === "ios" ? 8 : spacing.sm),
          backgroundColor: theme.colors.background,
        },
      ]}
    >
      <View style={$row}>
        <View style={$left}>
          {onBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              hitSlop={12}
              onPress={onBack}
              style={({ pressed }) => [
                $back,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <Glyph name="arrow-left" color={theme.colors.text} size={17} />
            </Pressable>
          ) : null}
        </View>

        <View style={$titles}>
          {/*
            `$titles` is flex:1 — the only shrinkable column in a row whose back
            button and trailing action are fixed-size. That is deliberate: when an
            item name runs long, the title is the thing that truncates (numberOfLines
            below) and the chrome around it stays whole.
          */}
          <Text
            preset="bold"
            size={display ? "xxl" : "lg"}
            numberOfLines={1}
            style={{ color: theme.colors.text }}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text size="xs" numberOfLines={1} style={{ color: theme.colors.textDim }}>
              {subtitle}
            </Text>
          ) : null}
        </View>

        <View style={$right}>{right}</View>
      </View>
    </View>
  )
}

/** Circular icon button used in headers and toolbars. */
export function HeaderButton({
  onPress,
  label,
  children,
  filled,
}: {
  onPress: () => void
  label: string
  children: ReactNode
  filled?: boolean
}) {
  const { theme } = useAppTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [
        $headerButton,
        {
          backgroundColor: filled ? theme.colors.tint : theme.colors.surface,
          borderColor: filled ? theme.colors.tint : theme.colors.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      {children}
    </Pressable>
  )
}

const $header: ViewStyle = {
  paddingHorizontal: spacing.md,
  paddingBottom: spacing.sm,
}

const $row: ViewStyle = {
  flexDirection: "row",
  alignItems: "flex-end",
  gap: spacing.sm,
}

const $left: ViewStyle = { width: 36, alignItems: "flex-start" }
const $right: ViewStyle = { minWidth: 36, alignItems: "flex-end" }
const $titles: ViewStyle = { flex: 1, gap: 2 }

const $back: ViewStyle = {
  width: 34,
  height: 34,
  borderRadius: 17,
  borderWidth: 1,
  alignItems: "center",
  justifyContent: "center",
}

const $headerButton: ViewStyle = {
  minWidth: 36,
  // capped so a long label ("Artikel bearbeiten" / "Editar artículo") grows the
  // pill to eat the title's space; past this the label truncates instead
  maxWidth: 112,
  height: 36,
  paddingHorizontal: spacing.sm,
  borderRadius: 18,
  borderWidth: 1,
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "center",
  gap: spacing.xxs,
}
