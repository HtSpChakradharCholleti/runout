import type { ComponentProps } from "react"
import type { BottomTabScreenProps } from "@react-navigation/bottom-tabs"
import type {
  CompositeScreenProps,
  NavigationContainer,
  NavigatorScreenParams,
} from "@react-navigation/native"
import type { NativeStackScreenProps } from "@react-navigation/native-stack"

export type MainTabParamList = {
  /** the urgent view — what is about to run out */
  Runway: undefined
  /** the whole shelf, browsable and searchable */
  Shelf: undefined
}

export type AppStackParamList = {
  MainTabs: NavigatorScreenParams<MainTabParamList>
  ItemDetail: { itemId: string }
  AddItem: { itemId?: string } | undefined
  EditItem: { itemId: string }
  Reminders: undefined
  /** full event ledger for one item */
  ItemHistory: { itemId: string }
  // 🔥 Your screens go here
  // IGNITE_GENERATOR_ANCHOR_APP_STACK_PARAM_LIST
}

export type AppStackScreenProps<T extends keyof AppStackParamList> = NativeStackScreenProps<
  AppStackParamList,
  T
>

export type MainTabScreenProps<T extends keyof MainTabParamList> = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, T>,
  AppStackScreenProps<keyof AppStackParamList>
>

export interface NavigationProps extends Partial<
  ComponentProps<typeof NavigationContainer<AppStackParamList>>
> {}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ReactNavigation {
    // eslint-disable-next-line @typescript-eslint/no-empty-interface
    interface RootParamList extends AppStackParamList {}
  }
}
