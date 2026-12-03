import { Platform } from "react-native"
import * as Notifications from "expo-notifications"
import * as TaskManager from "expo-task-manager"

import { upcomingOccurrences } from "@/domain/routines"
import { computeRunway, DAY_MS, formatUnits, singularizeUnit } from "@/domain/runway"
import {
  completeOccurrence,
  emptyLedger,
  skipOccurrence,
  snoozeOccurrence,
  type LedgerState,
} from "@/domain/store"
import { save, storage } from "@/utils/storage"

const NOTIFICATION_TASK = "runout-notification-actions"
const NOTIFICATION_CHANNEL = "runout-routines"
const NOTIFICATION_CATEGORY = "runout-routine"
const TEST_NOTIFICATION_CATEGORY = "runout-test"
const APP_KEY = "runout.ledger.v1"
const TEST_KEY = "runout.notification.test.v1"
const SNOOZE_MS = 15 * 60 * 1000

type RoutineNotificationData = {
  runout: true
  kind: "routine"
  routineId: string
  occurrenceId: string
  itemId: string
}

type ReplenishmentNotificationData = {
  runout: true
  kind: "replenishment"
  itemId: string
}

type TestNotificationData = {
  runout: true
  kind: "test"
  testId: string
}

type RunoutNotificationData =
  | RoutineNotificationData
  | ReplenishmentNotificationData
  | TestNotificationData

export type NotificationPermissionState = "granted" | "denied" | "undetermined" | "unsupported"

export interface NotificationDiagnostics {
  permission: NotificationPermissionState
  channelConfigured: boolean | undefined
  lastTest?: TestNotificationRecord
}

export type NotificationTestListener = () => void

export type TestNotificationResult =
  | { status: "scheduled"; identifier: string }
  | { status: "permission-denied" | "unsupported" | "failed"; reason?: string }

export type TestNotificationAction = "complete" | "snooze" | "skip"

export function testNotificationStatusForAction(
  action: string,
): "completed" | "snoozed" | "skipped" | "opened" {
  if (action === "complete") return "completed"
  if (action === "snooze") return "snoozed"
  if (action === "skip") return "skipped"
  return "opened"
}

export async function dismissNotification(identifier: string): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(identifier).catch(() => {})
  await Notifications.dismissNotificationAsync(identifier).catch(() => {})
}

interface TestNotificationRecord {
  identifier: string
  status: "scheduled" | "delivered" | "opened" | "completed" | "skipped" | "snoozed" | "failed"
  at: number
  updatedAt: number
  lastActionKey?: string
}

let initialized = false
const testListeners = new Set<NotificationTestListener>()

export function subscribeToNotificationTestUpdates(listener: NotificationTestListener): () => void {
  testListeners.add(listener)
  return () => testListeners.delete(listener)
}

if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  })
  TaskManager.defineTask<Notifications.NotificationTaskPayload>(NOTIFICATION_TASK, ({ data }) => {
    if (isNotificationResponse(data)) {
      return processNotificationResponse(data)
    }
    return Promise.resolve(null)
  })
  Notifications.registerTaskAsync(NOTIFICATION_TASK).catch(() => {})
  Notifications.addNotificationResponseReceivedListener((response) => {
    processNotificationResponse(response).catch(() => {})
  })
  Notifications.addNotificationReceivedListener((notification) => {
    const data = notification.request.content.data
    if (isRunoutData(data) && data.kind === "test") {
      updateTestRecord(data.testId, "delivered")
    }
  })
}

