import { useState } from "react"
import { Pressable, Switch, View, type TextStyle, type ViewStyle } from "react-native"
import { useNavigation } from "@react-navigation/native"

import { Glyph } from "@/components/Glyph"
import { ChoiceChips, MarkPicker } from "@/components/MarkPicker"
import {
  draftFromRoutine,
  routineInputFromDraft,
  ScheduleEditor,
  type ScheduleDraft,
} from "@/components/ScheduleEditor"
import { Screen } from "@/components/Screen"
import { HeaderButton, ScreenHeader } from "@/components/ScreenHeader"
import { Text } from "@/components/Text"
import { TextField } from "@/components/TextField"
import { useRunout } from "@/context/RunoutContext"
import { CATEGORY_GLYPH } from "@/domain/glyphs"
import { CATEGORIES } from "@/domain/seed"
import type { CategoryId } from "@/domain/types"
import { translate } from "@/i18n/translate"
import type { AppStackScreenProps } from "@/navigators/navigationTypes"
import {
  isValidIntervalDays,
  isValidPositiveQuantity,
  isValidStartingQuantity,
} from "@/screens/AddItemScreen/addItemValidation"
import { useAppTheme } from "@/theme/context"
import { spacing } from "@/theme/spacing"

/**
 * Editing an item's definition, schedule, and optional predefined quantity settings.
 *
 * Correcting live stock on hand still lives on the detail screen ("the shelf
 * says 6"), while here you can also enable or disable predefined stock tracking
 * and update the item's schedule.
 */

const THRESHOLDS = [2, 3, 5, 7, 14, 21]

interface EditItemScreenProps extends AppStackScreenProps<"EditItem"> {}

