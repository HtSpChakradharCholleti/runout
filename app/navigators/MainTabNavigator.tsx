import { useMemo } from "react"
import { Platform, StyleSheet, View } from "react-native"
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs"

import { Glyph } from "@/components/Glyph"
import { useRunout } from "@/context/RunoutContext"
import type { Gly } from "@/domain/glyphs"
import { translate } from "@/i18n/translate"
import { RunwayScreen } from "@/screens/RunwayScreen/RunwayScreen"
import { ShelfScreen } from "@/screens/ShelfScreen/ShelfScreen"
import { useAppTheme } from "@/theme/context"
import { spacing } from "@/theme/spacing"

import type { MainTabParamList } from "./navigationTypes"

const Tab = createBottomTabNavigator<MainTabParamList>()

/**
 * Two tabs, not four. RunOut is meant to be opened, tapped twice, and closed —
 * "what's running out" and "the whole shelf" is the entire product surface.
 * Anything more and it starts competing with the todo app it deliberately isn't.
 */
export function MainTabNavigator() {
  const {
    theme: { colors },
  } = useAppTheme()
  const { runways } = useRunout()

  const urgentCount = useMemo(
    () => runways.filter((r) => r.status === "gone" || r.status === "low").length,
    [runways],
  )

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.tint,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.separator,
          borderTopWidth: StyleSheet.hairlineWidth,
          height: Platform.OS === "ios" ? 86 : 64,
          paddingTop: spacing.xxs,
          paddingBottom: Platform.OS === "ios" ? 26 : spacing.xs,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontFamily: "space-grotesk-medium",
          // two tabs share the bar, but a long translation of either label should
          // ellipsize rather than collide with its neighbour
          maxWidth: 120,
        },
      }}
    >
      <Tab.Screen
        name="Runway"
        component={RunwayScreen}
        options={{
          tabBarLabel: () => translate("runway:title"),
          // The count, not a dot: "3" in a red capsule tells you how many taps are
          // waiting, and zero hides the badge entirely rather than showing "0".
          tabBarBadge: urgentCount > 0 ? String(urgentCount) : undefined,
          tabBarBadgeStyle: {
            backgroundColor: colors.error,
            color: colors.onTint,
            fontSize: 10,
            top: 4,
            right: 6,
          },
          tabBarIcon: ({ focused, color }) => (
            <TabIcon glyph="gauge" color={color} focused={focused} />
          ),
        }}
      />
      <Tab.Screen
        name="Shelf"
        component={ShelfScreen}
        options={{
          tabBarLabel: () => translate("shelf:title"),
          tabBarIcon: ({ focused, color }) => (
            <TabIcon glyph="bookshelf" color={color} focused={focused} />
          ),
        }}
      />
    </Tab.Navigator>
  )
}

/**
 * One glyph per tab, unchanged by focus. `tabBarActiveTintColor` already signals
 * selection, so the picture has to stay neutral — a glyph that differs only when
 * the tab is *un*selected would read as a status change in the tab you left.
 *
 * The focused tab does lift slightly. The scale is small on purpose: these are 21pt
 * glyphs in a fixed-height bar, and anything above ~1.06 reads as a bounce rather
 * than a selection.
 */
function TabIcon({ glyph, color, focused }: { glyph: Gly; color: string; focused: boolean }) {
  return (
    <View style={[$tabIcon, focused && $tabIconFocused]}>
      <Glyph name={glyph} color={color} size={21} />
    </View>
  )
}

const $tabIcon = { width: 32, alignItems: "center" as const, justifyContent: "center" as const }

const $tabIconFocused = { transform: [{ scale: 1.06 }] }
