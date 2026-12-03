/* eslint-disable import/first */
/**
 * RunOut's root component.
 *
 * Kept deliberately thin: providers here, navigation in ./navigators, and all
 * domain logic in ./domain so it can be tested without a runtime.
 */
if (__DEV__ && require("react-native").Platform.OS === "web") {
  // Load Reactotron in development only.
  // Note that you must be using metro's `inlineRequires` for this to work.
  // If you turn it off in metro.config.js, you'll have to manually import it.
  require("./devtools/ReactotronConfig.ts")
}

import "./utils/gestureHandler"

import { useEffect, useState } from "react"
import { useFonts } from "expo-font"
import * as Linking from "expo-linking"
import { KeyboardProvider } from "react-native-keyboard-controller"
import { initialWindowMetrics, SafeAreaProvider } from "react-native-safe-area-context"

import { TutorialOverlay } from "./components/TutorialOverlay"
import { RunoutProvider } from "./context/RunoutContext"
import { TutorialProvider } from "./context/TutorialContext"
import { initI18n } from "./i18n"
import { AppNavigator } from "./navigators/AppNavigator"
import { useNavigationPersistence } from "./navigators/navigationUtilities"
import { initializeNotifications } from "./services/notifications"
import { ThemeProvider } from "./theme/context"
import { customFontsToLoad } from "./theme/typography"
import { loadDateFnsLocale } from "./utils/formatDate"
import * as storage from "./utils/storage"
import withHotUpdater from "./utils/withHotUpdater"

export const NAVIGATION_PERSISTENCE_KEY = "NAVIGATION_STATE"

// Web linking configuration
const prefix = Linking.createURL("/")
const config = {
  screens: {
    MainTabs: {
      screens: {
        Runway: "runway",
        Shelf: "shelf",
      },
    },
    ItemDetail: "item/:itemId",
    AddItem: "add",
    Reminders: "reminders",
  },
}

/** This is the root component of the app. */
export function App() {
  const {
    initialNavigationState,
    onNavigationStateChange,
    isRestored: isNavigationStateRestored,
  } = useNavigationPersistence(storage, NAVIGATION_PERSISTENCE_KEY)

  const [areFontsLoaded, fontLoadError] = useFonts(customFontsToLoad)
  const [isI18nInitialized, setIsI18nInitialized] = useState(false)

  useEffect(() => {
    initI18n()
      .then(() => setIsI18nInitialized(true))
      .then(() => loadDateFnsLocale())
  }, [])

  useEffect(() => {
    initializeNotifications().catch(() => {})
  }, [])

  // Before we show the app, we have to wait for our state to be ready. Until
  // then the native background color is what the user sees, which matches the
  // theme so there is no flash on cold start.
  if (!isNavigationStateRestored || !isI18nInitialized || (!areFontsLoaded && !fontLoadError)) {
    return null
  }

  const linking = { prefixes: [prefix], config }

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <KeyboardProvider>
        <RunoutProvider>
          <ThemeProvider>
            <TutorialProvider>
              <AppNavigator
                linking={linking}
                initialState={initialNavigationState}
                onStateChange={onNavigationStateChange}
              />
              <TutorialOverlay />
            </TutorialProvider>
          </ThemeProvider>
        </RunoutProvider>
      </KeyboardProvider>
    </SafeAreaProvider>
  )
}

export default withHotUpdater(App)