export function EditItemScreen({ route }: EditItemScreenProps) {
  const { theme } = useAppTheme()
  const navigation = useNavigation<AppStackScreenProps<"EditItem">["navigation"]>()
  const {
    itemFor,
    runwayFor,
    routineFor,
    updateItem,
    archiveItem,
    addRoutine,
    updateRoutine,
    deleteRoutine,
    setStock,
    clearPredefinedStock,
  } = useRunout()

  const item = itemFor(route.params.itemId)
  const runway = item ? runwayFor(item.id) : undefined
  const routine = item ? routineFor(item.id) : undefined

  const [name, setName] = useState(item?.name ?? "")
  const [emoji, setEmoji] = useState(item?.emoji ?? "📦")
  const [unit, setUnit] = useState(item?.unit ?? "")
  const [schedule, setSchedule] = useState<ScheduleDraft>(() => draftFromRoutine(routine, "none"))
  const [trackQuantity, setTrackQuantity] = useState(runway?.hasPredefinedStock ?? false)
  const [startingStock, setStartingStock] = useState(String(runway?.stock ?? 1))
  const [packSize, setPackSize] = useState(
    String(item?.packSize && item.packSize >= 1 ? item.packSize : 10),
  )
  const [lowRunwayDays, setLowRunwayDays] = useState(item?.lowRunwayDays ?? 5)
  const [categoryId, setCategoryId] = useState<CategoryId>(item?.categoryId ?? "other")
  const [note, setNote] = useState(item?.note ?? "")
  const [submitted, setSubmitted] = useState(false)

  if (!item) {
    return (
      <Screen preset="fixed">
        <View style={$missing}>
          <Text preset="subheading" style={{ color: theme.colors.text }}>
            {translate("item:notFound")}
          </Text>
        </View>
      </Screen>
    )
  }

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

  const needsInitialStock = trackQuantity && !runway?.hasPredefinedStock
  const invalidStarting = needsInitialStock && !isValidStartingQuantity(startingStock)
  const startingError =
    submitted && invalidStarting ? translate("addItem:errors.quantity") : undefined
  const packError =
    submitted && trackQuantity && !(Number(packSize) >= 1)
      ? translate("addItem:errors.packSize")
      : undefined

  const save = () => {
    setSubmitted(true)
    if (
      !name.trim() ||
      !unit.trim() ||
      invalidScheduleQty ||
      invalidScheduleInterval ||
      invalidStarting ||
      (trackQuantity && !(Number(packSize) >= 1))
    ) {
      return
    }

    updateItem(item.id, {
      name,
      emoji,
      unit,
      packSize: trackQuantity ? Number(packSize) : 0,
      trackingMode: trackQuantity ? "inventory" : "consumption",
      lowRunwayDays,
      categoryId,
      note: note.trim() || undefined,
    })

    if (trackQuantity && !runway?.hasPredefinedStock) {
      setStock(item.id, Number(startingStock))
    } else if (!trackQuantity && runway?.hasPredefinedStock) {
      clearPredefinedStock(item.id)
    }

    const routineInput = routineInputFromDraft(schedule)
    if (routineInput) {
      if (routine) updateRoutine(routine.id, routineInput)
      else addRoutine({ itemId: item.id, ...routineInput })
    } else if (routine) {
      deleteRoutine(routine.id)
    }

    navigation.goBack()
  }

  return (
    <Screen preset="scroll" safeAreaEdges={[]} keyboardShouldPersistTaps="handled">
      <ScreenHeader
        title={translate("addItem:editTitle")}
        onBack={() => navigation.goBack()}
        right={
          <HeaderButton filled label={translate("addItem:saveEdit")} onPress={save}>
            <Text preset="bold" size="xs" style={{ color: theme.colors.onTint }}>
              {translate("common:save")}
            </Text>
          </HeaderButton>
        }
      />

      <View style={$form}>
        <TextField
          label={translate("addItem:name")}
          value={name}
          onChangeText={setName}
          status={nameError ? "error" : undefined}
          helper={nameError}
        />

        <View style={$field}>
          <Text preset="formLabel" style={{ color: theme.colors.text }}>
            {translate("addItem:emoji")}
          </Text>
          <MarkPicker value={emoji} onChange={setEmoji} />
        </View>

        <TextField
          label={translate("addItem:unit")}
          value={unit}
          onChangeText={setUnit}
          autoCapitalize="none"
          autoCorrect={false}
          status={unitError ? "error" : undefined}
          helper={unitError ?? translate("addItem:unitHint")}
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
              {needsInitialStock && (
                <TextField
                  label={translate("addItem:currentQuantity")}
                  value={startingStock}
                  onChangeText={setStartingStock}
                  keyboardType="decimal-pad"
                  status={startingError ? "error" : undefined}
                  helper={startingError}
                />
              )}

              <TextField
                label={translate("addItem:packSize")}
                value={packSize}
                onChangeText={setPackSize}
                keyboardType="number-pad"
                status={packError ? "error" : undefined}
                helper={packError ?? translate("addItem:packSizeHint")}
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
            </View>
          )}
        </View>

        <View style={$field}>
          <Text preset="formLabel" style={{ color: theme.colors.text }}>
            {translate("addItem:category")}
          </Text>
          <ChoiceChips
            value={categoryId}
            onChange={setCategoryId}
            options={CATEGORIES.map((c) => ({
              value: c.id,
              label: c.label,
              glyph: CATEGORY_GLYPH[c.id],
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

        <Pressable
          accessibilityRole="button"
          onPress={save}
          style={({ pressed }) => [
            $save,
            { backgroundColor: theme.colors.tint, opacity: pressed ? 0.88 : 1 },
          ]}
        >
          <Text preset="bold" size="lg" style={{ color: theme.colors.onTint }}>
            {translate("addItem:saveEdit")}
          </Text>
        </Pressable>

        <Text size="xxs" style={[$centred, { color: theme.colors.textFaint }]}>
          {translate("item:detail.archiveConfirm")}
        </Text>

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            archiveItem(item.id)
            // Out of edit, out of the item, and back to the shelf it left.
            navigation.popToTop()
          }}
          style={({ pressed }) => [$danger, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Glyph name="archive-outline" color={theme.colors.error} size={17} />
          <Text size="sm" weight="medium" style={{ color: theme.colors.error }}>
            {translate("item:detail.archive")}
          </Text>
        </Pressable>

        <View style={$footerSpace} />
      </View>
    </Screen>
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

const $save: ViewStyle = {
  alignItems: "center",
  justifyContent: "center",
  paddingVertical: spacing.md,
  borderRadius: 16,
  minHeight: 60,
}

const $danger: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "center",
  gap: spacing.xs,
  paddingVertical: spacing.sm,
  borderRadius: spacing.md,
  borderWidth: 1,
  borderColor: "transparent",
}

const $missing: ViewStyle = {
  padding: spacing.lg,
  alignItems: "center",
}

/** the archive confirmation reads as one block, not a left-aligned form field */
const $centred: TextStyle = { textAlign: "center" }

const $footerSpace: ViewStyle = { height: spacing.xl }
