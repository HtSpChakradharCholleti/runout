import { useState } from "react"
import { Pressable, Switch, View, type ViewStyle } from "react-native"

import { ChoiceChips, MarkPicker } from "@/components/MarkPicker"
import {
  draftFromRoutine,
  routineInputFromDraft,
  ScheduleEditor,
  type ScheduleDraft,
} from "@/components/ScheduleEditor"
import { Screen } from "@/components/Screen"
import { ScreenHeader } from "@/components/ScreenHeader"
import { Text } from "@/components/Text"
import { TextField } from "@/components/TextField"
import { useRunout } from "@/context/RunoutContext"
import { CATEGORY_GLYPH } from "@/domain/glyphs"
import { MARK_FALLBACK } from "@/domain/marks"
import { scheduleBurnPerDay } from "@/domain/routines"
import { formatRunway } from "@/domain/runway"
import { CATEGORIES } from "@/domain/seed"
import type { CategoryId } from "@/domain/types"
import { translate } from "@/i18n/translate"
import type { AppStackScreenProps } from "@/navigators/navigationTypes"
import { useAppTheme } from "@/theme/context"
import { spacing } from "@/theme/spacing"

import {
  isValidIntervalDays,
  isValidPositiveQuantity,
  isValidStartingQuantity,
} from "./addItemValidation"

/**
 * Creating an item.
 *
 * Schedule-first: describe the item, how often and how much you use on a
 * schedule (or leave it as needed), and optionally predefine a current quantity
 * and pack size when you want run-out dates too.
 */

const THRESHOLDS = [2, 3, 5, 7, 14]

interface AddItemScreenProps extends AppStackScreenProps<"AddItem"> {}

