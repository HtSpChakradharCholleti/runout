import { useState } from "react"
import { Platform, Pressable, Switch, View, type TextStyle, type ViewStyle } from "react-native"
import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker"

import { ChoiceChips } from "@/components/MarkPicker"
import { Text } from "@/components/Text"
import { TextField } from "@/components/TextField"
import { scheduleBurnPerDay } from "@/domain/routines"
import { formatUnits, singularizeUnit } from "@/domain/runway"
import type { NewRoutineInput } from "@/domain/store"
import type { ConsumptionRoutine, RoutineFrequency } from "@/domain/types"
import { translate } from "@/i18n/translate"
import { useAppTheme } from "@/theme/context"
import { spacing } from "@/theme/spacing"

export type ScheduleFrequencyKind = "daily" | "interval" | "weekdays" | "none"

export interface ScheduleDraft {
  kind: ScheduleFrequencyKind
  everyDays: string
  weekdays: number[]
  time: string
  quantity: string
  remindersEnabled: boolean
}

export function draftFromRoutine(
  routine?: ConsumptionRoutine,
  defaultKind: ScheduleFrequencyKind = "daily",
): ScheduleDraft {
  return {
    kind: routine ? routine.frequency.kind : defaultKind,
    everyDays: String(routine?.frequency.kind === "interval" ? routine.frequency.everyDays : 2),
    weekdays: routine?.frequency.kind === "weekdays" ? routine.frequency.weekdays : [1, 2, 3, 4, 5],
    time: routine
      ? `${String(routine.hour).padStart(2, "0")}:${String(routine.minute).padStart(2, "0")}`
      : "08:00",
    quantity: String(routine?.quantity ?? 1),
    remindersEnabled: routine?.remindersEnabled ?? true,
  }
}

export function routineInputFromDraft(
  draft: ScheduleDraft,
): Omit<NewRoutineInput, "itemId"> | null {
  if (draft.kind === "none") return null
  const [hourText, minuteText] = draft.time.split(":")
  const hour = Number(hourText)
  const minute = Number(minuteText)
  const safeHour = Number.isFinite(hour) ? Math.min(23, Math.max(0, Math.round(hour))) : 8
  const safeMinute = Number.isFinite(minute) ? Math.min(59, Math.max(0, Math.round(minute))) : 0
  const parsedQuantity = Number(draft.quantity)
  const quantity = Number.isFinite(parsedQuantity) && parsedQuantity > 0 ? parsedQuantity : 1
  const parsedEveryDays = Number(draft.everyDays)
  const everyDays =
    Number.isFinite(parsedEveryDays) && parsedEveryDays >= 1 ? Math.round(parsedEveryDays) : 2

  const frequency: RoutineFrequency =
    draft.kind === "daily"
      ? { kind: "daily" }
      : draft.kind === "weekdays"
        ? { kind: "weekdays", weekdays: draft.weekdays.length ? draft.weekdays : [1] }
        : { kind: "interval", everyDays }

  return {
    frequency,
    hour: safeHour,
    minute: safeMinute,
    quantity,
    remindersEnabled: draft.remindersEnabled,
    enabled: true,
  }
}

export function formatScheduleCadence(frequency: RoutineFrequency): string {
  if (frequency.kind === "daily") return translate("item:routine.everyDay")
  if (frequency.kind === "interval") {
    return translate("item:routine.summaryEveryDays", { days: frequency.everyDays })
  }
  return translate("item:routine.summarySelectedDays", {
    days: frequency.weekdays.map((day) => weekdayLabel(day)).join(", "),
  })
}

export function formatScheduleSummary(
  routine: Pick<ConsumptionRoutine, "frequency" | "hour" | "minute" | "quantity">,
  unit: string,
): string {
  const cleanUnit = unit.trim() || translate("common:units")
  const displayUnit = routine.quantity === 1 ? singularizeUnit(cleanUnit) : cleanUnit
  const timeStr = `${String(routine.hour).padStart(2, "0")}:${String(routine.minute).padStart(2, "0")}`
  return `${formatScheduleCadence(routine.frequency)} · ${formatRoutineTime(timeStr)} · ${formatUnits(routine.quantity)} ${displayUnit}`
}

interface ScheduleEditorProps {
  value: ScheduleDraft
  onChange: (next: ScheduleDraft) => void
  unit: string
  allowUnscheduled?: boolean
  showRemindersToggle?: boolean
  quantityError?: string
  intervalError?: string
}

