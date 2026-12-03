import { Alert, Platform } from "react-native"
import * as Application from "expo-application"
import Constants from "expo-constants"
import { HotUpdater } from "@hot-updater/react-native"

const OTA_URL = process.env.EXPO_PUBLIC_OTA_URL
const S3_BUCKET = process.env.EXPO_PUBLIC_S3_BUCKET
const CHANNEL = process.env.EXPO_PUBLIC_CHANNEL

export interface OtaConnectivityResult {
  isReachable: boolean
  hasInternet: boolean
  status: number | null
  latencyMs: number
  referenceLatencyMs: number | null
  error: string | null
  url: string
}

export type OtaUpdateCheckResult = {
  status: "UP_TO_DATE" | "UPDATED" | "ROLLBACK" | "ERROR"
  message: string
}

export interface OtaBundleInfo {
  appVersion: string
  bundleId: string
  channel: string
  isConfigured: boolean
  baseUrl: string | null
}

interface RemoteUpdateManifest {
  id?: string
  fileUrl?: string | null
  fileHash?: string | null
  status?: string
  enabled?: boolean
  shouldForceUpdate?: boolean
  message?: string
}

export function resolveAppVersion(): string {
  return (
    HotUpdater.getAppVersion?.() ||
    Application.nativeApplicationVersion ||
    Constants.expoConfig?.version ||
    "1.0.0"
  )
}

export function getOTABaseUrl(
  platform: string = Platform.OS,
  appVersion: string = resolveAppVersion(),
): string | null {
  const channelVal = CHANNEL?.toLowerCase()
  const bucketVal = S3_BUCKET?.toLowerCase()
  if (!OTA_URL || !channelVal || !bucketVal || !appVersion) return null
  return `${OTA_URL.replace(/\/$/, "")}/${bucketVal}/${platform}/${channelVal}/${appVersion}`
}

export function getOTAStatusInfo(): OtaBundleInfo {
  const appVersion = resolveAppVersion()
  const baseUrl = getOTABaseUrl()
  if (Platform.OS === "web") {
    return {
      appVersion,
      bundleId: "web",
      channel: CHANNEL?.toLowerCase() || "web",
      isConfigured: false,
      baseUrl: null,
    }
  }
  return {
    appVersion,
    bundleId: HotUpdater.getBundleId() || "base",
    channel: HotUpdater.getChannel() || CHANNEL?.toLowerCase() || "—",
    isConfigured: !!baseUrl,
    baseUrl,
  }
}

/**
 * Probes internet reachability and the OTA `update.json` manifest endpoint
 * to distinguish "no internet" from "OTA server unreachable" or a 404 path mismatch.
 */
export async function testOTAConnectivity(): Promise<OtaConnectivityResult> {
  if (Platform.OS === "web") {
    return {
      isReachable: false,
      hasInternet: true,
      status: null,
      latencyMs: 0,
      referenceLatencyMs: null,
      error: "OTA updates are not supported on web",
      url: "N/A",
    }
  }

  const base = getOTABaseUrl()
  if (!base) {
    return {
      isReachable: false,
      hasInternet: false,
      status: null,
      latencyMs: 0,
      referenceLatencyMs: null,
      error: "OTA environment variables not configured",
      url: "N/A",
    }
  }

  let hasInternet = false
  let referenceLatencyMs: number | null = null
  try {
    const refStart = Date.now()
    const refRes = await fetch("https://clients3.google.com/generate_204", { method: "HEAD" })
    referenceLatencyMs = Date.now() - refStart
    hasInternet = refRes.status === 204 || refRes.ok
  } catch {
    hasInternet = false
  }

  const testUrl = `${base}/update.json?t=${Date.now()}`
  const startTime = Date.now()

  try {
    const res = await fetch(testUrl, {
      method: "HEAD",
      headers: {
        "Cache-Control": "no-cache, no-store",
        "Pragma": "no-cache",
      },
    })
    const latencyMs = Date.now() - startTime

    if (res.ok) {
      return {
        isReachable: true,
        hasInternet,
        status: res.status,
        latencyMs,
        referenceLatencyMs,
        error: null,
        url: testUrl,
      }
    }

    if (res.status === 404) {
      return {
        isReachable: false,
        hasInternet,
        status: 404,
        latencyMs,
        referenceLatencyMs,
        error: `404 — update.json not found at ${testUrl}`,
        url: testUrl,
      }
    }

    return {
      isReachable: false,
      hasInternet,
      status: res.status,
      latencyMs,
      referenceLatencyMs,
      error: `HTTP ${res.status} ${res.statusText}`,
      url: testUrl,
    }
  } catch (error) {
    const latencyMs = Date.now() - startTime
    const errorMsg = error instanceof Error ? error.message : String(error)
    let diagnosis = errorMsg
    if (errorMsg.includes("Network request failed")) {
      diagnosis = hasInternet
        ? "SSL certificate error or OTA server unreachable"
        : "No internet connection"
    } else if (errorMsg.toLowerCase().includes("aborted")) {
      diagnosis = "Request timed out — server may be down or blocked"
    }

    return {
      isReachable: false,
      hasInternet,
      status: null,
      latencyMs,
      referenceLatencyMs,
      error: diagnosis,
      url: testUrl,
    }
  }
}

