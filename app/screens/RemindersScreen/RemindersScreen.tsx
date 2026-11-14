import { useEffect, useMemo, useState } from "react"
import { Linking, Pressable, Switch, View, type TextStyle, type ViewStyle } from "react-native"

import { Glyph } from "@/components/Glyph"
import { Screen } from "@/components/Screen"
import { ScreenHeader } from "@/components/ScreenHeader"
import { Text } from "@/components/Text"
import { useRunout } from "@/context/RunoutContext"
import type { Gly } from "@/domain/glyphs"
import { formatRunway } from "@/domain/runway"
import { translate } from "@/i18n/translate"
import type { AppStackScreenProps } from "@/navigators/navigationTypes"
import { useAppTheme } from "@/theme/context"
import { spacing } from "@/theme/spacing"
import { formatRelativeDay } from "@/utils/formatRelative"
import { load, save } from "@/utils/storage"

/**
 * What RunOut should interrupt you about.
 *
 * Two independent decisions live here: *which* items may notify, and *when* the
 * daily check happens. Both are stored on-device — this app has no account and no
 * server, so a reminder is a preference plus a projection, never a push from us.
 *
 * The preference layer is complete and works. Actual delivery needs a notifier:
 * `NOTIFICATIONS_INSTALLED` reports whether this build has one, and when it doesn't
 * the screen says so in `PermissionCard` instead of pretending a toggle armed
 * anything. Turning that on is a one-line dependency plus a scheduler — see the
 * note above the flag.
 */

const PREFS_KEY = "runout.reminders.v1"

interface ReminderPrefs {
  /** item ids the user opted in to; absent means "all items", the default */
  muted: string[]
  /** hour of the daily check, 0-23 */
  hour: number
  minute: number
  /** fire the moment something hits zero, rather than waiting for the check */
  instant: boolean
}

const DEFAULT_PREFS: ReminderPrefs = { muted: [], hour: 9, minute: 0, instant: true }

function loadPrefs(): ReminderPrefs {
  return { ...DEFAULT_PREFS, ...(load<Partial<ReminderPrefs>>(PREFS_KEY) ?? {}) }
}

interface RemindersScreenProps extends AppStackScreenProps<"Reminders"> {}