export async function initializeNotifications(): Promise<void> {
  if (initialized || Platform.OS === "web") return
  await Promise.all([
    Notifications.setNotificationCategoryAsync(
      NOTIFICATION_CATEGORY,
      [
        {
          identifier: "complete",
          buttonTitle: "Done",
          options: { opensAppToForeground: false },
        },
        {
          identifier: "snooze",
          buttonTitle: "Remind me later",
          options: { opensAppToForeground: false },
        },
        {
          identifier: "skip",
          buttonTitle: "Skip today",
          options: { opensAppToForeground: false },
        },
      ],
      { allowAnnouncement: false },
    ),
    Notifications.setNotificationCategoryAsync(
      TEST_NOTIFICATION_CATEGORY,
      [
        {
          identifier: "complete",
          buttonTitle: "Test complete",
          options: { opensAppToForeground: false },
        },
        {
          identifier: "snooze",
          buttonTitle: "Test snooze",
          options: { opensAppToForeground: false },
        },
        {
          identifier: "skip",
          buttonTitle: "Test skip",
          options: { opensAppToForeground: false },
        },
      ],
      { allowAnnouncement: false },
    ),
    Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNEL, {
      name: "Routine reminders",
      description: "Scheduled reminders to complete consumption routines",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 150, 250],
    }),
  ])
  initialized = true
  const lastResponse = await Notifications.getLastNotificationResponseAsync()
  if (lastResponse) {
    await processNotificationResponse(lastResponse)
    await Notifications.clearLastNotificationResponseAsync()
  }
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === "web") return false
  await initializeNotifications()
  const current = await Notifications.getPermissionsAsync()
  const allowed =
    current.granted || current.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
  if (allowed) return true
  const requested = await Notifications.requestPermissionsAsync()
  return (
    requested.granted || requested.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
  )
}

export async function notificationPermissionGranted(): Promise<boolean> {
  if (Platform.OS === "web") return false
  await initializeNotifications()
  const permissions = await Notifications.getPermissionsAsync()
  return (
    permissions.granted ||
    permissions.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
  )
}

export async function getNotificationDiagnostics(): Promise<NotificationDiagnostics> {
  if (Platform.OS === "web") return { permission: "unsupported", channelConfigured: undefined }
  await initializeNotifications()
  const permissions = await Notifications.getPermissionsAsync()
  let permission: NotificationPermissionState = "undetermined"
  if (permissions.granted) permission = "granted"
  else if (!permissions.canAskAgain || permissions.status === "denied") permission = "denied"

  let channelConfigured: boolean | undefined
  if (Platform.OS === "android") {
    const channel = await Notifications.getNotificationChannelAsync(NOTIFICATION_CHANNEL)
    channelConfigured = !!channel && channel.importance > Notifications.AndroidImportance.NONE
  }

  return { permission, channelConfigured, lastTest: readTestRecord() }
}

export async function sendTestNotification(): Promise<TestNotificationResult> {
  if (Platform.OS === "web") return { status: "unsupported", reason: "web" }

  try {
    const diagnostics = await getNotificationDiagnostics()
    if (diagnostics.permission !== "granted") {
      return { status: "permission-denied", reason: diagnostics.permission }
    }

    const identifier = `runout:test:${Date.now()}`
    const now = Date.now()
    await Notifications.scheduleNotificationAsync({
      identifier,
      content: {
        title: "RunOut notification test",
        body: "RunOut test notification — notifications are working.",
        categoryIdentifier: TEST_NOTIFICATION_CATEGORY,
        data: { runout: true, kind: "test", testId: identifier } satisfies TestNotificationData,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(now + 2000),
        channelId: NOTIFICATION_CHANNEL,
      },
    })
    writeTestRecord({ identifier, status: "scheduled", at: now, updatedAt: now })
    return { status: "scheduled", identifier }
  } catch (error) {
    return {
      status: "failed",
      reason: error instanceof Error ? error.message : "unknown",
    }
  }
}

