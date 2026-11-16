import { useState } from "react"
import { Platform, Pressable, View, type TextStyle, type ViewStyle } from "react-native"
import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker"
import { useNavigation } from "@react-navigation/native"

import { EmptyState } from "@/components/EmptyState"
import { Glyph } from "@/components/Glyph"
import { ChoiceChips } from "@/components/MarkPicker"
import { RunwayGauge } from "@/components/RunwayGauge"
import { Screen } from "@/components/Screen"
import { HeaderButton, ScreenHeader } from "@/components/ScreenHeader"
import { StatusPill } from "@/components/StatusPill"
import { Text } from "@/components/Text"
import { TextField } from "@/components/TextField"
import { UseButton } from "@/components/UseButton"
import { useRunout } from "@/context/RunoutContext"
import { CATEGORY_GLYPH, type Gly } from "@/domain/glyphs"
import { formatRunway, formatUnits, stockFraction, warningFraction } from "@/domain/runway"
import { categoryFor } from "@/domain/seed"
import type { ConsumptionRoutine, RoutineFrequency, RoutineOccurrence } from "@/domain/types"
import { translate } from "@/i18n/translate"
import type { AppStackScreenProps } from "@/navigators/navigationTypes"
import { useAppTheme } from "@/theme/context"
import { spacing } from "@/theme/spacing"
import { formatRelativeDay } from "@/utils/formatRelative"
import { toneFor } from "@/utils/tones"

/**
 * One item: what's on the shelf, how fast it's going, and the two actions that
 * matter — "I used one" and "I bought more".
 *
 * The correction control is deliberately quieter than both. RunOut's projection
 * is a guess about a habit, and users trust a guess more when the escape hatch
 * from it is visible but not the primary path.
 */

interface ItemDetailScreenProps extends AppStackScreenProps<"ItemDetail"> {}

