import { useCallback, useEffect, useMemo, useState } from "react"
import { Linking, Pressable, Switch, View, type TextStyle, type ViewStyle } from "react-native"

import { Glyph } from "@/components/Glyph"
import { OtaUpdatesCard } from "@/components/OtaUpdatesCard"
import { Screen } from "@/components/Screen"
import { ScreenHeader } from "@/components/ScreenHeader"
import { Text } from "@/components/Text"
import { useRunout } from "@/context/RunoutContext"
import type { Gly } from "@/domain/glyphs"
import { formatRunway, formatUnits, singularizeUnit } from "@/domain/runway"
import type { LedgerState } from "@/domain/store"
import { translate } from "@/i18n/translate"
import type { AppStackScreenProps } from "@/navigators/navigationTypes"
import {
  getNotificationDiagnostics,
  notificationPermissionGranted,
  requestNotificationPermission,
  sendTestNotification,
  subscribeToNotificationTestUpdates,
  syncNotifications,
  type NotificationDiagnostics,
} from "@/services/notifications"
import { useAppTheme } from "@/theme/context"
import { spacing } from "@/theme/spacing"
import { formatClock, formatRelativeDay } from "@/utils/formatRelative"
import { load, save } from "@/utils/storage"

/**
 * What RunOut should interrupt you about.
 *
 * Two independent decisions live here: *which* items may notify, and *when* the
 * daily check happens. Both are stored on-device — this app has no account and no
 * server, so a reminder is a preference plus a projection, never a push from us.
 *
 * Delivery is local to this device. The permission card enables the OS capability,
 * while the diagnostic card separates scheduling from actual delivery.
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

export function RemindersScreen({ navigation }: RemindersScreenProps) {
  const { theme } = useAppTheme()
  const { runways, itemFor, items, events, routines, occurrences, now } = useRunout()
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

  const upcomingScheduled = useMemo(() => {
    const nextByRoutine = new Map<string, (typeof occurrences)[number]>()
    for (const occ of occurrences) {
      if (occ.status !== "pending") continue
      const at = occ.snoozedUntil ?? occ.scheduledAt
      if (at < now) continue
      const existing = nextByRoutine.get(occ.routineId)
      if (!existing || at < (existing.snoozedUntil ?? existing.scheduledAt)) {
        nextByRoutine.set(occ.routineId, occ)
      }
    }
    return routines
      .filter((r) => r.enabled && r.remindersEnabled && !prefs.muted.includes(r.itemId))
      .map((r) => ({ routine: r, occ: nextByRoutine.get(r.id), item: itemFor(r.itemId) }))
      .filter(
        (
          x,
        ): x is {
          routine: (typeof routines)[number]
          occ: (typeof occurrences)[number]
          item: NonNullable<typeof x.item>
        } => !!x.item && !!x.occ && !x.item.archivedAt,
      )
      .sort(
        (a, b) =>
          (a.occ.snoozedUntil ?? a.occ.scheduledAt) - (b.occ.snoozedUntil ?? b.occ.scheduledAt),
      )
      .slice(0, 4)
  }, [itemFor, now, occurrences, prefs.muted, routines])

  return (
    <Screen preset="scroll" safeAreaEdges={[]}>
      <ScreenHeader
        title={translate("reminders:title")}
        subtitle={translate("reminders:subtitle")}
        onBack={() => navigation.goBack()}
      />

      <View style={$body}>
        <PermissionCard state={{ items, events, routines, occurrences }} />
        <NotificationTestCard />
        <OtaUpdatesCard />

        <View style={$section}>
          <Text preset="bold" size="sm" style={{ color: theme.colors.text }}>
            {translate("reminders:schedule.heading")}
          </Text>
          {upcoming.length === 0 && upcomingScheduled.length === 0 ? (
            <Text size="xs" style={{ color: theme.colors.textDim }}>
              {translate("reminders:schedule.empty")}
            </Text>
          ) : (
            <>
              {upcomingScheduled.map(({ routine, occ, item }) => {
                const when = occ.snoozedUntil ?? occ.scheduledAt
                const unit = routine.quantity === 1 ? singularizeUnit(item.unit) : item.unit
                return (
                  <View
                    key={occ.id}
                    style={[
                      $upcoming,
                      {
                        backgroundColor: theme.colors.surface,
                        borderColor: theme.colors.separator,
                      },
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
                        {`${formatUnits(routine.quantity)} ${unit} · ${formatRelativeDay(when)} · ${formatClock(when)}`}
                      </Text>
                    </View>
                  </View>
                )
              })}
              {upcoming.map(({ runway, item }) => (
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
                        : translate("item:runway.daysLeft", {
                            days: formatRunway(runway.daysLeft),
                          })}
                      {runway.projectedEmptyAt
                        ? ` · ${formatRelativeDay(runway.projectedEmptyAt)}`
                        : ""}
                    </Text>
                  </View>
                </View>
              ))}
            </>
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

function PermissionCard({ state }: { state: LedgerState }) {
  const { theme } = useAppTheme()
  const [available, setAvailable] = useState(false)

  const enable = (): Promise<boolean> =>
    requestNotificationPermission()
      .then((granted) => {
        setAvailable(granted)
        if (granted) return syncNotifications(state).then(() => true)
        return false
      })
      .catch(() => {
        setAvailable(false)
        return false
      })

  useEffect(() => {
    notificationPermissionGranted()
      .then(setAvailable)
      .catch(() => setAvailable(false))
  }, [])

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
          : translate("reminders:permission.denied.heading")}
      </Text>
      <Text size="xs" style={{ color: theme.colors.textDim, marginTop: spacing.xxs }}>
        {available
          ? translate("reminders:permission.body")
          : translate("reminders:permission.denied.body")}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          enable().then((granted) => {
            if (!granted) Linking.openSettings().catch(() => {})
          })
        }
        style={({ pressed }) => [
          $action,
          { backgroundColor: theme.colors.tint, opacity: pressed ? 0.85 : 1 },
        ]}
      >
        <Text preset="bold" size="xs" style={{ color: theme.colors.onTint }}>
          {available
            ? translate("reminders:permission.denied.openSettings")
            : translate("reminders:permission.action")}
        </Text>
      </Pressable>
    </View>
  )
}

function NotificationTestCard() {
  const { theme } = useAppTheme()
  const [diagnostics, setDiagnostics] = useState<NotificationDiagnostics>()
  const [message, setMessage] = useState<string>()

  const refresh = useCallback(() => {
    getNotificationDiagnostics()
      .then(setDiagnostics)
      .catch(() => setDiagnostics(undefined))
  }, [])

  useEffect(() => {
    refresh()
    return subscribeToNotificationTestUpdates(refresh)
  }, [refresh])

  const sendTest = async () => {
    setMessage(undefined)
    const result = await sendTestNotification()
    if (result.status === "scheduled") {
      setMessage(translate("reminders:test.scheduled", { identifier: result.identifier }))
    } else if (result.status === "permission-denied") {
      setMessage(translate("reminders:test.permissionDenied"))
    } else if (result.status === "unsupported") {
      setMessage(translate("reminders:test.unsupported"))
    } else {
      setMessage(translate("reminders:test.failed", { reason: result.reason ?? "unknown error" }))
    }
    refresh()
  }

  const permissionLabel =
    diagnostics?.permission === "granted"
      ? translate("reminders:test.permissionGranted")
      : diagnostics?.permission === "denied"
        ? translate("reminders:test.permissionDenied")
        : diagnostics?.permission === "unsupported"
          ? translate("reminders:test.unsupported")
          : translate("reminders:test.permissionUnknown")

  return (
    <View
      style={[
        $card,
        { backgroundColor: theme.colors.surface, borderColor: theme.colors.separator },
      ]}
    >
      <Text preset="bold" size="sm" style={{ color: theme.colors.text }}>
        {translate("reminders:test.heading")}
      </Text>
      <Text size="xs" style={{ color: theme.colors.textDim, marginTop: spacing.xxs }}>
        {translate("reminders:test.body")}
      </Text>
      <Text size="xxs" style={{ color: theme.colors.textFaint, marginTop: spacing.xs }}>
        {permissionLabel}
        {diagnostics?.channelConfigured === true
          ? ` · ${translate("reminders:test.channelReady")}`
          : diagnostics?.channelConfigured === false
            ? ` · ${translate("reminders:test.channelMissing")}`
            : ""}
      </Text>
      {diagnostics?.lastTest && (
        <Text size="xxs" style={{ color: theme.colors.textFaint }}>
          {translate("reminders:test.lastStatus", {
            status: diagnostics.lastTest.status,
          })}
        </Text>
      )}
      {message && (
        <Text size="xxs" style={{ color: theme.colors.tint }}>
          {message}
        </Text>
      )}
      <Pressable
        accessibilityRole="button"
        onPress={sendTest}
        style={({ pressed }) => [
          $action,
          { backgroundColor: theme.colors.tint, opacity: pressed ? 0.85 : 1 },
        ]}
      >
        <Text preset="bold" size="xs" style={{ color: theme.colors.onTint }}>
          {translate("reminders:test.action")}
        </Text>
      </Pressable>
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
