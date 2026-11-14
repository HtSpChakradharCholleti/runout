import {
  createContext,
  type FC,
  type PropsWithChildren,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react"
import { useMMKVString } from "react-native-mmkv"

import { storage } from "@/utils/storage"

const TUTORIAL_SEEN_KEY = "runout.tutorial.seen.v1"

interface TutorialContextType {
  visible: boolean
  hasSeenTutorial: boolean
  openTutorial: () => void
  closeTutorial: () => void
  completeTutorial: () => void
  skipTutorial: () => void
}

const TutorialContext = createContext<TutorialContextType | null>(null)

export const TutorialProvider: FC<PropsWithChildren> = ({ children }) => {
  const [seenFlag, setSeenFlag] = useMMKVString(TUTORIAL_SEEN_KEY, storage)
  const [visible, setVisible] = useState(false)

  const hasSeenTutorial = seenFlag === "yes"
  const didAutoOpen = useRef(false)

  useEffect(() => {
    if (!hasSeenTutorial && !didAutoOpen.current) {
      didAutoOpen.current = true
      setVisible(true)
    }
  }, [hasSeenTutorial])

  const openTutorial = () => setVisible(true)
  const closeTutorial = () => setVisible(false)

  const markSeenAndClose = () => {
    setSeenFlag("yes")
    setVisible(false)
  }

  return (
    <TutorialContext.Provider
      value={{
        visible,
        hasSeenTutorial,
        openTutorial,
        closeTutorial,
        completeTutorial: markSeenAndClose,
        skipTutorial: markSeenAndClose,
      }}
    >
      {children}
    </TutorialContext.Provider>
  )
}

export function useTutorial(): TutorialContextType {
  const context = useContext(TutorialContext)
  if (!context) throw new Error("useTutorial must be used within a TutorialProvider")
  return context
}
