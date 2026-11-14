import { useMemo, useState } from "react"
import { Pressable, SectionList, View, type TextStyle, type ViewStyle } from "react-native"
import { useNavigation } from "@react-navigation/native"

import { EmptyState } from "@/components/EmptyState"
import { Glyph } from "@/components/Glyph"
import { Screen } from "@/components/Screen"
import { ScreenHeader } from "@/components/ScreenHeader"
import { Text } from "@/components/Text"
import { UsageSparkline } from "@/components/UsageSparkline"
import { useRunout } from "@/context/RunoutContext"
import { LEDGER_GLYPH } from "@/domain/glyphs"
import { formatUnits } from "@/domain/runway"
import type { LedgerEvent } from "@/domain/types"
import { translate } from "@/i18n/translate"
import type { AppStackScreenProps } from "@/navigators/navigationTypes"
import { useAppTheme } from "@/theme/context"
import { spacing } from "@/theme/spacing"
import { formatClock, formatRelativeDay } from "@/utils/formatRelative"
import { toneFor } from "@/utils/tones"

/**
 * The audit trail for one item.
 *
 * The ledger is not decoration — it is the only honest answer to "why does
 * RunOut think I'm out Thursday?". Every number on the detail screen is
 * reconstructible from this list, which is the point of keeping an append-only
 * log instead of a stock column.
 *
 * Events are deletable here. Removing a row is how you take back a use you logged
 * by mistake, and because that is the whole point of an event log, the derived
 * stock quietly corrects itself with no extra bookkeeping.
 */

interface ItemHistoryScreenProps extends AppStackScreenProps<"ItemHistory"> {}

export function ItemHistoryScreen({ route }: ItemHistoryScreenProps) {
  const { theme } = useAppTheme()
  const navigation = useNavigation()
  const { itemFor, runwayFor, eventsFor, removeEvent, resetHistory } = useRunout()

  const { itemId } = route.params
  const item = itemFor(itemId)
  const runway = runwayFor(itemId)
  const [confirmingReset, setConfirmingReset] = useState(false)

  const events = useMemo(() => [...eventsFor(itemId)].reverse(), [eventsFor, itemId])

  // Grouped by calendar day, newest day first — the shape people actually read a
  // history in ("what did I log yesterday"), rather than one long undifferentiated
  // column of timestamps.
  const sections = useMemo(() => {
    const map = new Map<number, LedgerEvent[]>()
    for (const e of events) {
      const key = new Date(e.at).setHours(0, 0, 0, 0)
      const bucket = map.get(key)
      if (bucket) bucket.push(e)
      else map.set(key, [e])
    }
    return [...map.entries()].sort((a, b) => b[0] - a[0]).map(([at, data]) => ({ at, data }))
  }, [events])

  if (!item || !runway) {
    return (
      <Screen preset="fixed">
        <EmptyState
          subject="history"
          heading={translate("item:notFound")}
          content={translate("item:notFoundBody")}
          button={translate("item:backToShelf")}
          buttonOnPress={() => navigation.goBack()}
        />
      </Screen>
    )
  }

  const tone = toneFor(runway.status, theme.colors)
  const peakDay = runway.dailyUse.reduce((best, b) => (b.units > best.units ? b : best), {
    at: 0,
    units: 0,
  })

  return (
    <Screen preset="fixed" safeAreaEdges={[]}>
      <ScreenHeader
        title={translate("item:history.ledger")}
        subtitle={item.name}
        onBack={() => navigation.goBack()}
      />

      <SectionList
        sections={sections}
        keyExtractor={(e) => e.id}
        renderItem={({ item: event }) => (
          <LedgerRow event={event} unit={item.unit} onDelete={() => removeEvent(event.id)} />
        )}
        renderSectionHeader={({ section }) => (
          <Text size="xxs" weight="bold" style={[$dayLabel, { color: theme.colors.textFaint }]}>
            {formatRelativeDay(section.at)}
          </Text>
        )}
        ListHeaderComponent={
          <View style={$summary}>
            <View
              style={[
                $card,
                { backgroundColor: theme.colors.surface, borderColor: theme.colors.separator },
              ]}
            >
              <Text preset="bold" size="sm" style={{ color: theme.colors.text }}>
                {translate("item:history.last30")}
              </Text>
              <View style={{ marginTop: spacing.sm }}>
                <UsageSparkline buckets={runway.dailyUse} color={tone.color} />
              </View>
              <Text size="xs" style={{ color: theme.colors.textDim, marginTop: spacing.sm }}>
                {translate("item:history.total", {
                  count: runway.usedInWindow,
                  unit: item.unit,
                })}
                {peakDay.units > 0
                  ? ` · ${translate("item:history.busiestDay", {
                      count: peakDay.units,
                      unit: item.unit,
                    })}`
                  : ""}
              </Text>
            </View>

            <View style={$sectionTitleRow}>
              <Text size="xxs" weight="bold" style={{ color: theme.colors.textFaint }}>
                {translate("item:history.entries", { count: events.length }).toUpperCase()}
              </Text>
              {events.length > 1 && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    if (confirmingReset) {
                      resetHistory(itemId)
                      setConfirmingReset(false)
                    } else {
                      setConfirmingReset(true)
                    }
                  }}
                  hitSlop={6}
                >
                  <Text size="xxs" weight="bold" style={{ color: theme.colors.error }}>
                    {confirmingReset
                      ? translate("common:confirm")
                      : translate("item:history.reset")}
                  </Text>
                </Pressable>
              )}
            </View>

            {confirmingReset && (
              <Text size="xxs" style={{ color: theme.colors.textDim }}>
                {translate("item:history.resetConfirm")}
              </Text>
            )}
          </View>
        }
        contentContainerStyle={$list}
        stickySectionHeadersEnabled={false}
      />
    </Screen>
  )
}