export function RemindersScreen(_props: RemindersScreenProps) {
  const { theme } = useAppTheme()
  const { runways, itemFor } = useRunout()
  const [prefs, setPrefs] = useState<ReminderPrefs>(loadPrefs)

  useEffect(() => {
    save(PREFS_KEY, prefs)
  }, [prefs])

  const toggleItem = (itemId: string, on: boolean) => {
    setPrefs((p) => ({
      ...p,
      muted: on ? p.muted.filter((id) => id !== itemId) : [...p.muted, itemId],
    }))
  }

  const watchList = useMemo(
    () =>
      runways
        .filter((r) => !prefs.muted.includes(r.itemId))
        .sort((a, b) => (a.projectedEmptyAt ?? Infinity) - (b.projectedEmptyAt ?? Infinity)),
    [prefs.muted, runways],
  )

  // Only items that will actually land somewhere worth announcing. "Sorted" items
  // with months of runway would fill the schedule with noise.
  const upcoming = useMemo(
    () =>
      watchList
        .filter((r) => r.status === "gone" || r.status === "low")
        .slice(0, 4)
        .map((r) => ({ runway: r, item: itemFor(r.itemId) }))
        .filter(
          (x): x is { runway: (typeof watchList)[number]; item: NonNullable<typeof x.item> } =>
            !!x.item,
        ),
    [itemFor, watchList],
  )

  return (
    <Screen preset="scroll" safeAreaEdges={[]}>
      <ScreenHeader
        title={translate("reminders:title")}
        subtitle={translate("reminders:subtitle")}
        onBack={() => undefined}
      />

      <View style={$body}>
        <PermissionCard />

        <View style={$section}>
          <Text preset="bold" size="sm" style={{ color: theme.colors.text }}>
            {translate("reminders:schedule.heading")}
          </Text>
          {upcoming.length === 0 ? (
            <Text size="xs" style={{ color: theme.colors.textDim }}>
              {translate("reminders:schedule.empty")}
            </Text>
          ) : (
            upcoming.map(({ runway, item }) => (
              <View
                key={runway.itemId}
                style={[
                  $upcoming,
                  { backgroundColor: theme.colors.surface, borderColor: theme.colors.separator },
                ]}
              >
                <View style={[$mark, { backgroundColor: theme.colors.surfaceRaised }]}>
                  <Text size="md" style={$markGlyph}>
                    {item.emoji}
                  </Text>
                </View>
                <View style={$upcomingBody}>
                  <Text
                    size="sm"
                    weight="medium"
                    numberOfLines={1}
                    style={{ color: theme.colors.text }}
                  >
                    {item.name}
                  </Text>
                  <Text size="xs" numberOfLines={1} style={{ color: theme.colors.textDim }}>
                    {runway.status === "gone"
                      ? translate("item:runway.out")
                      : translate("item:runway.daysLeft", { days: formatRunway(runway.daysLeft) })}
                    {runway.projectedEmptyAt
                      ? ` · ${formatRelativeDay(runway.projectedEmptyAt)}`
                      : ""}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>

        <DeliveryCard prefs={prefs} onChange={(patch) => setPrefs((p) => ({ ...p, ...patch }))} />

        <View style={$section}>
          <Text preset="bold" size="sm" style={{ color: theme.colors.text }}>
            {translate("reminders:perItem.label")}
          </Text>
          <Text size="xxs" style={{ color: theme.colors.textFaint }}>
            {translate("reminders:perItem.hint")}
          </Text>

          {watchList.length === 0 && prefs.muted.length === 0 ? (
            <Text size="xs" style={{ color: theme.colors.textDim }}>
              {translate("shelf:empty.content")}
            </Text>
          ) : (
            runways.map((r) => {
              const item = itemFor(r.itemId)
              if (!item) return null
              const on = !prefs.muted.includes(r.itemId)
              return (
                <View key={r.itemId} style={[$itemRow, { borderColor: theme.colors.separator }]}>
                  <Text
                    size="sm"
                    numberOfLines={1}
                    style={[$rowLabel, { color: theme.colors.text }]}
                  >
                    {`${item.emoji}  ${item.name}`}
                  </Text>
                  <Switch
                    value={on}
                    onValueChange={(next) => toggleItem(r.itemId, next)}
                    trackColor={{ false: theme.colors.border, true: theme.colors.tint }}
                    thumbColor={theme.colors.surface}
                  />
                </View>
              )
            })
          )}
        </View>

        <View style={$footerSpace} />
      </View>
    </Screen>
  )
}

/**
 * Whether this build can deliver a notification.
 *
 * `expo-notifications` is not in package.json, so nothing can be scheduled and the
 * system permission prompt cannot be requested. This is a build fact, not a runtime
 * one — Metro resolves imports at bundle time, so a runtime "is the module there?"
 * probe could only ever return one answer anyway. Flipping it to `true` means: add
 * `npx expo install expo-notifications`, request permission on first opt-in, and
 * implement the scheduler the schedule list above already describes.
 */
const NOTIFICATIONS_INSTALLED: boolean = false

function PermissionCard() {
  const { theme } = useAppTheme()
  const available = NOTIFICATIONS_INSTALLED

  return (
    <View
      style={[
        $card,
        { backgroundColor: theme.colors.surface, borderColor: theme.colors.separator },
      ]}
    >
      <Text preset="bold" size="sm" style={{ color: theme.colors.text }}>
        {available
          ? translate("reminders:permission.heading")
          : translate("reminders:permission.notInstalled.heading")}
      </Text>
      <Text size="xs" style={{ color: theme.colors.textDim, marginTop: spacing.xxs }}>
        {available
          ? translate("reminders:permission.body")
          : translate("reminders:permission.notInstalled.body")}
      </Text>
      {available && (
        <Pressable
          accessibilityRole="button"
          onPress={() => Linking.openSettings().catch(() => {})}
          style={({ pressed }) => [
            $action,
            { backgroundColor: theme.colors.tint, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <Text preset="bold" size="xs" style={{ color: theme.colors.onTint }}>
            {translate("reminders:permission.denied.openSettings")}
          </Text>
        </Pressable>
      )}
    </View>
  )
}

function DeliveryCard({
  prefs,
  onChange,
}: {
  prefs: ReminderPrefs
  onChange: (patch: Partial<ReminderPrefs>) => void
}) {
  const { theme } = useAppTheme()

  const bumpHour = (delta: number) => onChange({ hour: (prefs.hour + delta + 24) % 24 })

  return (
    <View
      style={[
        $card,
        { backgroundColor: theme.colors.surface, borderColor: theme.colors.separator },
      ]}
    >
      <Text preset="bold" size="sm" style={{ color: theme.colors.text }}>
        {translate("reminders:settings.heading")}
      </Text>

      <View style={$timeRow}>
        <Text size="sm" style={[$rowLabel, { color: theme.colors.text }]}>
          {translate("reminders:settings.dailyTime")}
        </Text>
        <TimeStepper glyph="minus" onPress={() => bumpHour(-1)} />
        <Text preset="bold" size="md" style={[$clock, { color: theme.colors.text }]}>
          {`${String(prefs.hour).padStart(2, "0")}:${String(prefs.minute).padStart(2, "0")}`}
        </Text>
        <TimeStepper glyph="plus" onPress={() => bumpHour(1)} />
      </View>

      <Text size="xxs" style={{ color: theme.colors.textFaint }}>
        {translate("reminders:settings.dailyTimeHint")}
      </Text>

      <View style={$instantRow}>
        <Text size="sm" style={[$rowLabel, { color: theme.colors.text }]}>
          {translate("reminders:settings.always")}
        </Text>
        <Switch
          value={prefs.instant}
          onValueChange={(instant) => onChange({ instant })}
          trackColor={{ false: theme.colors.border, true: theme.colors.tint }}
          thumbColor={theme.colors.surface}
        />
      </View>
    </View>
  )
}

/** hour nudges by glyph rather than a "+" character, matching the log stepper */
function TimeStepper({ glyph, onPress }: { glyph: Gly; onPress: () => void }) {
  const { theme } = useAppTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        glyph === "minus" ? translate("runway:decreaseAmount") : translate("runway:increaseAmount")
      }
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [
        $stepper,
        {
          borderColor: theme.colors.border,
          backgroundColor: theme.colors.surfaceRaised,
          opacity: pressed ? 0.6 : 1,
        },
      ]}
    >
      <Glyph name={glyph} color={theme.colors.text} size={16} />
    </Pressable>
  )
}

const $body: ViewStyle = {
  paddingHorizontal: spacing.md,
  gap: spacing.lg,
}

const $section: ViewStyle = { gap: spacing.xs }

const $card: ViewStyle = {
  padding: spacing.md,
  borderRadius: spacing.md,
  borderWidth: 1,
  gap: spacing.xs,
}

const $upcoming: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  gap: spacing.sm,
  padding: spacing.sm,
  borderRadius: spacing.md,
  borderWidth: 1,
  marginTop: spacing.xs,
}

/** the schedule row's mark matches ItemRow's so an item looks alike on every screen */
const $mark: ViewStyle = {
  width: 36,
  height: 36,
  borderRadius: 11,
  alignItems: "center",
  justifyContent: "center",
}

const $markGlyph: TextStyle = { lineHeight: 26 }

const $upcomingBody: ViewStyle = { flex: 1, gap: 2 }

const $action: ViewStyle = {
  alignSelf: "flex-start",
  marginTop: spacing.xs,
  paddingHorizontal: spacing.md,
  paddingVertical: spacing.xs,
  borderRadius: 999,
}

const $itemRow: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  gap: spacing.sm,
  paddingVertical: spacing.xs,
  borderBottomWidth: 1,
}

/** the label owns the row's width so a trailing control never gets pushed off */
const $rowLabel: TextStyle = { flex: 1 }

/** fixed width keeps the time from shifting under the steppers either side of it */
const $clock: TextStyle = {
  minWidth: 72,
  textAlign: "center",
}

const $timeRow: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  gap: spacing.sm,
}

const $stepper: ViewStyle = {
  width: 34,
  height: 34,
  borderRadius: 17,
  borderWidth: 1,
  alignItems: "center",
  justifyContent: "center",
}

const $instantRow: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  gap: spacing.sm,
  marginTop: spacing.xs,
}

const $footerSpace: ViewStyle = { height: spacing.xxl }
