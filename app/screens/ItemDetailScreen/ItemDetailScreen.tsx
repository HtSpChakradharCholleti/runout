import { useState } from "react"
import { Pressable, View, type TextStyle, type ViewStyle } from "react-native"
import { useNavigation } from "@react-navigation/native"

import { EmptyState } from "@/components/EmptyState"
import { Glyph } from "@/components/Glyph"
import { RunwayGauge } from "@/components/RunwayGauge"
import { Screen } from "@/components/Screen"
import { HeaderButton, ScreenHeader } from "@/components/ScreenHeader"
import { StatusPill } from "@/components/StatusPill"
import { Text } from "@/components/Text"
import { UseButton } from "@/components/UseButton"
import { useRunout } from "@/context/RunoutContext"
import { CATEGORY_GLYPH, type Gly } from "@/domain/glyphs"
import { formatRunway, formatUnits, stockFraction, warningFraction } from "@/domain/runway"
import { categoryFor } from "@/domain/seed"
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
  } = useRunout()

  const { itemId } = route.params
  const item = itemFor(itemId)
  const runway = runwayFor(itemId)

  const [showCorrection, setShowCorrection] = useState(false)
  const [correction, setCorrection] = useState<number | null>(null)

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
  const onHand = out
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

          <RunwayGauge
            fraction={stockFraction(runway, item.packSize)}
            color={tone.color}
            threshold={warningFraction(runway, item)}
            height={14}
            style={$gauge}
          />

          <Text size="xs" style={{ color: theme.colors.textDim, marginTop: spacing.xs }}>
            {out && runway.lastRanOutAt
              ? translate("item:runway.outSince", { date: formatRelativeDay(runway.lastRanOutAt) })
              : runway.projectedEmptyAt
                ? translate("item:runway.projectionDate", {
                    date: formatRelativeDay(runway.projectedEmptyAt),
                  })
                : translate("item:runway.learning")}
          </Text>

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

          <View style={$undoRow}>
            <UndoLink
              label={translate("item:actions.undoUse")}
              enabled={!!runway.lastUseAt}
              onPress={() => undoLastUse(itemId)}
            />
            <UndoLink
              label={translate("item:actions.undoRefill")}
              enabled={!!runway.lastRefillAt}
              onPress={() => undoLastRefill(itemId)}
            />
          </View>
        </View>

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

        {showCorrection && (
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
          <ListRow
            label={translate("item:detail.lowThreshold")}
            detail={translate("item:detail.lowThresholdValue", { days: item.lowRunwayDays })}
            onPress={() => navigation.navigate("EditItem", { itemId })}
            theme={theme}
          />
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
