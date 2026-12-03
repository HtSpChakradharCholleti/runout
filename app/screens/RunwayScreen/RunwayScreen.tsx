import { useMemo } from "react"
import { Pressable, View, type TextStyle, type ViewStyle } from "react-native"
import * as Haptics from "expo-haptics"
import { useNavigation } from "@react-navigation/native"

import { EmptyState } from "@/components/EmptyState"
import { Glyph } from "@/components/Glyph"
import { ItemRow } from "@/components/ItemRow"
import { Screen } from "@/components/Screen"
import { HeaderButton, ScreenHeader } from "@/components/ScreenHeader"
import { Text } from "@/components/Text"
import { useRunout } from "@/context/RunoutContext"
import { useTutorial } from "@/context/TutorialContext"
import { BELL_GLYPH } from "@/domain/glyphs"
import { formatUnits, singularizeUnit } from "@/domain/runway"
import type {
  ConsumptionRoutine,
  Item,
  RoutineOccurrence,
  Runway,
  RunwayStatus,
} from "@/domain/types"
import type { TxKeyPath } from "@/i18n"
import { translate } from "@/i18n/translate"
import type { MainTabScreenProps } from "@/navigators/navigationTypes"
import { useAppTheme } from "@/theme/context"
import { spacing } from "@/theme/spacing"
import { formatClock } from "@/utils/formatRelative"

/**
 * The urgent view — RunOut's front door.
 *
 * Ordered by consequence rather than alphabetically: what is already gone, then
 * what is close, then everything else. Nobody scans this list top to bottom; they
 * read the first two groups and close the app, so only those carry a quick-log
 * control and the rest is a count you can ignore.
 */

/** Sections render in this order; an empty section is skipped unless it has copy. */
const SECTIONS: Array<{
  status: RunwayStatus
  label: TxKeyPath
  /** shown when the section has no items — only the two "good news" bands have it */
  empty?: TxKeyPath
}> = [
  { status: "gone", label: "runway:sections.gone", empty: "runway:emptySection.gone" },
  { status: "low", label: "runway:sections.low", empty: "runway:emptySection.low" },
  { status: "ok", label: "runway:sections.steady" },
  { status: "unknown", label: "runway:sections.learning" },
]

/**
 * Names the `_one`/`_other` variants rather than passing the base key with `count`
 * and letting i18next pick the plural.
 *
 * i18next would resolve it correctly, but the key-coverage test in
 * test/i18n.test.ts greps for the literal string handed to `translate` and checks
 * it against the leaf keys of `en.ts` — and the base key `runway:greeting.urgent`
 * is not itself a leaf, so it would be reported as a missing translation.
 *
 * The zero case gets its own sentence, which reads better than i18next's `_other`
 * form would: "0 things need you" is technically correct and still annoying.
 */
function urgentSubtitle(count: number): string {
  if (count === 0) return translate("runway:greeting.clear")
  if (count === 1) return translate("runway:greeting.urgent_one", { count })
  return translate("runway:greeting.urgent_other", { count })
}

interface RunwayScreenProps extends MainTabScreenProps<"Runway"> {}

