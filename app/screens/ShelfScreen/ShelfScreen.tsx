import { useMemo, useState } from "react"
import { Pressable, ScrollView, View, type TextStyle, type ViewStyle } from "react-native"
import { useNavigation } from "@react-navigation/native"

import { EmptyState } from "@/components/EmptyState"
import { Glyph } from "@/components/Glyph"
import { ItemRow } from "@/components/ItemRow"
import { Screen } from "@/components/Screen"
import { HeaderButton, ScreenHeader } from "@/components/ScreenHeader"
import { Text } from "@/components/Text"
import { TextField } from "@/components/TextField"
import { useRunout } from "@/context/RunoutContext"
import { useTutorial } from "@/context/TutorialContext"
import { BELL_GLYPH, type Gly } from "@/domain/glyphs"
import { CATEGORY_GLYPH } from "@/domain/glyphs"
import { CATEGORIES } from "@/domain/seed"
import { translate } from "@/i18n/translate"
import type { MainTabScreenProps } from "@/navigators/navigationTypes"
import { useAppTheme } from "@/theme/context"
import { spacing } from "@/theme/spacing"

/**
 * The whole shelf, browsable.
 *
 * Runway is ordered by urgency and hides nothing but archived items; Shelf is
 * ordered by where things live and lets you find one specific thing. Same rows,
 * two different questions — "what needs me" versus "where is my oat milk".
 */

type Filter = "all" | "scheduled" | "alerts"

interface ShelfScreenProps extends MainTabScreenProps<"Shelf"> {}

export function ShelfScreen(_props: ShelfScreenProps) {
  const { theme } = useAppTheme()
  const navigation = useNavigation<MainTabScreenProps<"Shelf">["navigation"]>()
  const { items, runwayFor, routineFor, restoreItem, loadStarterKit, isSeeded } = useRunout()
  const { openTutorial } = useTutorial()

  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<Filter>("all")
  const [category, setCategory] = useState<string | null>(null)
  const [showArchived, setShowArchived] = useState(false)

  const active = useMemo(() => items.filter((i) => !i.archivedAt), [items])
  const archived = useMemo(() => items.filter((i) => !!i.archivedAt), [items])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return active.filter((item) => {
      if (category && item.categoryId !== category) return false
      if (q && !`${item.name} ${item.unit} ${item.note ?? ""}`.toLowerCase().includes(q)) {
        return false
      }
      if (filter === "scheduled") {
        if (!runwayFor(item.id)?.hasSchedule) return false
      }
      if (filter === "alerts") {
        const status = runwayFor(item.id)?.status
        if (status !== "gone" && status !== "low") return false
      }
      return true
    })
  }, [active, category, filter, query, runwayFor])

  // Nothing tracked at all — offer the starter shelf, which is the fastest way to
  // see what runway actually looks like before committing to data entry.
  if (items.length === 0) {
    return (
      <Screen preset="scroll" safeAreaEdges={[]}>
        <ScreenHeader
          display
          title={translate("shelf:title")}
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
          heading={translate("shelf:empty.heading")}
          content={translate("shelf:empty.content")}
          button={translate("shelf:empty.action")}
          buttonOnPress={() => navigation.navigate("AddItem")}
        />
        {!isSeeded && (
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
        )}
      </Screen>
    )
  }

  return (
    <Screen preset="scroll" safeAreaEdges={[]} keyboardShouldPersistTaps="handled">
      <ScreenHeader
        display
        title={translate("shelf:title")}
        subtitle={translate("shelf:archived.count", { count: archived.length })}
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
              label={translate("shelf:empty.action")}
              onPress={() => navigation.navigate("AddItem")}
            >
              <Glyph name="plus" color={theme.colors.onTint} size={19} />
            </HeaderButton>
          </View>
        }
      />

      <View style={$body}>
        <TextField
          value={query}
          onChangeText={setQuery}
          placeholder={translate("shelf:searchPlaceholder")}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          clearButtonMode="while-editing"
          inputWrapperStyle={{
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
            borderRadius: spacing.md,
          }}
        />

        <View style={$chips}>
          <Chip active={filter === "all"} onPress={() => setFilter("all")}>
            {translate("shelf:filters.all")}
          </Chip>
          <Chip active={filter === "scheduled"} onPress={() => setFilter("scheduled")}>
            {translate("shelf:filters.scheduled")}
          </Chip>
          <Chip active={filter === "alerts"} onPress={() => setFilter("alerts")}>
            {translate("shelf:filters.alerts")}
          </Chip>
        </View>

        {/*
          Category chips scroll sideways instead of wrapping: eight of them plus the
          filter row would otherwise push the first item below the fold on a small
          phone, and a wrapped chip row shifts position between locales.
        */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={$chipsScroll}
        >
          {CATEGORIES.map((c) => (
            <Chip
              key={c.id}
              glyph={CATEGORY_GLYPH[c.id]}
              active={category === c.id}
              onPress={() => setCategory((current) => (current === c.id ? null : c.id))}
            >
              {c.label}
            </Chip>
          ))}
        </ScrollView>

        {visible.length === 0 ? (
          <Text size="sm" style={[$noMatch, { color: theme.colors.textDim }]}>
            {query
              ? translate("shelf:searchEmpty", { query })
              : translate("shelf:noMatches.content")}
          </Text>
        ) : (
          visible.map((item) => {
            const runway = runwayFor(item.id)
            if (!runway) return null
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                onPress={() => navigation.navigate("ItemDetail", { itemId: item.id })}
                style={({ pressed }) => [
                  $row,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: pressed ? theme.colors.border : theme.colors.separator,
                  },
                ]}
              >
                <ItemRow item={item} runway={runway} routine={routineFor(item.id)} dense />
              </Pressable>
            )
          })
        )}

        {archived.length > 0 && (
          <View style={$archivedBlock}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setShowArchived((v) => !v)}
              style={$archivedToggle}
            >
              <Text size="xs" weight="medium" style={{ color: theme.colors.textDim }}>
                {showArchived ? translate("shelf:archived.hide") : translate("shelf:archived.show")}
                {` · ${archived.length}`}
              </Text>
            </Pressable>

            {showArchived &&
              archived.map((item) => (
                <View key={item.id} style={[$archivedRow, { borderColor: theme.colors.separator }]}>
                  <Text
                    size="sm"
                    numberOfLines={1}
                    style={[$archivedName, { color: theme.colors.textDim }]}
                  >
                    {`${item.emoji}  ${item.name}`}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={translate("shelf:archived.restore")}
                    onPress={() => restoreItem(item.id)}
                    hitSlop={8}
                    style={({ pressed }) => [{ opacity: pressed ? 0.6 : 1 }]}
                  >
                    <Glyph name="restore" color={theme.colors.tint} size={18} />
                  </Pressable>
                </View>
              ))}
          </View>
        )}

        <View style={$footerSpace} />
      </View>
    </Screen>
  )
}

