import { useState } from "react"
import { Pressable, View, type TextStyle, type ViewStyle } from "react-native"
import { useNavigation } from "@react-navigation/native"

import { Glyph } from "@/components/Glyph"
import { ChoiceChips, MarkPicker } from "@/components/MarkPicker"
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
import { useAppTheme } from "@/theme/context"
import { spacing } from "@/theme/spacing"

/**
 * Editing an item's description.
 *
 * Deliberately missing here: stock. Changing how many you have is an event in the
 * ledger and lives on the detail screen, where it reads as "the shelf says 6".
 * This screen only edits the *definition* — what the thing is and how it should be
 * counted — which is why "Save" here never touches history.
 */

const THRESHOLDS = [2, 3, 5, 7, 14, 21]

interface EditItemScreenProps extends AppStackScreenProps<"EditItem"> {}

export function EditItemScreen({ route }: EditItemScreenProps) {
  const { theme } = useAppTheme()
  const navigation = useNavigation<AppStackScreenProps<"EditItem">["navigation"]>()
  const { itemFor, updateItem, archiveItem } = useRunout()

  const item = itemFor(route.params.itemId)

  const [name, setName] = useState(item?.name ?? "")
  const [emoji, setEmoji] = useState(item?.emoji ?? "📦")
  const [unit, setUnit] = useState(item?.unit ?? "")
  const [packSize, setPackSize] = useState(String(item?.packSize ?? 1))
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
  const packError =
    submitted && !(Number(packSize) >= 1) ? translate("addItem:errors.packSize") : undefined

  const save = () => {
    setSubmitted(true)
    if (!name.trim() || !unit.trim() || !(Number(packSize) >= 1)) return

    updateItem(item.id, {
      name,
      emoji,
      unit,
      packSize: Number(packSize),
      lowRunwayDays,
      categoryId,
      note: note.trim() || undefined,
    })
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