/** the sign in front of an amount; a baseline is a state, so it gets none */
function amountSign(kind: LedgerEvent["kind"]): string {
  if (kind === "use") return "−"
  if (kind === "refill") return "+"
  return ""
}

function LedgerRow({
  event,
  unit,
  onDelete,
}: {
  event: LedgerEvent
  unit: string
  onDelete: () => void
}) {
  const { theme } = useAppTheme()

  const kindLabel = translate(`item:history.kinds.${event.kind}`)

  const color =
    event.kind === "refill"
      ? theme.colors.runwayOk
      : event.kind === "baseline"
        ? theme.colors.textFaint
        : theme.colors.text

  return (
    <View style={[$row, { borderColor: theme.colors.separator }]}>
      <Glyph name={LEDGER_GLYPH[event.kind]} color={color} size={19} />
      <View style={$rowBody}>
        <Text size="sm" numberOfLines={1} style={{ color }}>
          {kindLabel}
        </Text>
        <Text size="xxs" numberOfLines={1} style={{ color: theme.colors.textFaint }}>
          {`${formatClock(event.at)} · ${amountSign(event.kind)}${formatUnits(event.amount)} ${unit}`}
        </Text>
      </View>
      {/*
        A trash glyph rather than the word "Delete": the row already says what it
        is, so the trailing control only has to say what pressing it does — and the
        word would compete with the label for width on a narrow screen.
      */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={translate("item:history.removeEntry", { kind: kindLabel })}
        hitSlop={10}
        onPress={onDelete}
        style={({ pressed }) => [$delete, { opacity: pressed ? 0.5 : 1 }]}
      >
        <Glyph name="trash-can-outline" color={theme.colors.textFaint} size={18} />
      </Pressable>
    </View>
  )
}

const $list: ViewStyle = {
  paddingHorizontal: spacing.md,
  paddingBottom: spacing.xxl,
}

const $summary: ViewStyle = {
  gap: spacing.sm,
  paddingBottom: spacing.md,
}

const $card: ViewStyle = {
  padding: spacing.md,
  borderRadius: spacing.md,
  borderWidth: 1,
}

const $sectionTitleRow: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "space-between",
  paddingHorizontal: spacing.xxs,
}

const $dayLabel: TextStyle = {
  paddingTop: spacing.md,
  paddingBottom: spacing.xs,
  letterSpacing: 0.6,
  textTransform: "uppercase",
}

const $row: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  gap: spacing.sm,
  paddingVertical: spacing.sm,
  borderBottomWidth: 1,
}

const $rowBody: ViewStyle = { flex: 1, gap: 2 }

/** the glyph alone is a smaller target than the text it replaced, so it grows */
const $delete: ViewStyle = {
  paddingLeft: spacing.xs,
  paddingVertical: spacing.xs,
}