/**
 * Fetches `update.json` directly from S3, compares the remote bundle ID against
 * the installed bundle ID, and applies updates (or rollbacks) via HotUpdater.
 */
export async function checkForOTAUpdate(
  onProgress?: (progress: number) => void,
): Promise<OtaUpdateCheckResult> {
  if (Platform.OS === "web") {
    return { status: "ERROR", message: "OTA updates are not supported on web" }
  }

  const base = getOTABaseUrl()
  if (!base) {
    return { status: "ERROR", message: "OTA environment variables not configured" }
  }

  const manifestUrl = `${base}/update.json?t=${Date.now()}`

  try {
    const response = await fetch(manifestUrl, {
      headers: { "Cache-Control": "no-cache, no-store", "Pragma": "no-cache" },
    })
    if (!response.ok) {
      return { status: "ERROR", message: `Server returned HTTP ${response.status} for update.json` }
    }

    const updateInfo = (await response.json()) as RemoteUpdateManifest

    if (updateInfo?.status === "ROLLBACK") {
      await HotUpdater.resetChannel()
      await HotUpdater.reload()
      return { status: "ROLLBACK", message: "Rolled back to base bundle" }
    }

    if (!updateInfo?.id || !updateInfo?.fileUrl) {
      return { status: "ERROR", message: "Invalid update.json — missing id or fileUrl" }
    }

    if (updateInfo.enabled === false) {
      return { status: "UP_TO_DATE", message: "No active update available" }
    }

    const installedBundleId = HotUpdater.getBundleId()
    if (installedBundleId === updateInfo.id) {
      return { status: "UP_TO_DATE", message: "App is up to date" }
    }

    let unsubProgress: (() => void) | undefined
    if (onProgress) {
      unsubProgress = HotUpdater.addListener("onProgress", ({ progress }) => {
        onProgress(progress)
      })
    }

    let success = false
    try {
      success = await HotUpdater.updateBundle({
        bundleId: updateInfo.id,
        fileUrl: updateInfo.fileUrl,
        fileHash: updateInfo.fileHash ?? null,
        status: updateInfo.status === "ROLLBACK" ? "ROLLBACK" : "UPDATE",
      })
    } finally {
      unsubProgress?.()
    }

    if (!success) {
      return { status: "ERROR", message: "Bundle download failed" }
    }

    if (updateInfo.shouldForceUpdate) {
      await HotUpdater.reload()
    } else {
      Alert.alert(
        "Update Downloaded",
        "A new version has been downloaded. It will be applied when you restart the app.",
        [
          { text: "Later", style: "cancel" },
          { text: "Restart Now", onPress: () => HotUpdater.reload() },
        ],
      )
    }

    return { status: "UPDATED", message: `Update ${updateInfo.id} downloaded` }
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error)
    return { status: "ERROR", message: msg }
  }
}
