import { NavigationContainer } from "@react-navigation/native"
import { createNativeStackNavigator } from "@react-navigation/native-stack"

import Config from "@/config"
import { AddItemScreen } from "@/screens/AddItemScreen/AddItemScreen"
import { EditItemScreen } from "@/screens/EditItemScreen/EditItemScreen"
import { ErrorBoundary } from "@/screens/ErrorScreen/ErrorBoundary"
import { ItemDetailScreen } from "@/screens/ItemDetailScreen/ItemDetailScreen"
import { ItemHistoryScreen } from "@/screens/ItemHistoryScreen/ItemHistoryScreen"
import { RemindersScreen } from "@/screens/RemindersScreen/RemindersScreen"
import { useAppTheme } from "@/theme/context"

import { MainTabNavigator } from "./MainTabNavigator"
import type { AppStackParamList, NavigationProps } from "./navigationTypes"
import { navigationRef, useBackButtonHandler } from "./navigationUtilities"

/**
 * This is a list of all the route names that will exit the app if the back button
 * is pressed while in that screen. Only affects Android.
 */
const exitRoutes = Config.exitRoutes

const Stack = createNativeStackNavigator<AppStackParamList>()

export function AppNavigator(props: NavigationProps) {
  const {
    navigationTheme,
    theme: { colors },
  } = useAppTheme()

  useBackButtonHandler((routeName) => exitRoutes.includes(routeName))

  return (
    <NavigationContainer ref={navigationRef} theme={navigationTheme} {...props}>
      <ErrorBoundary catchErrors={Config.catchErrors}>
        <Stack.Navigator
          screenOptions={{
            headerShown: false,
            navigationBarColor: colors.background,
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="MainTabs" component={MainTabNavigator} />
          <Stack.Screen
            name="ItemDetail"
            component={ItemDetailScreen}
            options={{ presentation: "card", animation: "slide_from_right" }}
          />
          <Stack.Screen
            name="AddItem"
            component={AddItemScreen}
            options={{ presentation: "modal", animation: "slide_from_bottom" }}
          />
          <Stack.Screen
            name="EditItem"
            component={EditItemScreen}
            options={{ presentation: "modal", animation: "slide_from_bottom" }}
          />
          <Stack.Screen
            name="ItemHistory"
            component={ItemHistoryScreen}
            options={{ presentation: "card", animation: "slide_from_right" }}
          />
          <Stack.Screen
            name="Reminders"
            component={RemindersScreen}
            options={{ presentation: "modal", animation: "slide_from_bottom" }}
          />
        </Stack.Navigator>
      </ErrorBoundary>
    </NavigationContainer>
  )
}
