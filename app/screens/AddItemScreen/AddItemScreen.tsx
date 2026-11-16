import { useState } from "react"
import { Pressable, View, type ViewStyle } from "react-native"

import { ChoiceChips, MarkPicker } from "@/components/MarkPicker"
import { Screen } from "@/components/Screen"
import { ScreenHeader } from "@/components/ScreenHeader"
import { Text } from "@/components/Text"
import { TextField } from "@/components/TextField"
import { useRunout } from "@/context/RunoutContext"
import { CATEGORY_GLYPH } from "@/domain/glyphs"
import { MARK_FALLBACK } from "@/domain/marks"
import { CATEGORIES } from "@/domain/seed"
import type { CategoryId } from "@/domain/types"
import { translate } from "@/i18n/translate"
import type { AppStackScreenProps } from "@/navigators/navigationTypes"
import { useAppTheme } from "@/theme/context"
import { spacing } from "@/theme/spacing"

import { isValidStartingQuantity } from "./addItemValidation"

/**
 * Creating an item.
 *
 * The first pass is deliberately small: name, unit, and current quantity.
 * Metadata remains available, but does not compete with the action of starting
 * to track something.
 */

const THRESHOLDS = [2, 3, 5, 7, 14]

interface AddItemScreenProps extends AppStackScreenProps<"AddItem"> {}

export function AddItemScreen({ navigation }: AddItemScreenProps) {
  const { theme } = useAppTheme()
  const { addItem } = useRunout()

  const [name, setName] = useState("")
  const [emoji, setEmoji] = useState(MARK_FALLBACK)
  const [unit, setUnit] = useState("")
  const [trackingMode, setTrackingMode] = useState<"inventory" | "consumption">("inventory")
  const [packSize, setPackSize] = useState("10")
  const [startingStock, setStartingStock] = useState("1")
  const [lowRunwayDays, setLowRunwayDays] = useState(5)
  const [categoryId, setCategoryId] = useState<CategoryId>("kitchen")
  const [note, setNote] = useState("")
  const [submitted, setSubmitted] = useState(false)

  const nameError = submitted && !name.trim() ? translate("addItem:errors.name") : undefined
  const unitError = submitted && !unit.trim() ? translate("addItem:errors.unit") : undefined
  const quantityValue = Number(startingStock)
  const invalidQuantity = !isValidStartingQuantity(startingStock)
  const quantityError =
    submitted && invalidQuantity ? translate("addItem:errors.quantity") : undefined

  const submit = () => {
    setSubmitted(true)
    if (!name.trim() || !unit.trim() || (trackingMode === "inventory" && invalidQuantity)) return

    const parsedPackSize = Number(packSize)
    const safePackSize =
      Number.isFinite(parsedPackSize) && parsedPackSize >= 1 ? parsedPackSize : 10

    const item = addItem({
      name,
      emoji,
      categoryId,
      unit,
      packSize: trackingMode === "inventory" ? safePackSize : undefined,
      startingStock: trackingMode === "inventory" ? quantityValue : undefined,
      trackingMode,
      lowRunwayDays,
      note: note.trim() || undefined,
    })

    // Straight to the detail screen — the first thing worth showing someone after
    // they describe a new item is what RunOut now thinks about it.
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

        {trackingMode === "inventory" && (
          <TextField
            label={translate("addItem:currentQuantity")}
            placeholder="45"
            value={startingStock}
            onChangeText={setStartingStock}
            keyboardType="decimal-pad"
            status={quantityError ? "error" : undefined}
            helper={quantityError}
          />
        )}

        <View style={$field}>
          <Text preset="formLabel" style={{ color: theme.colors.text }}>
            {translate("addItem:trackingMode")}
          </Text>
          <ChoiceChips
            value={trackingMode}
            onChange={setTrackingMode}
            options={[
              {
                value: "inventory",
                label: translate("addItem:inventoryMode"),
              },
              {
                value: "consumption",
                label: translate("addItem:consumptionMode"),
              },
            ]}
          />
          <Text size="xxs" style={{ color: theme.colors.textFaint }}>
            {trackingMode === "inventory"
              ? translate("addItem:inventoryModeHint")
              : translate("addItem:consumptionModeHint")}
          </Text>
        </View>

        <MoreOptions
          emoji={emoji}
          setEmoji={setEmoji}
          packSize={packSize}
          trackingMode={trackingMode}
          setPackSize={setPackSize}
          categoryId={categoryId}
          setCategoryId={setCategoryId}
          lowRunwayDays={lowRunwayDays}
          setLowRunwayDays={setLowRunwayDays}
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
  packSize,
  trackingMode,
  setPackSize,
  categoryId,
  setCategoryId,
  lowRunwayDays,
  setLowRunwayDays,
  note,
  setNote,
}: {
  emoji: string
  setEmoji: (value: string) => void
  packSize: string
  trackingMode: "inventory" | "consumption"
  setPackSize: (value: string) => void
  categoryId: CategoryId
  setCategoryId: (value: CategoryId) => void
  lowRunwayDays: number
  setLowRunwayDays: (value: number) => void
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
        <View style={$optionsContent}>
          <View style={$field}>
            <Text preset="formLabel" style={{ color: theme.colors.text }}>
              {translate("addItem:emoji")}
            </Text>
            <MarkPicker value={emoji} onChange={setEmoji} />
          </View>

          {trackingMode === "inventory" && (
            <TextField
              label={translate("addItem:packSize")}
              value={packSize}
              onChangeText={setPackSize}
              keyboardType="number-pad"
              helper={translate("addItem:packSizeHint")}
            />
          )}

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

          {trackingMode === "inventory" && (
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
          )}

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
