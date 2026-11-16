import { dismissNotification, testNotificationStatusForAction } from "./notifications"

jest.mock("expo-notifications", () => {
  const cancelScheduledNotificationAsync = jest.fn()
  const dismissNotificationAsync = jest.fn()
  return {
    DEFAULT_ACTION_IDENTIFIER: "expo.modules.notifications.actions.DEFAULT",
    AndroidImportance: { HIGH: 4, NONE: 0 },
    SchedulableTriggerInputTypes: { DATE: "date" },
    IosAuthorizationStatus: { PROVISIONAL: 3 },
    setNotificationHandler: jest.fn(),
    setNotificationCategoryAsync: jest.fn(() => Promise.resolve()),
    setNotificationChannelAsync: jest.fn(() => Promise.resolve()),
    getLastNotificationResponseAsync: jest.fn(() => Promise.resolve(null)),
    clearLastNotificationResponseAsync: jest.fn(() => Promise.resolve()),
    registerTaskAsync: jest.fn(() => Promise.resolve()),
    getPermissionsAsync: jest.fn(() =>
      Promise.resolve({ granted: true, canAskAgain: true, status: "granted" }),
    ),
    requestPermissionsAsync: jest.fn(),
    getNotificationChannelAsync: jest.fn(() => Promise.resolve({ importance: 4 })),
    scheduleNotificationAsync: jest.fn(),
    getAllScheduledNotificationsAsync: jest.fn(() => Promise.resolve([])),
    cancelScheduledNotificationAsync,
    dismissNotificationAsync,
    addNotificationResponseReceivedListener: jest.fn(),
    addNotificationReceivedListener: jest.fn(),
    __mocks: { cancelScheduledNotificationAsync, dismissNotificationAsync },
  }
})

jest.mock("expo-task-manager", () => ({
  defineTask: jest.fn(),
  registerTaskAsync: jest.fn(() => Promise.resolve()),
}))

describe("test notification actions", () => {
  const {
    cancelScheduledNotificationAsync: mockCancelScheduledNotificationAsync,
    dismissNotificationAsync: mockDismissNotificationAsync,
  } = jest.requireMock("expo-notifications").__mocks as {
    cancelScheduledNotificationAsync: jest.Mock
    dismissNotificationAsync: jest.Mock
  }

  beforeEach(() => {
    mockCancelScheduledNotificationAsync.mockClear()
    mockDismissNotificationAsync.mockClear()
    mockCancelScheduledNotificationAsync.mockResolvedValue(undefined)
    mockDismissNotificationAsync.mockResolvedValue(undefined)
  })

  it("maps each test action to its diagnostic status", () => {
    expect(testNotificationStatusForAction("complete")).toBe("completed")
    expect(testNotificationStatusForAction("snooze")).toBe("snoozed")
    expect(testNotificationStatusForAction("skip")).toBe("skipped")
  })

  it("cancels a scheduled request and dismisses its presented notification", async () => {
    await dismissNotification("runout:test:123")

    expect(mockCancelScheduledNotificationAsync).toHaveBeenCalledWith("runout:test:123")
    expect(mockDismissNotificationAsync).toHaveBeenCalledWith("runout:test:123")
  })
})
