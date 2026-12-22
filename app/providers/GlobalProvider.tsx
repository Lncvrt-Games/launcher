'use client'

import { createContext, useContext } from 'react'
import type { ReactNode } from 'react'
import type { GameVersion } from '../types/GameVersion'
import type { StartupState } from '../hooks/useStartup'
import type { StoreState } from '../hooks/useStoreState'
import type { DownloadsState } from '../hooks/useDownloads'
import type { PopupState } from '../hooks/usePopup'

export type GameActions = {
  needsRevisionUpdate: (
    lastRevision: number | undefined,
    version: string
  ) => boolean
  uninstallVersion: (version: string, updateList?: boolean) => Promise<void>
  launchGame: (versionInfo: GameVersion) => Promise<void>
  getSpecialVersionsList: (
    game?: number,
    versionCategory?: number
  ) => GameVersion[]
}

export type GlobalCtxType = StartupState &
  StoreState &
  DownloadsState &
  PopupState &
  GameActions

const GlobalCtx = createContext<GlobalCtxType | null>(null)

export const useGlobal = () => {
  const ctx = useContext(GlobalCtx)
  if (!ctx) throw new Error('useGlobal must be inside GlobalProvider')
  return ctx
}

export const GlobalProvider = ({
  children,
  value
}: {
  children: ReactNode
  value: GlobalCtxType
}) => {
  return <GlobalCtx.Provider value={value}>{children}</GlobalCtx.Provider>
}