function Chip({
  children,
  glyph,
  active,
  onPress,
}: {
  children: string
  glyph?: Gly
  active: boolean
  onPress: () => void
}) {
  const { theme } = useAppTheme()
  const tint = active ? theme.colors.onTint : theme.colors.textDim
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [
        $chip,
        {
          backgroundColor: active ? theme.colors.tint : theme.colors.surface,
          borderColor: active ? theme.colors.tint : theme.colors.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      {glyph ? <Glyph name={glyph} color={tint} size={15} /> : null}
      <Text size="xs" weight="medium" numberOfLines={1} style={{ color: tint }}>
        {children}
      </Text>
    </Pressable>
  )
}

const $body: ViewStyle = {
  paddingHorizontal: spacing.md,
  gap: spacing.sm,
}

const $headerActions: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  gap: spacing.xs,
}

/** horizontal chip rail — see the note on the category row */
const $chipsScroll: ViewStyle = { gap: spacing.xs, paddingRight: spacing.md }

const $chips: ViewStyle = {
  flexDirection: "row",
  flexWrap: "wrap",
  gap: spacing.xs,
}

/** chips wrap in the filter row; the glyph keeps icon and label on one line */
const $chip: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  gap: spacing.xxs,
  paddingHorizontal: spacing.sm,
  paddingVertical: spacing.xs,
  borderRadius: 999,
  borderWidth: 1,
}

const $row: ViewStyle = {
  padding: spacing.sm,
  borderRadius: spacing.md,
  borderWidth: 1,
}

/** an archived name fills the row up to its Restore control */
const $archivedName: TextStyle = { flex: 1 }

const $noMatch: TextStyle = {
  paddingVertical: spacing.md,
  textAlign: "center",
}

const $archivedBlock: ViewStyle = {
  marginTop: spacing.md,
  gap: spacing.xs,
}

const $archivedToggle: ViewStyle = { paddingVertical: spacing.xxs }

const $archivedRow: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  gap: spacing.sm,
  paddingVertical: spacing.sm,
  paddingHorizontal: spacing.sm,
  borderRadius: spacing.md,
  borderWidth: 1,
  borderStyle: "dashed",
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
