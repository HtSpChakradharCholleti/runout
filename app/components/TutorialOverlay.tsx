import { useEffect, useMemo, useState } from "react"
import { Modal, Pressable, View, type TextStyle, type ViewStyle } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { useTutorial } from "@/context/TutorialContext"
import type { Gly } from "@/domain/glyphs"
import { translate } from "@/i18n/translate"
import { useAppTheme } from "@/theme/context"
import { spacing } from "@/theme/spacing"

import { Glyph } from "./Glyph"
import { Text } from "./Text"

interface TutorialStep {
  glyph: Gly
  titleTx:
    | "tutorial:steps.focus.title"
    | "tutorial:steps.log.title"
    | "tutorial:steps.learn.title"
    | "tutorial:steps.reminders.title"
  bodyTx:
    | "tutorial:steps.focus.body"
    | "tutorial:steps.log.body"
    | "tutorial:steps.learn.body"
    | "tutorial:steps.reminders.body"
}

const STEPS: TutorialStep[] = [
  {
    glyph: "gauge",
    titleTx: "tutorial:steps.focus.title",
    bodyTx: "tutorial:steps.focus.body",
  },
  {
    glyph: "plus-circle-outline",
    titleTx: "tutorial:steps.log.title",
    bodyTx: "tutorial:steps.log.body",
  },
  {
    glyph: "chart-line",
    titleTx: "tutorial:steps.learn.title",
    bodyTx: "tutorial:steps.learn.body",
  },
  {
    glyph: "bell-outline",
    titleTx: "tutorial:steps.reminders.title",
    bodyTx: "tutorial:steps.reminders.body",
  },
]

export function TutorialOverlay() {
  const insets = useSafeAreaInsets()
  const { theme } = useAppTheme()
  const { visible, closeTutorial, skipTutorial, completeTutorial } = useTutorial()

  const [stepIndex, setStepIndex] = useState(0)

  useEffect(() => {
    if (visible) setStepIndex(0)
  }, [visible])

  const step = STEPS[stepIndex]
  const isLastStep = stepIndex === STEPS.length - 1

  const progressLabel = useMemo(
    () => translate("tutorial:progress", { current: stepIndex + 1, total: STEPS.length }),
    [stepIndex],
  )

  return (
    <Modal animationType="fade" transparent visible={visible} onRequestClose={closeTutorial}>
      <View
        style={[
          $backdrop,
          {
            backgroundColor: theme.colors.palette.overlay50,
            paddingTop: insets.top + spacing.lg,
            paddingBottom: insets.bottom + spacing.lg,
          },
        ]}
      >
        <View
          style={[
            $card,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={translate("tutorial:close")}
            onPress={skipTutorial}
            style={({ pressed }) => [{ opacity: pressed ? 0.65 : 1 }, $close]}
          >
            <Glyph name="close" color={theme.colors.textDim} size={20} />
          </Pressable>

          <View style={[$glyphWrap, { backgroundColor: theme.colors.surfaceRaised }]}>
            <Glyph name={step.glyph} color={theme.colors.tint} size={30} />
          </View>

          <Text preset="bold" size="xl" style={{ color: theme.colors.text }}>
            {translate("tutorial:title")}
          </Text>

          <Text size="xs" style={{ color: theme.colors.textFaint }}>
            {progressLabel}
          </Text>

          <Text preset="bold" size="md" style={[$stepTitle, { color: theme.colors.text }]}>
            {translate(step.titleTx)}
          </Text>

          <Text size="sm" style={[$stepBody, { color: theme.colors.textDim }]}>
            {translate(step.bodyTx)}
          </Text>

          <View style={$dots}>
            {STEPS.map((_item, i) => (
              <View
                key={i}
                style={[
                  $dot,
                  {
                    backgroundColor: i === stepIndex ? theme.colors.tint : theme.colors.separator,
                    transform: [{ scaleX: i === stepIndex ? 1.8 : 1 }],
                  },
                ]}
              />
            ))}
          </View>

          <View style={$actions}>
            {stepIndex > 0 ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setStepIndex((s) => Math.max(0, s - 1))}
                style={({ pressed }) => [
                  $button,
                  {
                    backgroundColor: theme.colors.surfaceRaised,
                    borderColor: theme.colors.border,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <Text preset="bold" size="xs" style={{ color: theme.colors.text }}>
                  {translate("tutorial:back")}
                </Text>
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                onPress={skipTutorial}
                style={({ pressed }) => [
                  $button,
                  {
                    backgroundColor: theme.colors.surfaceRaised,
                    borderColor: theme.colors.border,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <Text preset="bold" size="xs" style={{ color: theme.colors.textDim }}>
                  {translate("tutorial:skip")}
                </Text>
              </Pressable>
            )}

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                if (isLastStep) {
                  completeTutorial()
                } else {
                  setStepIndex((s) => Math.min(STEPS.length - 1, s + 1))
                }
              }}
              style={({ pressed }) => [
                $button,
                {
                  backgroundColor: theme.colors.tint,
                  borderColor: theme.colors.tint,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Text preset="bold" size="xs" style={{ color: theme.colors.onTint }}>
                {isLastStep ? translate("tutorial:done") : translate("tutorial:next")}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  )
}

const $backdrop: ViewStyle = {
  flex: 1,
  paddingHorizontal: spacing.md,
  justifyContent: "center",
}

const $card: ViewStyle = {
  borderRadius: 20,
  borderWidth: 1,
  paddingHorizontal: spacing.lg,
  paddingTop: spacing.xl,
  paddingBottom: spacing.lg,
  gap: spacing.xs,
}

const $close: ViewStyle = {
  alignSelf: "flex-end",
  width: 34,
  height: 34,
  borderRadius: 17,
  alignItems: "center",
  justifyContent: "center",
}

const $glyphWrap: ViewStyle = {
  width: 64,
  height: 64,
  borderRadius: 32,
  alignItems: "center",
  justifyContent: "center",
  marginBottom: spacing.xxs,
}

const $stepTitle: TextStyle = {
  marginTop: spacing.sm,
}

const $stepBody: TextStyle = {
  lineHeight: 24,
}

const $dots: ViewStyle = {
  flexDirection: "row",
  gap: spacing.xs,
  marginTop: spacing.sm,
  marginBottom: spacing.sm,
}

const $dot: ViewStyle = {
  width: 8,
  height: 8,
  borderRadius: 999,
}

const $actions: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "space-between",
  gap: spacing.sm,
}

const $button: ViewStyle = {
  flex: 1,
  minHeight: 44,
  borderRadius: 12,
  borderWidth: 1,
  alignItems: "center",
  justifyContent: "center",
}
