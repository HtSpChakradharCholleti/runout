import { View, type StyleProp, type TextStyle, type ViewStyle } from "react-native"

import type { EmptySubject } from "@/domain/glyphs"
import { EMPTY_STATE_GLYPH } from "@/domain/glyphs"
import { translate } from "@/i18n/translate"
import { useAppTheme } from "@/theme/context"
import { spacing } from "@/theme/spacing"

import { Button } from "./Button"
import { Glyph } from "./Glyph"
import { Text } from "./Text"

interface EmptyStateProps {
  style?: StyleProp<ViewStyle>
  /**
   * An empty shelf, an empty history and an empty schedule are three different
   * situations with three different next actions, so they are not drawn alike.
   */
  subject?: EmptySubject
  heading?: string
  content?: string
  button?: string
  buttonOnPress?: () => void
}

/**
 * A component to use when there is no data to display, pointing at the one action
 * that would fill it.
 *
 * The picture is a themed glyph rather than a bitmap: it takes `textFaint`, so it
 * holds the right contrast in either palette with no tint override to maintain,
 * and a screen can pick which empty it is showing.
 */
export function EmptyState({
  style: $containerStyleOverride,
  subject = "items",
  heading = translate("emptyStateComponent:generic.heading"),
  content = translate("emptyStateComponent:generic.content"),
  button = translate("emptyStateComponent:generic.button"),
  buttonOnPress,
}: EmptyStateProps) {
  const { theme } = useAppTheme()

  return (
    <View style={[$container, $containerStyleOverride]}>
      <Glyph
        name={EMPTY_STATE_GLYPH[subject]}
        color={theme.colors.textFaint}
        size={46}
        style={$glyph}
      />
      <Text preset="subheading" text={heading} style={[$centered, { color: theme.colors.text }]} />
      <Text text={content} style={[$centered, { color: theme.colors.textDim }]} />
      <Button onPress={buttonOnPress} text={button} style={$button} />
    </View>
  )
}

const $container: ViewStyle = {
  alignItems: "center",
  gap: spacing.xs,
}

const $glyph: TextStyle = { marginBottom: spacing.xs }

/**
 * Centred and inset, because an empty-state sentence that runs edge to edge at
 * display width reads as a wall rather than an invitation.
 */
const $centered: TextStyle = {
  textAlign: "center",
  paddingHorizontal: spacing.lg,
}

const $button: ViewStyle = {
  alignSelf: "center",
  marginTop: spacing.md,
}
