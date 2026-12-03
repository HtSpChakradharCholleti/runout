import type { ComponentType } from "react"
import { Platform } from "react-native"
import * as Application from "expo-application"
import { HotUpdater } from "@hot-updater/react-native"

const OTA_URL = process.env.EXPO_PUBLIC_OTA_URL
const S3_BUCKET = process.env.EXPO_PUBLIC_S3_BUCKET
const CHANNEL = process.env.EXPO_PUBLIC_CHANNEL

/**
 * Wraps the root App component with HotUpdater in **manual** mode.
 *
 * - No network request at startup -> instant launch
 * - `onNotifyAppReady` still fires for crash recovery / rollback
 * - Update checks are triggered on-demand via `checkForOTAUpdate()`
 */
export default function withHotUpdater(App: ComponentType): ComponentType {
  if (Platform.OS === "web") return App

  const appVersion = Application.nativeApplicationVersion ?? "1.0.0"
  const channel = CHANNEL?.toLowerCase()
  const bucket = S3_BUCKET?.toLowerCase()
  const isMisconfigured = !channel || !appVersion || !OTA_URL || !bucket

  if (isMisconfigured) {
    if (__DEV__) {
      console.warn(
        "[HotUpdater] Missing configuration for OTA updates. Falling back to normal app load.",
      )
    }
    return App
  }

  return HotUpdater.wrap({
    updateMode: "manual",
    resolver: {
      checkUpdate: async () => {
        // Manual mode — resolver is only used for notifyAppReady / recovery.
        // Update checks are triggered on-demand via checkForOTAUpdate().
        return null
      },
    },
    onNotifyAppReady: () => {
      if (__DEV__) console.log("[HotUpdater] App is ready, notifying HotUpdater.")
    },
  })(App)
}
