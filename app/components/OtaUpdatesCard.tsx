import { useEffect, useRef, useState } from "react"
import { Alert, Pressable, View, type TextStyle, type ViewStyle } from "react-native"

import { Glyph } from "@/components/Glyph"
import { Text } from "@/components/Text"
import { translate } from "@/i18n/translate"
import { checkForOTAUpdate, getOTAStatusInfo, testOTAConnectivity } from "@/services/otaUpdates"
import { useAppTheme } from "@/theme/context"
import { spacing } from "@/theme/spacing"

type OtaUiStatus =
  | "idle"
  | "testing"
  | "checking"
  | "downloading"
  | "success"
  | "up_to_date"
  | "error"

/**
 * On-demand OTA update & connectivity diagnostics card, inspired by SoloLevelingGym.
 */
export function OtaUpdatesCard() {
  const { theme } = useAppTheme()
  const [otaStatus, setOtaStatus] = useState<OtaUiStatus>("idle")
  const [otaLatency, setOtaLatency] = useState<number | null>(null)
  const [updateProgress, setUpdateProgress] = useState(0)
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const info = getOTAStatusInfo()
  const busy = otaStatus === "testing" || otaStatus === "checking" || otaStatus === "downloading"

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current)
    }
  }, [])

  const scheduleReset = (delayMs: number) => {
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current)
    resetTimerRef.current = setTimeout(() => {
      setOtaStatus((current) =>
        current === "success" || current === "up_to_date" || current === "error" ? "idle" : current,
      )
    }, delayMs)
  }

  const getDotColor = (): string => {
    switch (otaStatus) {
      case "success":
      case "up_to_date":
        return theme.colors.runwayOk
      case "error":
        return theme.colors.error
      case "testing":
      case "checking":
      case "downloading":
        return theme.colors.tint
      default:
        return theme.colors.textFaint
    }
  }

  const statusLabel = (): string => {
    switch (otaStatus) {
      case "testing":
        return translate("ota:status.testing")
      case "checking":
        return translate("ota:status.checking")
      case "downloading":
        return translate("ota:status.downloading", { percent: Math.round(updateProgress * 100) })
      case "success":
        return translate("ota:status.connected")
      case "up_to_date":
        return translate("ota:status.upToDate")
      case "error":
        return translate("ota:status.error")
      default:
        return translate("ota:status.idle")
    }
  }

  const handleTestOTA = async () => {
    setOtaStatus("testing")
    setOtaLatency(null)
    try {
      const result = await testOTAConnectivity()
      if (result.isReachable) {
        setOtaLatency(result.latencyMs)
        setOtaStatus("success")
      } else {
        setOtaStatus("error")
        Alert.alert(
          translate("ota:alerts.connectionFailed"),
          `${result.hasInternet ? translate("ota:alerts.serverUnreachable") : translate("ota:alerts.noInternet")}\n\n${result.error ?? ""}`,
        )
      }
    } catch {
      setOtaStatus("error")
    }
    scheduleReset(4000)
  }

  const handleCheckUpdate = async () => {
    setOtaStatus("checking")
    setUpdateProgress(0)
    try {
      const result = await checkForOTAUpdate((progress) => {
        setOtaStatus("downloading")
        setUpdateProgress(progress)
      })
      if (result.status === "UP_TO_DATE") {
        setOtaStatus("up_to_date")
        scheduleReset(3000)
      } else if (result.status === "ERROR") {
        setOtaStatus("error")
        Alert.alert(translate("ota:alerts.updateFailed"), result.message)
        scheduleReset(3000)
      }
    } catch {
      setOtaStatus("error")
      scheduleReset(3000)
    }
  }

  return (
    <View
      style={[
        $card,
        { backgroundColor: theme.colors.surface, borderColor: theme.colors.separator },
      ]}
    >
      <View style={$headerRow}>
        <Glyph name="cloud-sync" color={theme.colors.tint} size={18} />
        <Text preset="bold" size="sm" style={{ color: theme.colors.text }}>
          {translate("ota:heading")}
        </Text>
      </View>

      <View
        style={[
          $statusCard,
          { backgroundColor: theme.colors.surfaceRaised, borderColor: theme.colors.border },
        ]}
      >
        <View style={$statusRow}>
          <View style={[$statusDot, { backgroundColor: getDotColor() }]} />
          <Text size="xs" weight="medium" style={[$statusLabel, { color: theme.colors.text }]}>
            {statusLabel()}
          </Text>
          {otaLatency !== null && otaStatus === "success" && (
            <Text size="xxs" weight="bold" style={{ color: theme.colors.runwayOk }}>
              {`${otaLatency}ms`}
            </Text>
          )}
        </View>

        {otaStatus === "downloading" && (
          <View style={[$progressOuter, { backgroundColor: theme.colors.separator }]}>
            <View
              style={[
                $progressFill,
                {
                  width: `${Math.min(100, Math.max(0, Math.round(updateProgress * 100)))}%`,
                  backgroundColor: theme.colors.tint,
                },
              ]}
            />
          </View>
        )}

        <View style={[$bundleInfo, { borderTopColor: theme.colors.separator }]}>
          <View style={$bundleItem}>
            <Text size="xxs" style={{ color: theme.colors.textFaint }}>
              {translate("ota:meta.version")}
            </Text>
            <Text size="xs" weight="medium" numberOfLines={1} style={{ color: theme.colors.text }}>
              {info.appVersion}
            </Text>
          </View>
          <View style={[$bundleSep, { backgroundColor: theme.colors.separator }]} />
          <View style={$bundleItem}>
            <Text size="xxs" style={{ color: theme.colors.textFaint }}>
              {translate("ota:meta.bundle")}
            </Text>
            <Text size="xs" weight="medium" numberOfLines={1} style={{ color: theme.colors.text }}>
              {info.bundleId === "base" ? "base" : info.bundleId.slice(0, 8)}
            </Text>
          </View>
          <View style={[$bundleSep, { backgroundColor: theme.colors.separator }]} />
          <View style={$bundleItem}>
            <Text size="xxs" style={{ color: theme.colors.textFaint }}>
              {translate("ota:meta.channel")}
            </Text>
            <Text size="xs" weight="medium" numberOfLines={1} style={{ color: theme.colors.text }}>
              {info.channel}
            </Text>
          </View>
        </View>
      </View>

      <View style={$actions}>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={handleTestOTA}
          style={({ pressed }) => [
            $btn,
            {
              backgroundColor: theme.colors.surfaceRaised,
              borderColor: theme.colors.border,
              opacity: busy ? 0.5 : pressed ? 0.75 : 1,
            },
          ]}
        >
          <Glyph
            name={otaStatus === "testing" ? "loading" : "wifi-check"}
            color={theme.colors.tint}
            size={16}
          />
          <Text size="xs" weight="medium" style={{ color: theme.colors.tint }}>
            {otaStatus === "testing"
              ? translate("ota:actions.testing")
              : translate("ota:actions.testConnection")}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={handleCheckUpdate}
          style={({ pressed }) => [
            $btn,
            {
              backgroundColor: theme.colors.tint,
              borderColor: theme.colors.tint,
              opacity: busy ? 0.5 : pressed ? 0.85 : 1,
            },
          ]}
        >
          <Glyph
            name={
              otaStatus === "checking"
                ? "loading"
                : otaStatus === "downloading"
                  ? "download"
                  : "update"
            }
            color={theme.colors.onTint}
            size={16}
          />
          <Text preset="bold" size="xs" style={{ color: theme.colors.onTint }}>
            {otaStatus === "checking"
              ? translate("ota:actions.checking")
              : otaStatus === "downloading"
                ? translate("ota:actions.downloading")
                : translate("ota:actions.checkUpdates")}
          </Text>
        </Pressable>
      </View>
    </View>
  )
}