export function AddItemScreen({ navigation }: AddItemScreenProps) {
  const { theme } = useAppTheme()
  const { addItem, addRoutine } = useRunout()

  const [name, setName] = useState("")
  const [emoji, setEmoji] = useState(MARK_FALLBACK)
  const [unit, setUnit] = useState("")
  const [schedule, setSchedule] = useState<ScheduleDraft>(() =>
    draftFromRoutine(undefined, "daily"),
  )
  const [trackQuantity, setTrackQuantity] = useState(false)
  const [packSize, setPackSize] = useState("10")
  const [startingStock, setStartingStock] = useState("1")
  const [lowRunwayDays, setLowRunwayDays] = useState(5)
  const [categoryId, setCategoryId] = useState<CategoryId>("kitchen")
  const [note, setNote] = useState("")
  const [submitted, setSubmitted] = useState(false)

  const nameError = submitted && !name.trim() ? translate("addItem:errors.name") : undefined
  const unitError = submitted && !unit.trim() ? translate("addItem:errors.unit") : undefined

  const isScheduled = schedule.kind !== "none"
  const invalidScheduleQty = isScheduled && !isValidPositiveQuantity(schedule.quantity)
  const invalidScheduleInterval =
    schedule.kind === "interval" && !isValidIntervalDays(schedule.everyDays)
  const scheduleQuantityError =
    submitted && invalidScheduleQty ? translate("addItem:errors.scheduleQuantity") : undefined
  const scheduleIntervalError =
    submitted && invalidScheduleInterval ? translate("addItem:errors.intervalDays") : undefined

  const quantityValue = Number(startingStock)
  const invalidQuantity = trackQuantity && !isValidStartingQuantity(startingStock)
  const quantityError =
    submitted && invalidQuantity ? translate("addItem:errors.quantity") : undefined

  const routinePreviewInput = routineInputFromDraft(schedule)
  const dailyPace = routinePreviewInput
    ? scheduleBurnPerDay({
        frequency: routinePreviewInput.frequency,
        quantity: routinePreviewInput.quantity,
        enabled: true,
      })
    : 0
  const estimatedRunwayDays =
    trackQuantity && dailyPace > 0 && Number.isFinite(quantityValue) && quantityValue >= 0
      ? quantityValue / dailyPace
      : undefined

  const submit = () => {
    setSubmitted(true)
    if (
      !name.trim() ||
      !unit.trim() ||
      invalidScheduleQty ||
      invalidScheduleInterval ||
      invalidQuantity
    ) {
      return
    }

    const parsedPackSize = Number(packSize)
    const safePackSize =
      Number.isFinite(parsedPackSize) && parsedPackSize >= 1 ? parsedPackSize : 10

    const item = addItem({
      name,
      emoji,
      categoryId,
      unit,
      packSize: trackQuantity ? safePackSize : undefined,
      startingStock: trackQuantity ? quantityValue : undefined,
      trackingMode: trackQuantity ? "inventory" : "consumption",
      lowRunwayDays,
      note: note.trim() || undefined,
    })

    if (routinePreviewInput) {
      addRoutine({ itemId: item.id, ...routinePreviewInput })
    }

    // Straight to the detail screen — the first thing worth showing someone after
    // they describe a new item is what RunOut now tracks for it.
    navigation.replace("ItemDetail", { itemId: item.id })
  }

  return (
    <Screen
      preset="scroll"
      safeAreaEdges={[]}
      keyboardShouldPersistTaps="handled"
      keyboardBottomOffset={100}
    >
      <ScreenHeader title={translate("addItem:title")} onBack={() => navigation.goBack()} />

      <View style={$form}>
        <TextField
          label={translate("addItem:name")}
          placeholder={translate("addItem:namePlaceholder")}
          value={name}
          onChangeText={setName}
          autoFocus
          returnKeyType="next"
          status={nameError ? "error" : undefined}
          helper={nameError}
        />

        <TextField
          label={translate("addItem:unit")}
          placeholder={translate("addItem:unitPlaceholder")}
          value={unit}
          onChangeText={setUnit}
          autoCapitalize="none"
          autoCorrect={false}
          status={unitError ? "error" : undefined}
          helper={unitError}
        />

        <View
          style={[
            $card,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.separator },
          ]}
        >
          <Text preset="bold" size="sm" style={{ color: theme.colors.text }}>
            {translate("addItem:scheduleHeading")}
          </Text>
          <ScheduleEditor
            value={schedule}
            onChange={setSchedule}
            unit={unit}
            allowUnscheduled
            quantityError={scheduleQuantityError}
            intervalError={scheduleIntervalError}
          />
        </View>

        <View
          style={[
            $card,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.separator },
          ]}
        >
          <View style={$switchRow}>
            <View style={$switchCopy}>
              <Text preset="bold" size="sm" style={{ color: theme.colors.text }}>
                {translate("addItem:predefineQuantity")}
              </Text>
              <Text size="xxs" style={{ color: theme.colors.textFaint }}>
                {translate("addItem:predefineQuantityHint")}
              </Text>
            </View>
            <Switch
              value={trackQuantity}
              onValueChange={setTrackQuantity}
              trackColor={{ false: theme.colors.border, true: theme.colors.tint }}
              thumbColor={theme.colors.surface}
            />
          </View>

          {trackQuantity && (
            <View style={$quantityFields}>
              <TextField
                label={translate("addItem:currentQuantity")}
                placeholder="45"
                value={startingStock}
                onChangeText={setStartingStock}
                keyboardType="decimal-pad"
                status={quantityError ? "error" : undefined}
                helper={quantityError}
              />

              <TextField
                label={translate("addItem:packSize")}
                value={packSize}
                onChangeText={setPackSize}
                keyboardType="number-pad"
                helper={translate("addItem:packSizeHint")}
              />

              <View style={$field}>
                <Text preset="formLabel" style={{ color: theme.colors.text }}>
                  {translate("addItem:lowThreshold")}
                </Text>
                <ChoiceChips
                  value={lowRunwayDays}
                  onChange={setLowRunwayDays}
                  options={THRESHOLDS.map((days) => ({
                    value: days,
                    label: translate("addItem:lowThresholdValue", { days }),
                  }))}
                />
              </View>

              {estimatedRunwayDays !== undefined && (
                <Text size="xxs" weight="medium" style={{ color: theme.colors.tint }}>
                  {translate("addItem:runwayPreview", {
                    days: formatRunway(estimatedRunwayDays),
                  })}
                </Text>
              )}
            </View>
          )}
        </View>

        <MoreOptions
          emoji={emoji}
          setEmoji={setEmoji}
          categoryId={categoryId}
          setCategoryId={setCategoryId}
          note={note}
          setNote={setNote}
        />

        <Pressable
          accessibilityRole="button"
          onPress={submit}
          style={({ pressed }) => [
            $save,
            { backgroundColor: theme.colors.tint, opacity: pressed ? 0.88 : 1 },
          ]}
        >
          <Text preset="bold" size="lg" style={{ color: theme.colors.onTint }}>
            {translate("addItem:save")}
          </Text>
        </Pressable>

        <View style={$footerSpace} />
      </View>
    </Screen>
  )
}