export function RunwayScreen(_props: RunwayScreenProps) {
  const { theme } = useAppTheme()
  const navigation = useNavigation<MainTabScreenProps<"Runway">["navigation"]>()
  const {
    runways,
    items,
    occurrences,
    now,
    itemFor,
    routineFor,
    logUse,
    completeOccurrence,
    skipOccurrence,
    loadStarterKit,
  } = useRunout()
  const { openTutorial } = useTutorial()

  const dueOccurrences = useMemo(() => {
    return occurrences
      .filter((occurrence) => {
        if (occurrence.status !== "pending") return false
        const item = itemFor(occurrence.itemId)
        if (!item || item.archivedAt) return false
        const dueAt = occurrence.snoozedUntil ?? occurrence.scheduledAt
        return dueAt <= now
      })
      .sort((a, b) => a.scheduledAt - b.scheduledAt)
  }, [occurrences, itemFor, now])

  const urgentCount = useMemo(
    () => runways.filter((r) => r.status === "gone" || r.status === "low").length,
    [runways],
  )

  const byStatus = useMemo(() => {
    const map = new Map<RunwayStatus, Runway[]>()
    for (const r of runways) {
      const bucket = map.get(r.status)
      if (bucket) bucket.push(r)
      else map.set(r.status, [r])
    }
    return map
  }, [runways])

  const openItem = (itemId: string) => navigation.navigate("ItemDetail", { itemId })

  // A shelf with nothing on it is a different screen — rendering four empty
  // sections at someone who has not tracked anything is a wall of apologies.
  if (items.length === 0) {
    return (
      <Screen preset="scroll" safeAreaEdges={[]}>
        <ScreenHeader
          display
          title={translate("runway:title")}
          right={
            <HeaderButton
              label={translate("reminders:title")}
              onPress={() => navigation.navigate("Reminders")}
            >
              <Glyph name={BELL_GLYPH} color={theme.colors.textDim} size={18} />
            </HeaderButton>
          }
        />
        <EmptyState
          subject="items"
          style={$firstRun}
          heading={translate("runway:greeting.empty")}
          content={translate("runway:greeting.emptyBody")}
          button={translate("runway:greeting.firstAction")}
          buttonOnPress={() => navigation.navigate("AddItem")}
        />
        <Pressable
          accessibilityRole="button"
          onPress={loadStarterKit}
          style={({ pressed }) => [
            $starter,
            { borderColor: theme.colors.border, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Text size="xs" weight="medium" style={{ color: theme.colors.tint }}>
            {translate("shelf:starter.action")}
          </Text>
        </Pressable>
      </Screen>
    )
  }

  return (
    <Screen preset="scroll" safeAreaEdges={[]}>
      <ScreenHeader
        display
        title={translate("runway:title")}
        subtitle={urgentSubtitle(urgentCount)}
        right={
          <View style={$headerActions}>
            <HeaderButton label={translate("tutorial:open")} onPress={openTutorial}>
              <Glyph name="help-circle-outline" color={theme.colors.textDim} size={18} />
            </HeaderButton>
            <HeaderButton
              label={translate("reminders:title")}
              onPress={() => navigation.navigate("Reminders")}
            >
              <Glyph name={BELL_GLYPH} color={theme.colors.textDim} size={18} />
            </HeaderButton>
            <HeaderButton
              filled
              label={translate("runway:greeting.firstAction")}
              onPress={() => navigation.navigate("AddItem")}
            >
              <Glyph name="plus" color={theme.colors.onTint} size={19} />
            </HeaderButton>
          </View>
        }
      />

      <View style={$sections}>
        {dueOccurrences.length > 0 && (
          <View style={$section}>
            <Text size="xxs" weight="bold" style={[$label, { color: theme.colors.textFaint }]}>
              {translate("runway:sections.dueSchedule")}
            </Text>
            {dueOccurrences.map((occurrence) => {
              const item = itemFor(occurrence.itemId)
              if (!item) return null
              return (
                <DueOccurrenceCard
                  key={occurrence.id}
                  item={item}
                  occurrence={occurrence}
                  onComplete={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
                    completeOccurrence(occurrence.routineId, occurrence.id)
                  }}
                  onSkip={() => skipOccurrence(occurrence.id)}
                  onOpen={() => openItem(item.id)}
                />
              )
            })}
          </View>
        )}

        {SECTIONS.map(({ status, label, empty }) => {
          const rows = byStatus.get(status) ?? []

          if (rows.length === 0) {
            // Only the two "good news" sections announce their own emptiness. An
            // empty "Sorted" heading with nothing under it says nothing useful.
            return empty ? (
              <Text
                key={status}
                size="xs"
                style={[$sectionEmpty, { color: theme.colors.textFaint }]}
              >
                {translate(empty)}
              </Text>
            ) : null
          }

          return (
            <View key={status} style={$section}>
              <Text size="xxs" weight="bold" style={[$label, { color: theme.colors.textFaint }]}>
                {translate(label)}
              </Text>
              {rows.map((runway) => {
                const item = itemFor(runway.itemId)
                if (!item) return null
                const quickQty = runway.scheduledQuantityPerUse ?? 1
                return (
                  <RunwayCard
                    key={runway.itemId}
                    item={item}
                    runway={runway}
                    routine={routineFor(runway.itemId)}
                    quickQty={quickQty}
                    quickLog={status === "gone" || status === "low"}
                    onLog={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
                      logUse(runway.itemId, quickQty)
                    }}
                    onOpen={() => openItem(runway.itemId)}
                  />
                )
              })}
            </View>
          )
        })}
        <View style={$footerSpace} />
      </View>
    </Screen>
  )
}

function DueOccurrenceCard({
  item,
  occurrence,
  onComplete,
  onSkip,
  onOpen,
}: {
  item: Item
  occurrence: RoutineOccurrence
  onComplete: () => void
  onSkip: () => void
  onOpen: () => void
}) {
  const { theme } = useAppTheme()
  const displayUnit = occurrence.quantity === 1 ? singularizeUnit(item.unit) : item.unit
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onOpen}
      style={({ pressed }) => [
        $card,
        {
          backgroundColor: theme.colors.surface,
          borderColor: pressed ? theme.colors.border : theme.colors.separator,
        },
      ]}
    >
      <View style={[$dueMark, { backgroundColor: theme.colors.surfaceRaised }]}>
        <Text size="lg">{item.emoji}</Text>
      </View>
      <View style={$dueBody}>
        <Text preset="bold" size="sm" numberOfLines={1} style={{ color: theme.colors.text }}>
          {item.name}
        </Text>
        <Text size="xs" numberOfLines={1} style={{ color: theme.colors.textDim }}>
          {`${formatUnits(occurrence.quantity)} ${displayUnit} · ${formatClock(occurrence.scheduledAt)}`}
        </Text>
      </View>
      <View style={$dueActions}>
        <Pressable
          accessibilityRole="button"
          hitSlop={6}
          onPress={onSkip}
          style={({ pressed }) => [
            $dueSkip,
            { borderColor: theme.colors.border, opacity: pressed ? 0.65 : 1 },
          ]}
        >
          <Text size="xxs" weight="medium" style={{ color: theme.colors.textDim }}>
            {translate("item:routine.skip")}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          hitSlop={6}
          onPress={onComplete}
          style={({ pressed }) => [
            $dueDone,
            { backgroundColor: theme.colors.tint, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <Text preset="bold" size="xxs" style={{ color: theme.colors.onTint }}>
            {translate("common:done")}
          </Text>
        </Pressable>
      </View>
    </Pressable>
  )
}

/**
 * One row plus its quick-log control.
 *
 * Only urgent rows get the +. Offering one-tap logging on an item with six months
 * of runway invites the tap anyway, and a use you didn't make is worse for the
 * burn rate than no tap at all.
 */
function RunwayCard({
  item,
  runway,
  routine,
  quickQty,
  quickLog,
  onLog,
  onOpen,
}: {
  item: Item
  runway: Runway
  routine?: ConsumptionRoutine
  quickQty: number
  quickLog: boolean
  onLog: () => void
  onOpen: () => void
}) {
  const { theme } = useAppTheme()

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onOpen}
      style={({ pressed }) => [
        $card,
        {
          backgroundColor: theme.colors.surface,
          borderColor: pressed ? theme.colors.border : theme.colors.separator,
        },
      ]}
    >
      <ItemRow item={item} runway={runway} routine={routine} />

      {quickLog && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={translate("runway:quickLog", {
            count: quickQty,
            unit: quickQty === 1 ? singularizeUnit(item.unit) : item.unit,
            name: item.name,
          })}
          hitSlop={8}
          onPress={onLog}
          style={({ pressed }) => [
            $quick,
            {
              backgroundColor: theme.colors.surfaceRaised,
              borderColor: theme.colors.border,
              opacity: pressed ? 0.6 : 1,
            },
          ]}
        >
          {/*
            Glyph plus digit rather than the string "+1": the plus is the same
            vector as every other control in the app, and the number says this
            logs the item's scheduled (or 1) unit instead of opening a prompt.
          */}
          <Glyph name="plus" color={theme.colors.tint} size={14} />
          <Text preset="bold" size="xxs" style={{ color: theme.colors.tint }}>
            {formatUnits(quickQty)}
          </Text>
        </Pressable>
      )}
    </Pressable>
  )
}