export async function syncNotifications(state: LedgerState): Promise<void> {
  if (Platform.OS === "web") return
  await initializeNotifications()
  const permissions = await Notifications.getPermissionsAsync()
  const permitted =
    permissions.granted ||
    permissions.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
  if (!permitted) return

  const scheduled = await Notifications.getAllScheduledNotificationsAsync()
  await Promise.all(
    scheduled
      .filter((request) => isRunoutData(request.content.data))
      .map((request) => Notifications.cancelScheduledNotificationAsync(request.identifier)),
  )

  const now = Date.now()
  const occurrences = upcomingOccurrences(state.routines, state.occurrences, now, 30, {
    remindersOnly: true,
  })
  const itemById = new Map(state.items.map((item) => [item.id, item]))

  for (const occurrence of occurrences) {
    const item = itemById.get(occurrence.itemId)
    const routine = state.routines.find((candidate) => candidate.id === occurrence.routineId)
    if (!item || item.archivedAt || !routine || occurrence.status !== "pending") continue
    const triggerAt = occurrence.snoozedUntil ?? occurrence.scheduledAt
    if (triggerAt <= now) continue
    const displayUnit = routine.quantity === 1 ? singularizeUnit(item.unit) : item.unit
    await Notifications.scheduleNotificationAsync({
      identifier: occurrence.id,
      content: {
        title: `Time for ${item.name}`,
        body: `Log ${formatUnits(routine.quantity)} ${displayUnit}.`,
        categoryIdentifier: NOTIFICATION_CATEGORY,
        data: {
          runout: true,
          kind: "routine",
          routineId: routine.id,
          occurrenceId: occurrence.id,
          itemId: item.id,
        } satisfies RoutineNotificationData,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(triggerAt),
        channelId: NOTIFICATION_CHANNEL,
      },
    })
  }

  for (const item of state.items.filter((candidate) => !candidate.archivedAt)) {
    const runway = computeRunway(item, state.events, now, state.routines)
    if (runway.status !== "low" && runway.status !== "gone") continue
    const at = runway.projectedEmptyAt
      ? Math.max(now + 1000, runway.projectedEmptyAt - item.lowRunwayDays * DAY_MS)
      : now + 1000
    if (at <= now) continue
    await Notifications.scheduleNotificationAsync({
      identifier: `replenishment:${item.id}`,
      content: {
        title: `${item.name} is running low`,
        body: "Consider buying or refilling it.",
        data: {
          runout: true,
          kind: "replenishment",
          itemId: item.id,
        } satisfies ReplenishmentNotificationData,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(at),
        channelId: NOTIFICATION_CHANNEL,
      },
    })
  }
}

export async function cancelNotificationsForItem(itemId: string): Promise<void> {
  if (Platform.OS === "web") return
  const scheduled = await Notifications.getAllScheduledNotificationsAsync()
  await Promise.all(
    scheduled
      .filter((request) => {
        const data = request.content.data as {
          runout?: boolean
          kind?: string
          itemId?: string
        }
        return data.runout === true && data.kind !== "test" && data.itemId === itemId
      })
      .map((request) => Notifications.cancelScheduledNotificationAsync(request.identifier)),
  )
}

function isRunoutData(value: unknown): value is RunoutNotificationData {
  if (!value || typeof value !== "object") return false
  const data = value as Partial<RunoutNotificationData>
  return (
    data.runout === true &&
    (data.kind === "routine" || data.kind === "replenishment" || data.kind === "test")
  )
}

function isNotificationResponse(
  value: Notifications.NotificationTaskPayload,
): value is Notifications.NotificationResponse {
  return "actionIdentifier" in value && "notification" in value
}

async function processNotificationResponse(
  response: Notifications.NotificationResponse,
): Promise<void> {
  const data = response.notification.request.content.data
  if (!isRunoutData(data)) return
  if (data.kind === "test") {
    await processTestNotificationResponse(response, data)
    return
  }
  if (data.kind !== "routine") return
  const state = readState()
  const action = response.actionIdentifier
  let next = state
  if (action === "complete") {
    next = completeOccurrence(state, data.routineId, data.occurrenceId)
  } else if (action === "skip") {
    next = skipOccurrence(state, data.occurrenceId)
  } else if (action === "snooze") {
    next = snoozeOccurrence(state, data.occurrenceId, Date.now() + SNOOZE_MS)
    await dismissNotification(response.notification.request.identifier)
    await scheduleSnoozedNotification(data, Date.now() + SNOOZE_MS)
  } else if (action !== Notifications.DEFAULT_ACTION_IDENTIFIER) {
    return
  }
  if (next !== state) save(APP_KEY, next)
  if (action !== "snooze") {
    await Notifications.cancelScheduledNotificationAsync(
      response.notification.request.identifier,
    ).catch(() => {})
    await Notifications.dismissNotificationAsync(response.notification.request.identifier).catch(
      () => {},
    )
  }
}

