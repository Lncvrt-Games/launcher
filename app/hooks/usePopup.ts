import { useCallback, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import { useLocation } from 'react-router'
import type { Mod } from '../types/Mod'

export type PopupState = {
  showPopup: boolean
  setShowPopup: Dispatch<SetStateAction<boolean>>
  popupMode: number | null
  setPopupMode: Dispatch<SetStateAction<number | null>>
  fadeOut: boolean
  setFadeOut: Dispatch<SetStateAction<boolean>>
  managingVersion: string | null
  setManagingVersion: Dispatch<SetStateAction<string | null>>
  managingGame: number | null
  setManagingGame: Dispatch<SetStateAction<number | null>>
  managingCategory: number | null
  setManagingCategory: Dispatch<SetStateAction<number | null>>
  downloadCategory: number | null
  setDownloadCategory: Dispatch<SetStateAction<number | null>>
  downloadCategoryLocked: boolean
  category: number
  setCategory: Dispatch<SetStateAction<number>>
  selectedGame: number | null
  setSelectedGame: Dispatch<SetStateAction<number | null>>
  viewingInfoFromDownloads: boolean
  setViewingInfoFromDownloads: Dispatch<SetStateAction<boolean>>
  showModInfo: Mod | null
  setShowModInfo: Dispatch<SetStateAction<Mod | null>>
  closePopup: () => void
  dismissPopup: () => void
}

export const usePopup = (): PopupState => {
  const [showPopup, setShowPopup] = useState(false)
  const [popupMode, setPopupMode] = useState<number | null>(null)
  const [fadeOut, setFadeOut] = useState(false)
  const [managingVersion, setManagingVersion] = useState<string | null>(null)
  const [managingGame, setManagingGame] = useState<number | null>(null)
  const [managingCategory, setManagingCategory] = useState<number | null>(null)
  const [downloadCategory, setDownloadCategory] = useState<number | null>(null)
  const [category, setCategory] = useState(-1)
  const [selectedGame, setSelectedGame] = useState<number | null>(null)
  const [viewingInfoFromDownloads, setViewingInfoFromDownloads] =
    useState(false)
  const [showModInfo, setShowModInfo] = useState<Mod | null>(null)

  const { pathname } = useLocation()
  const downloadCategoryLocked =
    pathname === '/main/game' && downloadCategory === category

  const hidePopup = () => {
    setFadeOut(true)
    setTimeout(() => setShowPopup(false), 200)
  }

  const closePopup = useCallback(() => {
    if (
      popupMode == 0 &&
      selectedGame &&
      downloadCategory != null &&
      !downloadCategoryLocked
    ) {
      setDownloadCategory(null)
    } else if (popupMode == 0 && selectedGame && pathname === '/main/library') {
      setSelectedGame(null)
    } else if (viewingInfoFromDownloads) {
      setViewingInfoFromDownloads(false)
      setPopupMode(0)
    } else if (popupMode == 3 && showModInfo) {
      setShowModInfo(null)
    } else if (popupMode == 4) {
      setPopupMode(2)
    } else {
      hidePopup()
    }
  }, [
    popupMode,
    selectedGame,
    downloadCategory,
    downloadCategoryLocked,
    pathname,
    viewingInfoFromDownloads,
    showModInfo
  ])

  const dismissPopup = () => {
    if (showModInfo) setShowModInfo(null)
    if (viewingInfoFromDownloads) {
      setPopupMode(0)
      setViewingInfoFromDownloads(false)
      setManagingVersion(null)
      setSelectedGame(null)
    }
    setDownloadCategory(null)
    hidePopup()
  }

  return {
    showPopup,
    setShowPopup,
    popupMode,
    setPopupMode,
    fadeOut,
    setFadeOut,
    managingVersion,
    setManagingVersion,
    managingGame,
    setManagingGame,
    managingCategory,
    setManagingCategory,
    downloadCategory,
    setDownloadCategory,
    downloadCategoryLocked,
    category,
    setCategory,
    selectedGame,
    setSelectedGame,
    viewingInfoFromDownloads,
    setViewingInfoFromDownloads,
    showModInfo,
    setShowModInfo,
    closePopup,
    dismissPopup
  }
}
