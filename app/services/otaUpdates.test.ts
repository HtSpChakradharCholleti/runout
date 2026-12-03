import { Alert } from "react-native"

const mockGetBundleId = jest.fn(() => "bundle-1")
const mockGetChannel = jest.fn(() => "production")
const mockGetAppVersion = jest.fn(() => "1.0.0")
const mockUpdateBundle = jest.fn((_arg?: unknown) => Promise.resolve(true))
const mockReload = jest.fn(() => Promise.resolve())
const mockResetChannel = jest.fn(() => Promise.resolve())
const mockAddListener = jest.fn((_event?: unknown, _cb?: unknown) => jest.fn())

jest.mock("@hot-updater/react-native", () => ({
  HotUpdater: {
    getBundleId: () => mockGetBundleId(),
    getChannel: () => mockGetChannel(),
    getAppVersion: () => mockGetAppVersion(),
    updateBundle: (arg: unknown) => mockUpdateBundle(arg),
    reload: () => mockReload(),
    resetChannel: () => mockResetChannel(),
    addListener: (event: unknown, cb: unknown) => mockAddListener(event, cb),
  },
}))

jest.mock("expo-application", () => ({
  nativeApplicationVersion: "1.0.0",
}))

jest.mock("expo-constants", () => ({
  expoConfig: { version: "1.0.0" },
}))

describe("otaUpdates service", () => {
  const originalEnv = process.env
  const originalFetch = global.fetch

  beforeEach(() => {
    jest.resetModules()
    process.env = {
      ...originalEnv,
      EXPO_PUBLIC_OTA_URL: "https://ota.example.com/",
      EXPO_PUBLIC_S3_BUCKET: "runout-ota-updates",
      EXPO_PUBLIC_CHANNEL: "production",
    }
    mockGetBundleId.mockReturnValue("bundle-1")
    mockGetChannel.mockReturnValue("production")
    mockGetAppVersion.mockReturnValue("1.0.0")
    mockUpdateBundle.mockResolvedValue(true)
    mockReload.mockClear()
    mockResetChannel.mockClear()
    mockUpdateBundle.mockClear()
    jest.spyOn(Alert, "alert").mockImplementation(() => {})
  })

  afterEach(() => {
    process.env = originalEnv
    global.fetch = originalFetch
    jest.restoreAllMocks()
  })

  it("builds the S3 OTA base URL without trailing slash", () => {
    const { getOTABaseUrl } = require("./otaUpdates") as typeof import("./otaUpdates")
    expect(getOTABaseUrl("android", "1.0.0")).toBe(
      "https://ota.example.com/runout-ota-updates/android/production/1.0.0",
    )
  })

  it("reports UP_TO_DATE when remote bundle id matches installed bundle id", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ id: "bundle-1", fileUrl: "https://ota.example.com/b.zip" }),
    }) as unknown as typeof fetch

    const { checkForOTAUpdate } = require("./otaUpdates") as typeof import("./otaUpdates")
    const result = await checkForOTAUpdate()
    expect(result.status).toBe("UP_TO_DATE")
    expect(mockUpdateBundle).not.toHaveBeenCalled()
  })

  it("downloads and reloads immediately on force update", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          id: "bundle-2",
          fileUrl: "https://ota.example.com/b2.zip",
          fileHash: "abc123",
          shouldForceUpdate: true,
        }),
    }) as unknown as typeof fetch

    const { checkForOTAUpdate } = require("./otaUpdates") as typeof import("./otaUpdates")
    const result = await checkForOTAUpdate()
    expect(result.status).toBe("UPDATED")
    expect(mockUpdateBundle).toHaveBeenCalledWith({
      bundleId: "bundle-2",
      fileUrl: "https://ota.example.com/b2.zip",
      fileHash: "abc123",
      status: "UPDATE",
    })
    expect(mockReload).toHaveBeenCalledTimes(1)
  })

  it("handles ROLLBACK manifests by resetting channel and reloading", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          id: "00000000-0000-0000-0000-000000000000",
          status: "ROLLBACK",
          fileUrl: null,
        }),
    }) as unknown as typeof fetch

    const { checkForOTAUpdate } = require("./otaUpdates") as typeof import("./otaUpdates")
    const result = await checkForOTAUpdate()
    expect(result.status).toBe("ROLLBACK")
    expect(mockResetChannel).toHaveBeenCalledTimes(1)
    expect(mockReload).toHaveBeenCalledTimes(1)
  })

  it("distinguishes 404 manifest mismatch from network failure in connectivity test", async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({ ok: true, status: 204 })
      .mockResolvedValueOnce({
        ok: false,
        status: 404,
        statusText: "Not Found",
      }) as unknown as typeof fetch

    const { testOTAConnectivity } = require("./otaUpdates") as typeof import("./otaUpdates")
    const result = await testOTAConnectivity()
    expect(result.hasInternet).toBe(true)
    expect(result.isReachable).toBe(false)
    expect(result.status).toBe(404)
  })
})