const $sections: ViewStyle = {
  paddingHorizontal: spacing.md,
  gap: spacing.md,
}

const $headerActions: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  gap: spacing.xs,
}

const $section: ViewStyle = { gap: spacing.xs }

const $label: TextStyle = {
  letterSpacing: 0.6,
  textTransform: "uppercase",
}

const $sectionEmpty: TextStyle = { paddingHorizontal: spacing.xxs }

const $card: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  gap: spacing.sm,
  padding: spacing.sm,
  borderRadius: spacing.md,
  borderWidth: 1,
}

const $quick: ViewStyle = {
  width: 44,
  height: 44,
  borderRadius: 22,
  borderWidth: 1,
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "center",
  gap: 1,
}

const $dueMark: ViewStyle = {
  width: 36,
  height: 36,
  borderRadius: 10,
  alignItems: "center",
  justifyContent: "center",
}

const $dueBody: ViewStyle = {
  flex: 1,
  gap: 2,
}

const $dueActions: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  gap: spacing.xs,
}

const $dueSkip: ViewStyle = {
  paddingHorizontal: spacing.xs,
  paddingVertical: 6,
  borderRadius: 999,
  borderWidth: 1,
}

const $dueDone: ViewStyle = {
  paddingHorizontal: spacing.sm,
  paddingVertical: 6,
  borderRadius: 999,
}

const $firstRun: ViewStyle = {
  paddingTop: spacing.xl,
  paddingHorizontal: spacing.md,
}

const $starter: ViewStyle = {
  alignSelf: "center",
  marginTop: spacing.lg,
  marginBottom: spacing.md,
  paddingHorizontal: spacing.md,
  paddingVertical: spacing.xs,
  borderRadius: 999,
  borderWidth: 1,
}

/** Lets the last row clear the tab bar. */
const $footerSpace: ViewStyle = { height: spacing.xxl }