async function processTestNotificationResponse(
  response: Notifications.NotificationResponse,
  data: TestNotificationData,
): Promise<void> {
  const action = response.actionIdentifier
  const actionKey = `${response.notification.request.identifier}:${action}`
  if (readTestRecord()?.lastActionKey === actionKey) return
  if (action === "snooze") {
    try {
      await dismissNotification(response.notification.request.identifier)
      await scheduleTestNotification(data.testId, Date.now() + SNOOZE_MS, true)
      updateTestRecord(data.testId, "snoozed", actionKey)
    } catch {
      updateTestRecord(data.testId, "failed", actionKey)
    }
    return
  }

  updateTestRecord(data.testId, testNotificationStatusForAction(action), actionKey)
  await dismissNotification(response.notification.request.identifier)
}

async function scheduleTestNotification(
  testId: string,
  at: number,
  isSnooze = false,
): Promise<void> {
  const identifier = isSnooze ? `${testId}:snooze:${Date.now()}` : testId
  await Notifications.scheduleNotificationAsync({
    identifier,
    content: {
      title: "RunOut notification test",
      body: "RunOut test notification — notifications are working.",
      categoryIdentifier: TEST_NOTIFICATION_CATEGORY,
      data: { runout: true, kind: "test", testId } satisfies TestNotificationData,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(at),
      channelId: NOTIFICATION_CHANNEL,
    },
  })
}

async function scheduleSnoozedNotification(
  data: RoutineNotificationData,
  at: number,
): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    identifier: data.occurrenceId,
    content: {
      title: "Reminder from RunOut",
      body: "You asked to be reminded later.",
      categoryIdentifier: NOTIFICATION_CATEGORY,
      data,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(at),
      channelId: NOTIFICATION_CHANNEL,
    },
  })
}

function readState(): LedgerState {
  const raw = storage.getString(APP_KEY)
  if (!raw) return emptyLedger
  try {
    const parsed = JSON.parse(raw) as Partial<LedgerState>
    return {
      items: Array.isArray(parsed.items) ? parsed.items : [],
      events: Array.isArray(parsed.events) ? parsed.events : [],
      routines: Array.isArray(parsed.routines) ? parsed.routines : [],
      occurrences: Array.isArray(parsed.occurrences) ? parsed.occurrences : [],
    }
  } catch {
    return emptyLedger
  }
}

function isTestNotificationRecord(value: unknown): value is TestNotificationRecord {
  if (!value || typeof value !== "object") return false
  const record = value as Partial<TestNotificationRecord>
  return (
    typeof record.identifier === "string" &&
    typeof record.status === "string" &&
    typeof record.at === "number" &&
    typeof record.updatedAt === "number"
  )
}

function readTestRecord(): TestNotificationRecord | undefined {
  const raw = storage.getString(TEST_KEY)
  if (!raw) return undefined
  try {
    const parsed: unknown = JSON.parse(raw)
    return isTestNotificationRecord(parsed) ? parsed : undefined
  } catch {
    return undefined
  }
}

function writeTestRecord(record: TestNotificationRecord): void {
  save(TEST_KEY, record)
}

function updateTestRecord(
  identifier: string,
  status: TestNotificationRecord["status"],
  actionKey?: string,
): void {
  const previous = readTestRecord()
  if (actionKey && previous?.lastActionKey === actionKey) return
  writeTestRecord({
    identifier,
    status,
    at: previous?.identifier === identifier ? previous.at : Date.now(),
    updatedAt: Date.now(),
    lastActionKey: actionKey,
  })
  for (const listener of testListeners) listener()
}