function MoreOptions({
  emoji,
  setEmoji,
  categoryId,
  setCategoryId,
  note,
  setNote,
}: {
  emoji: string
  setEmoji: (value: string) => void
  categoryId: CategoryId
  setCategoryId: (value: CategoryId) => void
  note: string
  setNote: (value: string) => void
}) {
  const { theme } = useAppTheme()
  const [expanded, setExpanded] = useState(false)

  return (
    <View style={$options}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((value) => !value)}
        style={({ pressed }) => [
          $optionsToggle,
          { borderColor: theme.colors.border, opacity: pressed ? 0.7 : 1 },
        ]}
      >
        <View style={$optionsCopy}>
          <Text preset="bold" size="sm" style={{ color: theme.colors.text }}>
            {translate("addItem:moreOptions")}
          </Text>
          {!expanded && (
            <Text size="xxs" style={{ color: theme.colors.textFaint }}>
              {translate("addItem:moreOptionsHint")}
            </Text>
          )}
        </View>
        <Text size="sm" style={{ color: theme.colors.tint }}>
          {expanded ? "−" : "+"}
        </Text>
      </Pressable>

      {expanded && (
        <View style={[$optionsContent, { borderLeftColor: theme.colors.border }]}>
          <View style={$field}>
            <Text preset="formLabel" style={{ color: theme.colors.text }}>
              {translate("addItem:emoji")}
            </Text>
            <MarkPicker value={emoji} onChange={setEmoji} />
          </View>

          <View style={$field}>
            <Text preset="formLabel" style={{ color: theme.colors.text }}>
              {translate("addItem:category")}
            </Text>
            <ChoiceChips
              value={categoryId}
              onChange={setCategoryId}
              options={CATEGORIES.map((category) => ({
                value: category.id,
                label: category.label,
                glyph: CATEGORY_GLYPH[category.id],
              }))}
            />
          </View>

          <TextField
            label={translate("addItem:note")}
            placeholder={translate("addItem:notePlaceholder")}
            value={note}
            onChangeText={setNote}
            multiline
          />
        </View>
      )}
    </View>
  )
}

const $form: ViewStyle = {
  paddingHorizontal: spacing.md,
  gap: spacing.md,
}

const $field: ViewStyle = { gap: spacing.xs }

const $card: ViewStyle = {
  padding: spacing.md,
  borderRadius: spacing.md,
  borderWidth: 1,
  gap: spacing.sm,
}

const $switchRow: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  gap: spacing.sm,
}

const $switchCopy: ViewStyle = {
  flex: 1,
  gap: 2,
}

const $quantityFields: ViewStyle = {
  gap: spacing.md,
  paddingTop: spacing.xs,
}

const $options: ViewStyle = { gap: spacing.sm }

const $optionsToggle: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "space-between",
  padding: spacing.sm,
  borderWidth: 1,
  borderRadius: spacing.md,
}

const $optionsCopy: ViewStyle = { flex: 1, gap: spacing.xxxs }

const $optionsContent: ViewStyle = {
  gap: spacing.md,
  padding: spacing.sm,
  borderLeftWidth: 2,
}

const $save: ViewStyle = {
  alignItems: "center",
  justifyContent: "center",
  paddingVertical: spacing.md,
  borderRadius: 16,
  minHeight: 60,
}

const $footerSpace: ViewStyle = { height: spacing.xl }