export function ScheduleEditor({
  value,
  onChange,
  unit,
  allowUnscheduled = true,
  showRemindersToggle = true,
  quantityError,
  intervalError,
}: ScheduleEditorProps) {
  const { theme } = useAppTheme()
  const [showTimePicker, setShowTimePicker] = useState(false)

  const displayUnit = unit.trim() || translate("common:units")
  const previewInput = routineInputFromDraft(value)
  const dailyPace = previewInput
    ? scheduleBurnPerDay({
        frequency: previewInput.frequency,
        quantity: previewInput.quantity,
        enabled: true,
      })
    : 0

  const options: Array<{ value: ScheduleFrequencyKind; label: string }> = [
    { value: "daily", label: translate("item:routine.everyDay") },
    { value: "interval", label: translate("item:routine.everyNDays") },
    { value: "weekdays", label: translate("item:routine.selectedDays") },
    ...(allowUnscheduled
      ? [{ value: "none" as const, label: translate("item:routine.asNeeded") }]
      : []),
  ]

  return (
    <View style={$root}>
      <Text preset="bold" size="xs" style={{ color: theme.colors.text }}>
        {translate("item:routine.howOften")}
      </Text>
      <ChoiceChips
        value={value.kind}
        onChange={(kind) => onChange({ ...value, kind })}
        options={options}
      />

      {value.kind === "none" ? (
        <Text size="xxs" style={{ color: theme.colors.textFaint }}>
          {translate("item:routine.asNeededHint")}
        </Text>
      ) : (
        <View style={$details}>
          {value.kind === "interval" && (
            <TextField
              label={translate("item:routine.repeatEvery")}
              helper={intervalError ?? translate("item:routine.repeatEveryHint")}
              status={intervalError ? "error" : undefined}
              value={value.everyDays}
              onChangeText={(everyDays) => onChange({ ...value, everyDays })}
              keyboardType="number-pad"
            />
          )}

          {value.kind === "weekdays" && (
            <View style={$weekdaySection}>
              <Text size="xs" style={{ color: theme.colors.textDim }}>
                {translate("item:routine.selectedDaysHint")}
              </Text>
              <WeekdayPicker
                value={value.weekdays}
                onChange={(weekdays) => onChange({ ...value, weekdays })}
              />
            </View>
          )}

          <Text preset="bold" size="xs" style={{ color: theme.colors.text }}>
            {translate("item:routine.howMuch")}
          </Text>
          <TextField
            label={translate("item:routine.quantityPerUse")}
            helper={quantityError ?? translate("item:routine.quantityHint", { unit: displayUnit })}
            status={quantityError ? "error" : undefined}
            value={value.quantity}
            onChangeText={(quantity) => onChange({ ...value, quantity })}
            keyboardType="decimal-pad"
          />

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
              {formatRoutineTime(value.time)}
            </Text>
            <Text size="xxs" style={{ color: theme.colors.textDim }}>
              {translate("item:routine.changeTime")}
            </Text>
          </Pressable>

          {showTimePicker && (
            <View style={$timePicker}>
              <DateTimePicker
                value={dateForRoutineTime(value.time)}
                mode="time"
                display={Platform.OS === "ios" ? "spinner" : "default"}
                onChange={(event, date) => {
                  onRoutineTimeChange(
                    event,
                    date,
                    (time) => onChange({ ...value, time }),
                    setShowTimePicker,
                  )
                }}
              />
              {Platform.OS === "ios" && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setShowTimePicker(false)}
                  style={({ pressed }) => [$doneButton, { opacity: pressed ? 0.7 : 1 }]}
                >
                  <Text size="sm" weight="medium" style={{ color: theme.colors.tint }}>
                    {translate("common:done")}
                  </Text>
                </Pressable>
              )}
            </View>
          )}

          {showRemindersToggle && (
            <View style={$reminderRow}>
              <Text size="xs" style={[$reminderLabel, { color: theme.colors.textDim }]}>
                {translate("item:routine.remindOnSchedule")}
              </Text>
              <Switch
                value={value.remindersEnabled}
                onValueChange={(remindersEnabled) => onChange({ ...value, remindersEnabled })}
                trackColor={{ false: theme.colors.border, true: theme.colors.tint }}
                thumbColor={theme.colors.surface}
              />
            </View>
          )}

          {dailyPace > 0 && (
            <Text size="xxs" weight="medium" style={{ color: theme.colors.tint }}>
              {translate("item:routine.pacePreview", {
                rate: formatUnits(dailyPace),
                unit: displayUnit,
              })}
            </Text>
          )}
        </View>
      )}
    </View>
  )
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

export function formatRoutineTime(value: string): string {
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

const $root: ViewStyle = { gap: spacing.xs }

const $details: ViewStyle = { gap: spacing.sm, marginTop: spacing.xxs }

const $weekdaySection: ViewStyle = { gap: spacing.xs }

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

const $doneButton: ViewStyle = {
  alignItems: "center",
  paddingVertical: spacing.sm,
  borderRadius: 999,
}

const $reminderRow: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  gap: spacing.sm,
}

const $reminderLabel: TextStyle = {
  flex: 1,
}