const $card: ViewStyle = {
  padding: spacing.md,
  borderRadius: spacing.md,
  borderWidth: 1,
  gap: spacing.sm,
}

const $headerRow: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  gap: spacing.xs,
}

const $statusCard: ViewStyle = {
  padding: spacing.sm,
  borderRadius: spacing.sm,
  borderWidth: 1,
  gap: spacing.sm,
}

const $statusRow: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  gap: spacing.xs,
}

const $statusDot: ViewStyle = {
  width: 8,
  height: 8,
  borderRadius: 4,
}

const $statusLabel: TextStyle = {
  flex: 1,
}

const $progressOuter: ViewStyle = {
  height: 6,
  borderRadius: 3,
  overflow: "hidden",
}

const $progressFill: ViewStyle = {
  height: "100%",
  borderRadius: 3,
}

const $bundleInfo: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  paddingTop: spacing.xs,
  borderTopWidth: 1,
}

const $bundleItem: ViewStyle = {
  flex: 1,
  alignItems: "center",
  gap: 2,
}

const $bundleSep: ViewStyle = {
  width: 1,
  height: 24,
}

const $actions: ViewStyle = {
  flexDirection: "row",
  gap: spacing.xs,
}

const $btn: ViewStyle = {
  flex: 1,
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "center",
  gap: spacing.xxs,
  paddingVertical: spacing.xs,
  paddingHorizontal: spacing.sm,
  borderRadius: 999,
  borderWidth: 1,
  minHeight: 40,
}