export function ItemDetailScreen({ route, navigation }: ItemDetailScreenProps) {
  const { theme } = useAppTheme()
  const nav = useNavigation()
  const {
    itemFor,
    runwayFor,
    eventsFor,
    logUse,
    refill,
    setStock,
    undoLastUse,
    undoLastRefill,
    archiveItem,
    routines,
    occurrences,
    addRoutine,
    updateRoutine,
    deleteRoutine,
    completeOccurrence,
    skipOccurrence,
    snoozeOccurrence,
  } = useRunout()

  const { itemId } = route.params
  const item = itemFor(itemId)
  const runway = runwayFor(itemId)
  const consumptionOnly = item?.trackingMode === "consumption"

  const [showCorrection, setShowCorrection] = useState(false)
  const [correction, setCorrection] = useState<number | null>(null)
  const routine = routines.find((candidate) => candidate.itemId === itemId)
  const [routineOpen, setRoutineOpen] = useState(false)
  const [routineFrequency, setRoutineFrequency] = useState<"daily" | "interval" | "weekdays">(
    routine?.frequency.kind ?? "daily",
  )
  const [routineTime, setRoutineTime] = useState(
    routine
      ? `${String(routine.hour).padStart(2, "0")}:${String(routine.minute).padStart(2, "0")}`
      : "08:00",
  )
  const [routineQuantity, setRoutineQuantity] = useState(String(routine?.quantity ?? 1))
  const [routineEveryDays, setRoutineEveryDays] = useState(
    String(routine?.frequency.kind === "interval" ? routine.frequency.everyDays : 2),
  )
  const [routineWeekdays, setRoutineWeekdays] = useState(
    routine?.frequency.kind === "weekdays" ? routine.frequency.weekdays : [1, 2, 3, 4, 5],
  )
  const [showTimePicker, setShowTimePicker] = useState(false)

  if (!item || !runway) {
    return (
      <Screen preset="fixed">
        <EmptyState
          heading={translate("item:notFound")}
          content={translate("item:notFoundBody")}
          button={translate("item:backToShelf")}
          buttonOnPress={() => nav.goBack()}
        />
      </Screen>
    )
  }

  const tone = toneFor(runway.status, theme.colors)
  const out = runway.stock <= 0
  const onHand = consumptionOnly
    ? translate("item:consumption.subtitle")
    : out
      ? translate("item:stock.isOut")
      : translate("item:stock.has", { count: runway.stock, unit: item.unit })

  const headline = out
    ? translate("item:runway.out")
    : runway.status === "unknown"
      ? runway.isWarmingUp
        ? translate("item:runway.learning")
        : translate("item:runway.steady")
      : translate("item:runway.daysLeft", { days: formatRunway(runway.daysLeft) })

  const refillAmount = Math.max(1, item.packSize)
  const dueOccurrences = occurrences.filter(
    (occurrence) => occurrence.itemId === itemId && occurrence.status === "pending",
  )

  const saveRoutine = () => {
    const [hourText, minuteText] = routineTime.split(":")
    const hour = Number(hourText)
    const minute = Number(minuteText)
    if (!Number.isFinite(hour) || !Number.isFinite(minute)) return
    const frequency: RoutineFrequency =
      routineFrequency === "daily"
        ? { kind: "daily" }
        : routineFrequency === "weekdays"
          ? { kind: "weekdays", weekdays: routineWeekdays.length ? routineWeekdays : [1] }
          : { kind: "interval", everyDays: Math.max(1, Number(routineEveryDays) || 1) }
    const input = {
      frequency,
      hour,
      minute,
      quantity: Math.max(0.01, Number(routineQuantity) || 1),
      remindersEnabled: true,
      enabled: true,
    }
    if (routine) updateRoutine(routine.id, input)
    else addRoutine({ itemId, ...input })
    setRoutineOpen(false)
  }

  return (
    <Screen preset="scroll" safeAreaEdges={[]} keyboardShouldPersistTaps="handled">
      <ScreenHeader
        title={item.name}
        subtitle={onHand}
        onBack={() => nav.goBack()}
        right={
          <HeaderButton
            label={translate("item:detail.edit")}
            onPress={() => navigation.navigate("EditItem", { itemId })}
          >
            <Glyph name="pencil-outline" color={theme.colors.text} size={17} />
          </HeaderButton>
        }
      />

      <View style={$body}>
        <View
          style={[
            $card,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.separator },
          ]}
        >
          <View style={$headlineRow}>
            <Text preset="bold" size="xl" style={[$headline, { color: tone.color }]}>
              {headline}
            </Text>
            <StatusPill runway={runway} variant="outline" />
          </View>

          {!consumptionOnly && (
            <RunwayGauge
              fraction={stockFraction(runway, item.packSize)}
              color={tone.color}
              threshold={warningFraction(runway, item)}
              height={14}
              style={$gauge}
            />
          )}

          <Text size="xs" style={{ color: theme.colors.textDim, marginTop: spacing.xs }}>
            {consumptionOnly
              ? translate("item:consumption.learning")
              : out && runway.lastRanOutAt
                ? translate("item:runway.outSince", {
                    date: formatRelativeDay(runway.lastRanOutAt),
                  })
                : runway.projectedEmptyAt
                  ? translate("item:runway.projectionDate", {
                      date: formatRelativeDay(runway.projectedEmptyAt),
                    })
                  : translate("item:runway.learning")}
          </Text>

          {consumptionOnly && (
            <Text size="xxs" style={{ color: theme.colors.textFaint }}>
              {translate("item:consumption.insight", {
                count: runway.useCount,
                interval: runway.avgUseIntervalDays ?? "—",
              })}
            </Text>
          )}

          {runway.runOutCount > 0 && (
            <Text size="xxs" style={{ color: theme.colors.textFaint, marginTop: spacing.xxxs }}>
              {translate("item:runway.refillsBeforeToday", { count: runway.runOutCount })}
              {runway.avgRefillIntervalDays
                ? ` · ${translate("item:runway.avgRefill", {
                    days: formatUnits(runway.avgRefillIntervalDays),
                  })}`
                : ""}
            </Text>
          )}
        </View>

        <View style={$actions}>
          <UseButton
            name={item.name}
            unit={item.unit}
            onPress={(amount) => logUse(itemId, amount)}
            depleted={out}
          />

          {!consumptionOnly && (
            <Pressable
              accessibilityRole="button"
              onPress={() => refill(itemId, refillAmount)}
              style={({ pressed }) => [
                $refill,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Text preset="bold" size="md" style={{ color: theme.colors.text }}>
                {translate("item:actions.refill")}
              </Text>
              <Text size="xxs" style={{ color: theme.colors.textFaint }}>
                {`+${refillAmount} ${item.unit}`}
              </Text>
            </Pressable>
          )}

          <View style={$undoRow}>
            <UndoLink
              label={translate("item:actions.undoUse")}
              enabled={!!runway.lastUseAt}
              onPress={() => undoLastUse(itemId)}
            />
            {!consumptionOnly && (
              <UndoLink
                label={translate("item:actions.undoRefill")}
                enabled={!!runway.lastRefillAt}
                onPress={() => undoLastRefill(itemId)}
              />
            )}
          </View>

          <View
            style={[
              $card,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.separator },
            ]}
          >
            <View style={$routineHeading}>
              <Text preset="bold" size="sm" style={{ color: theme.colors.text }}>
                {translate("item:routine.heading")}
              </Text>
              {!routine && !routineOpen && (
                <Text size="xs" style={{ color: theme.colors.textDim, marginTop: spacing.xxxs }}>
                  {translate("item:routine.empty")}
                </Text>
              )}
              {routine && !routineOpen && (
                <Text size="xs" style={{ color: theme.colors.textDim, marginTop: spacing.xxxs }}>
                  {routineSummary(routine, item.unit)}
                </Text>
              )}
            </View>

            {!routineOpen && (
              <Pressable
                accessibilityRole="button"
                onPress={() => setRoutineOpen(true)}
                style={({ pressed }) => [
                  $routineAction,
                  {
                    backgroundColor: theme.colors.tint,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Text preset="bold" size="sm" style={{ color: theme.colors.onTint }}>
                  {routine ? translate("item:routine.edit") : translate("item:routine.setup")}
                </Text>
              </Pressable>
            )}

            {routine &&
              !routineOpen &&
              dueOccurrences
                .slice(0, 3)
                .map((occurrence) => (
                  <OccurrenceRow
                    key={occurrence.id}
                    occurrence={occurrence}
                    onComplete={() => completeOccurrence(occurrence.routineId, occurrence.id)}
                    onSkip={() => skipOccurrence(occurrence.id)}
                    onSnooze={() => snoozeOccurrence(occurrence.id, Date.now() + 15 * 60 * 1000)}
                  />
                ))}

            {routineOpen && (
              <View style={$routineForm}>
                <Text preset="bold" size="xs" style={{ color: theme.colors.text }}>
                  {translate("item:routine.howOften")}
                </Text>
                <ChoiceChips
                  value={routineFrequency}
                  onChange={setRoutineFrequency}
                  options={[
                    { value: "daily", label: translate("item:routine.everyDay") },
                    { value: "interval", label: translate("item:routine.everyNDays") },
                    { value: "weekdays", label: translate("item:routine.selectedDays") },
                  ]}
                />
                {routineFrequency === "interval" && (
                  <TextField
                    label={translate("item:routine.repeatEvery")}
                    helper={translate("item:routine.repeatEveryHint")}
                    value={routineEveryDays}
                    onChangeText={setRoutineEveryDays}
                    keyboardType="number-pad"
                  />
                )}
                {routineFrequency === "weekdays" && (
                  <View style={$weekdaySection}>
                    <Text size="xs" style={{ color: theme.colors.textDim }}>
                      {translate("item:routine.selectedDaysHint")}
                    </Text>
                    <WeekdayPicker value={routineWeekdays} onChange={setRoutineWeekdays} />
                  </View>
                )}

                <Text preset="bold" size="xs" style={{ color: theme.colors.text }}>
                  {translate("item:routine.when")}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={translate("item:routine.chooseTime")}
                  onPress={() => setShowTimePicker(true)}
                  style={({ pressed }) => [
                    $timeButton,
                    {
                      borderColor: theme.colors.border,
                      backgroundColor: theme.colors.surfaceRaised,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <Text size="sm" style={{ color: theme.colors.text }}>
                    {formatRoutineTime(routineTime)}
                  </Text>
                  <Text size="xxs" style={{ color: theme.colors.textDim }}>
                    {translate("item:routine.changeTime")}
                  </Text>
                </Pressable>
                {showTimePicker && (
                  <View style={$timePicker}>
                    <DateTimePicker
                      value={dateForRoutineTime(routineTime)}
                      mode="time"
                      display={Platform.OS === "ios" ? "spinner" : "default"}
                      onChange={(event, date) => {
                        onRoutineTimeChange(event, date, setRoutineTime, setShowTimePicker)
                      }}
                    />
                    {Platform.OS === "ios" && (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => setShowTimePicker(false)}
                        style={({ pressed }) => [$routineSave, { opacity: pressed ? 0.7 : 1 }]}
                      >
                        <Text size="sm" weight="medium" style={{ color: theme.colors.tint }}>
                          {translate("common:done")}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                )}

                <Text preset="bold" size="xs" style={{ color: theme.colors.text }}>
                  {translate("item:routine.howMuch")}
                </Text>
                <TextField
                  label={translate("item:routine.quantityPerReminder")}
                  helper={translate("item:routine.quantityHint", { unit: item.unit })}
                  value={routineQuantity}
                  onChangeText={setRoutineQuantity}
                  keyboardType="decimal-pad"
                />
                <Pressable
                  accessibilityRole="button"
                  onPress={saveRoutine}
                  style={({ pressed }) => [
                    $routineSave,
                    { backgroundColor: theme.colors.tint, opacity: pressed ? 0.85 : 1 },
                  ]}
                >
                  <Text preset="bold" size="sm" style={{ color: theme.colors.onTint }}>
                    {translate("item:routine.save")}
                  </Text>
                </Pressable>
                {routine && (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      deleteRoutine(routine.id)
                      setRoutineOpen(false)
                    }}
                  >
                    <Text size="xs" style={[$centred, { color: theme.colors.error }]}>
                      {translate("item:routine.remove")}
                    </Text>
                  </Pressable>
                )}
              </View>
            )}
          </View>
        </View>

        {!consumptionOnly && (
          <Pressable
            accessibilityRole="button"
            onPress={() => setShowCorrection((v) => !v)}
            style={$disclosure}
          >
            <Text size="xs" weight="medium" style={{ color: theme.colors.tint }}>
              {translate("item:stock.correct")}
            </Text>
            <Text size="xxs" style={[$hintGap, { color: theme.colors.textFaint }]}>
              {translate("item:stock.correctHint")}
            </Text>
          </Pressable>
        )}

        {showCorrection && !consumptionOnly && (
          <View
            style={[
              $card,
              { backgroundColor: theme.colors.surfaceRaised, borderColor: theme.colors.border },
            ]}
          >
            <CorrectionPicker
              value={correction ?? runway.stock}
              onChange={setCorrection}
              onCommit={(n) => {
                setStock(itemId, n)
                setShowCorrection(false)
                setCorrection(null)
              }}
            />
          </View>
        )}

        <View style={$list}>
          <ListRow
            label={translate("item:history.ledger")}
            detail={translate("item:history.entries", { count: eventsFor(itemId).length })}
            onPress={() => navigation.navigate("ItemHistory", { itemId })}
            theme={theme}
          />
          <ListRow
            label={translate("item:detail.category")}
            detail={categoryFor(item.categoryId).label}
            glyph={CATEGORY_GLYPH[item.categoryId]}
            onPress={() => navigation.navigate("EditItem", { itemId })}
            theme={theme}
          />
          {!consumptionOnly && (
            <ListRow
              label={translate("item:detail.lowThreshold")}
              detail={translate("item:detail.lowThresholdValue", { days: item.lowRunwayDays })}
              onPress={() => navigation.navigate("EditItem", { itemId })}
              theme={theme}
            />
          )}
        </View>

        {!!item.note && (
          <View
            style={[
              $card,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.separator },
            ]}
          >
            <Text size="xxs" weight="bold" style={{ color: theme.colors.textFaint }}>
              {translate("item:detail.note").toUpperCase()}
            </Text>
            {/* the note is free text the user typed — it wraps, it never truncates */}
            <Text size="sm" style={{ color: theme.colors.textDim, marginTop: spacing.xxs }}>
              {item.note}
            </Text>
          </View>
        )}

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            archiveItem(itemId)
            nav.goBack()
          }}
          style={({ pressed }) => [$danger, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Text size="sm" weight="medium" style={{ color: theme.colors.error }}>
            {translate("item:detail.archive")}
          </Text>
        </Pressable>

        <Text size="xxs" style={[$centred, { color: theme.colors.textFaint }]}>
          {translate("item:detail.created", { date: formatRelativeDay(item.createdAt) })}
        </Text>

        <View style={$footerSpace} />
      </View>
    </Screen>
  )
}

function routineSummary(routine: ConsumptionRoutine, unit: string): string {
  const frequency =
    routine.frequency.kind === "daily"
      ? translate("item:routine.everyDay")
      : routine.frequency.kind === "interval"
        ? translate("item:routine.summaryEveryDays", { days: routine.frequency.everyDays })
        : translate("item:routine.summarySelectedDays", {
            days: routine.frequency.weekdays.map((day) => weekdayLabel(day)).join(", "),
          })
  const displayUnit = routine.quantity === 1 ? singularize(unit) : unit
  return `${frequency} · ${formatRoutineTime(
    `${String(routine.hour).padStart(2, "0")}:${String(routine.minute).padStart(2, "0")}`,
  )} · ${routine.quantity} ${displayUnit}`
}

function singularize(unit: string): string {
  if (unit.length > 3 && unit.endsWith("es")) return unit.slice(0, -2)
  if (unit.length > 2 && unit.endsWith("s") && !unit.endsWith("ss")) return unit.slice(0, -1)
  return unit
}

function weekdayOptions(): Array<{ value: number; label: string }> {
  return Array.from({ length: 7 }, (_, day) => ({ value: day, label: weekdayLabel(day) }))
}

function weekdayLabel(day: number): string {
  const date = new Date(2021, 7, 1 + day)
  return new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(date)
}

function dateForRoutineTime(value: string): Date {
  const [hour, minute] = value.split(":").map(Number)
  const date = new Date()
  date.setHours(hour || 0, minute || 0, 0, 0)
  return date
}

function formatRoutineTime(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(dateForRoutineTime(value))
}

function onRoutineTimeChange(
  event: DateTimePickerEvent,
  date: Date | undefined,
  setTime: (value: string) => void,
  setOpen: (value: boolean) => void,
): void {
  if (event.type === "dismissed" || !date) {
    setOpen(false)
    return
  }
  setTime(
    `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`,
  )
  if (Platform.OS === "android") setOpen(false)
}

function WeekdayPicker({
  value,
  onChange,
}: {
  value: number[]
  onChange: (value: number[]) => void
}) {
  const { theme } = useAppTheme()
  return (
    <View style={$weekdayPicker}>
      {weekdayOptions().map((option) => {
        const selected = value.includes(option.value)
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() =>
              onChange(
                selected
                  ? value.filter((day) => day !== option.value)
                  : [...value, option.value].sort((a, b) => a - b),
              )
            }
            style={({ pressed }) => [
              $weekdayChip,
              {
                backgroundColor: selected ? theme.colors.tint : theme.colors.surface,
                borderColor: selected ? theme.colors.tint : theme.colors.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Text
              size="xxs"
              weight="medium"
              style={{ color: selected ? theme.colors.onTint : theme.colors.textDim }}
            >
              {option.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

function OccurrenceRow({
  occurrence,
  onComplete,
  onSkip,
  onSnooze,
}: {
  occurrence: RoutineOccurrence
  onComplete: () => void
  onSkip: () => void
  onSnooze: () => void
}) {
  const { theme } = useAppTheme()
  return (
    <View style={[$occurrence, { borderColor: theme.colors.separator }]}>
      <Text size="xs" style={{ color: theme.colors.textDim }}>
        Due {new Date(occurrence.scheduledAt).toLocaleString()}
      </Text>
      <View style={$occurrenceActions}>
        <Pressable onPress={onComplete}>
          <Text size="xxs" weight="medium" style={{ color: theme.colors.tint }}>
            Done
          </Text>
        </Pressable>
        <Pressable onPress={onSnooze}>
          <Text size="xxs" weight="medium" style={{ color: theme.colors.textDim }}>
            Later
          </Text>
        </Pressable>
        <Pressable onPress={onSkip}>
          <Text size="xxs" weight="medium" style={{ color: theme.colors.textDim }}>
            Skip
          </Text>
        </Pressable>
      </View>
    </View>
  )
}

/**
 * Stepper for "actually, there are N left".
 *
 * A stepper rather than a text field: correcting a count is done one-handed in a
 * doorway, and ± taps beat selecting-and-typing when the answer is usually within
 * two of what's displayed.
 */
function CorrectionPicker({
  value,
  onChange,
  onCommit,
}: {
  value: number
  onChange: (n: number) => void
  onCommit: (n: number) => void
}) {
  const { theme } = useAppTheme()
  const step = (delta: number) => onChange(Math.max(0, Math.round((value + delta) * 10) / 10))

  return (
    <View style={$correction}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Decrease count"
        onPress={() => step(-1)}
        style={({ pressed }) => [
          $stepButton,
          { borderColor: theme.colors.border, opacity: pressed ? 0.6 : 1 },
        ]}
      >
        <Text size="lg" style={{ color: theme.colors.text }}>
          −
        </Text>
      </Pressable>

      <Text preset="bold" size="xl" style={[$stepValue, { color: theme.colors.text }]}>
        {formatUnits(value)}
      </Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Increase count"
        onPress={() => step(1)}
        style={({ pressed }) => [
          $stepButton,
          { borderColor: theme.colors.border, opacity: pressed ? 0.6 : 1 },
        ]}
      >
        <Text size="lg" style={{ color: theme.colors.text }}>
          +
        </Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        onPress={() => onCommit(value)}
        style={({ pressed }) => [
          $commit,
          { backgroundColor: theme.colors.tint, opacity: pressed ? 0.85 : 1 },
        ]}
      >
        <Text preset="bold" size="sm" style={{ color: theme.colors.onTint }}>
          {translate("item:stock.set", { count: value })}
        </Text>
      </Pressable>
    </View>
  )
}

function UndoLink({
  label,
  enabled,
  onPress,
}: {
  label: string
  enabled: boolean
  onPress: () => void
}) {
  const { theme } = useAppTheme()
  return (
    <Pressable
      accessibilityRole="button"
      disabled={!enabled}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [$undoLink, { opacity: enabled ? (pressed ? 0.6 : 1) : 0.3 }]}
    >
      <Text size="xs" weight="medium" numberOfLines={1} style={{ color: theme.colors.textDim }}>
        {label}
      </Text>
    </Pressable>
  )
}

function ListRow({
  label,
  detail,
  glyph,
  onPress,
  theme,
}: {
  label: string
  detail: string
  /** shown before the value, replacing the emoji + text pair that used to overflow */
  glyph?: Gly
  onPress: () => void
  theme: ReturnType<typeof useAppTheme>["theme"]
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        $listRow,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.separator,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <Text size="sm" numberOfLines={1} style={[$listLabel, { color: theme.colors.text }]}>
        {label}
      </Text>
      {glyph ? <Glyph name={glyph} color={theme.colors.textDim} size={17} /> : null}
      <Text size="xs" numberOfLines={1} style={[$listDetail, { color: theme.colors.textDim }]}>
        {detail}
      </Text>
      <Glyph name="chevron-right" color={theme.colors.textFaint} size={15} />
    </Pressable>
  )
}

const $body: ViewStyle = {
  paddingHorizontal: spacing.md,
  gap: spacing.md,
}

const $card: ViewStyle = {
  padding: spacing.md,
  borderRadius: spacing.md,
  borderWidth: 1,
  gap: spacing.xxs,
}

const $headlineRow: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "space-between",
  gap: spacing.sm,
}

/** a long "out since…" headline truncates instead of pushing the status pill out */
const $headline: TextStyle = {
  flexShrink: 1,
}

const $gauge: ViewStyle = { marginTop: spacing.sm }

/** the small-print line under a tappable label */
const $hintGap: TextStyle = { marginTop: spacing.xxxs }

const $centred: TextStyle = { textAlign: "center" }

const $actions: ViewStyle = { gap: spacing.sm }

const $routineForm: ViewStyle = {
  gap: spacing.sm,
  marginTop: spacing.xs,
}

const $routineHeading: ViewStyle = { flex: 1 }

const $routineAction: ViewStyle = {
  alignItems: "center",
  paddingVertical: spacing.sm,
  borderRadius: 999,
}

const $routineSave: ViewStyle = {
  alignItems: "center",
  paddingVertical: spacing.sm,
  borderRadius: 999,
}

const $timeButton: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "space-between",
  borderWidth: 1,
  borderRadius: 12,
  paddingHorizontal: spacing.sm,
  paddingVertical: spacing.sm,
}

const $timePicker: ViewStyle = {
  alignItems: "center",
  gap: spacing.xs,
}

const $weekdaySection: ViewStyle = {
  gap: spacing.xs,
}

const $weekdayPicker: ViewStyle = {
  flexDirection: "row",
  flexWrap: "wrap",
  gap: spacing.xs,
}

const $weekdayChip: ViewStyle = {
  minWidth: 42,
  alignItems: "center",
  paddingHorizontal: spacing.xs,
  paddingVertical: spacing.xs,
  borderRadius: 999,
  borderWidth: 1,
}

const $occurrence: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "space-between",
  gap: spacing.sm,
  paddingTop: spacing.xs,
  borderTopWidth: 1,
}

const $occurrenceActions: ViewStyle = {
  flexDirection: "row",
  gap: spacing.sm,
}

const $refill: ViewStyle = {
  alignItems: "center",
  justifyContent: "center",
  paddingVertical: spacing.sm,
  borderRadius: 16,
  borderWidth: 1,
  gap: 2,
}

const $undoRow: ViewStyle = {
  flexDirection: "row",
  justifyContent: "center",
  gap: spacing.lg,
}

/**
 * Two undo links share one row. Both shrink so a long translation of "Undo last
 * use" truncates instead of pushing its sibling off the screen — the row has no
 * `flex` on either child, so without this the second label simply leaves.
 */
const $undoLink: ViewStyle = { flexShrink: 1 }

const $disclosure: ViewStyle = {
  paddingHorizontal: spacing.xxs,
  gap: 2,
}

const $correction: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "center",
  gap: spacing.sm,
  flexWrap: "wrap",
}

const $stepButton: ViewStyle = {
  width: 40,
  height: 40,
  borderRadius: 20,
  borderWidth: 1,
  alignItems: "center",
  justifyContent: "center",
}

const $commit: ViewStyle = {
  paddingHorizontal: spacing.md,
  paddingVertical: spacing.sm,
  borderRadius: 999,
}

/** wide enough that the stepper buttons do not jitter as the count changes width */
const $stepValue: TextStyle = {
  minWidth: 64,
  textAlign: "center",
}

const $list: ViewStyle = { gap: spacing.xs }

const $listRow: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  gap: spacing.sm,
  padding: spacing.sm,
  borderRadius: spacing.md,
  borderWidth: 1,
}

/** the label claims the row; a long value truncates against it */
const $listLabel: TextStyle = { flex: 1 }

const $listDetail: TextStyle = { flexShrink: 1 }

const $danger: ViewStyle = {
  alignItems: "center",
  paddingVertical: spacing.sm,
  borderRadius: spacing.md,
  borderWidth: 1,
  borderColor: "transparent",
}

const $footerSpace: ViewStyle = { height: spacing.xl }
