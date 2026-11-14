import { useState } from "react"
import { Pressable, View, type ViewStyle } from "react-native"

import { ChoiceChips, MarkPicker } from "@/components/MarkPicker"
import { RunwayGauge } from "@/components/RunwayGauge"
import { Screen } from "@/components/Screen"
import { HeaderButton, ScreenHeader } from "@/components/ScreenHeader"
import { Text } from "@/components/Text"
import { TextField } from "@/components/TextField"
import { useRunout } from "@/context/RunoutContext"
import { MARK_FALLBACK } from "@/domain/marks"
import { CATEGORY_GLYPH } from "@/domain/glyphs"
import { CATEGORIES } from "@/domain/seed"
import type { CategoryId } from "@/domain/types"
import { translate } from "@/i18n/translate"
import type { AppStackScreenProps } from "@/navigators/navigationTypes"
import { useAppTheme } from "@/theme/context"
import { spacing } from "@/theme/spacing"

/**
 * Creating an item.
 *
 * Six fields, but only two are truly required — a name and what you count it in.
 * Everything else ships with a plausible default, so adding something takes about
 * ten seconds. RunOut's bet is that a tracked item added in a hurry beats a
 * perfectly-specified one that never got entered.
 */

const THRESHOLDS = [2, 3, 5, 7, 14]

interface AddItemScreenProps extends AppStackScreenProps<"AddItem"> {}

export function AddItemScreen({ navigation }: AddItemScreenProps) {
  const { theme } = useAppTheme()
  const { addItem } = useRunout()

  const [name, setName] = useState("")
  const [emoji, setEmoji] = useState(MARK_FALLBACK)
  const [unit, setUnit] = useState("")
  const [packSize, setPackSize] = useState("10")
  const [startingStock, setStartingStock] = useState("10")
  const [lowRunwayDays, setLowRunwayDays] = useState(5)
  const [categoryId, setCategoryId] = useState<CategoryId>("kitchen")
  const [note, setNote] = useState("")
  const [submitted, setSubmitted] = useState(false)

  const nameError = submitted && !name.trim() ? translate("addItem:errors.name") : undefined
  const unitError = submitted && !unit.trim() ? translate("addItem:errors.unit") : undefined
  const packError =
    submitted && !(Number(packSize) >= 1) ? translate("addItem:errors.packSize") : undefined

  const submit = () => {
    setSubmitted(true)
    if (!name.trim() || !unit.trim() || !(Number(packSize) >= 1)) return

    const item = addItem({
      name,
      emoji,
      categoryId,
      unit,
      packSize: Number(packSize),
      startingStock: Math.max(0, Number(startingStock) || 0),
      lowRunwayDays,
      note: note.trim() || undefined,
    })

    // Straight to the detail screen — the first thing worth showing someone after
    // they describe a new item is what RunOut now thinks about it.
    navigation.replace("ItemDetail", { itemId: item.id })
  }

  const previewFraction = Math.min(
    1,
    Math.max(0, (Number(startingStock) || 0) / Math.max(1, Number(packSize) || 1)),
  )

  return (
    <Screen preset="scroll" safeAreaEdges={[]} keyboardShouldPersistTaps="handled">
      <ScreenHeader
        title={translate("addItem:title")}
        onBack={() => navigation.goBack()}
        right={
          <HeaderButton filled label={translate("addItem:save")} onPress={submit}>
            <Text preset="bold" size="xs" style={{ color: theme.colors.onTint }}>
              {translate("common:done")}
            </Text>
          </HeaderButton>
        }
      />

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

        <View style={$field}>
          <Text preset="formLabel" style={{ color: theme.colors.text }}>
            {translate("addItem:emoji")}
          </Text>
          <MarkPicker value={emoji} onChange={setEmoji} />
        </View>

        <TextField
          label={translate("addItem:unit")}
          placeholder={translate("addItem:unitPlaceholder")}
          value={unit}
          onChangeText={setUnit}
          autoCapitalize="none"
          autoCorrect={false}
          status={unitError ? "error" : undefined}
          helper={unitError ?? translate("addItem:unitHint")}
        />

        <View style={$rowFields}>
          <TextField
            style={$halfField}
            label={translate("addItem:packSize")}
            value={packSize}
            onChangeText={setPackSize}
            keyboardType="number-pad"
            status={packError ? "error" : undefined}
            helper={packError}
          />
          <TextField
            style={$halfField}
            label={translate("addItem:startingStock")}
            value={startingStock}
            onChangeText={setStartingStock}
            keyboardType="number-pad"
            helper={translate("addItem:startingStockHint")}
          />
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

        <TextField
          label={translate("addItem:note")}
          placeholder={translate("addItem:notePlaceholder")}
          value={note}
          onChangeText={setNote}
          multiline
        />

        <View
          style={[
            $preview,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
          ]}
        >
          <Text preset="bold" size="sm" style={{ color: theme.colors.text }}>
            {translate("addItem:preview.heading")}
          </Text>
          <RunwayGauge
            fraction={previewFraction}
            color={theme.colors.runwayUnknown}
            height={10}
            style={{ marginTop: spacing.xs }}
          />
          <Text size="xs" style={{ color: theme.colors.textDim, marginTop: spacing.xs }}>
            {translate("addItem:preview.body")}
          </Text>
        </View>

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

const $form: ViewStyle = {
  paddingHorizontal: spacing.md,
  gap: spacing.md,
}

const $field: ViewStyle = { gap: spacing.xs }

const $rowFields: ViewStyle = {
  flexDirection: "row",
  gap: spacing.sm,
}

const $halfField: ViewStyle = { flex: 1 }

const $preview: ViewStyle = {
  padding: spacing.md,
  borderRadius: spacing.md,
  borderWidth: 1,
}

const $save: ViewStyle = {
  alignItems: "center",
  justifyContent: "center",
  paddingVertical: spacing.md,
  borderRadius: 16,
  minHeight: 60,
}

const $footerSpace: ViewStyle = { height: spacing.xl }
