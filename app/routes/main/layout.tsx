'use client'

import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router'
import { invoke } from '@tauri-apps/api/core'
import { getCurrentWindow, UserAttentionType } from '@tauri-apps/api/window'
import { BaseDirectory, exists, remove } from '@tauri-apps/plugin-fs'
import { ask } from '@tauri-apps/plugin-dialog'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faChevronLeft, faXmark } from '@fortawesome/free-solid-svg-icons'
import Sidebar from '../../components/Sidebar'
import { GlobalProvider } from '../../providers/GlobalProvider'
import type { GameActions } from '../../providers/GlobalProvider'
import { openFolder } from '../../lib/util'
import { notifyUser } from '../../lib/notifications'
import { availableVersions, needsRevisionUpdate } from '../../lib/versions'
import { useStartup } from '../../hooks/useStartup'
import { useStoreState } from '../../hooks/useStoreState'
import { useDownloads } from '../../hooks/useDownloads'
import { usePopup } from '../../hooks/usePopup'
import type { GameVersion } from '../../types/GameVersion'

import VersionsDownloadPopup from '../../popups/VersionsDownload'
import GamesDownloadPopup from '../../popups/GamesDownload'
import DownloadsPopup from '../../popups/Downloads'
import ManageVersionPopup from '../../popups/ManageVersion'
import ModDownloadsPopup from '../../popups/ModDownloads'
import VersionChangelogPopup from '../../popups/VersionChangelog'
import { useSpotlight } from '../../hooks/useSpotlight'
import ManageCategoryPopup from '../../popups/ManageCategory'
import ManageGamePopup from '../../popups/ManageGame'

const REVISION_WARNING =
  'Before proceeding, if you do not want your installation directory wiped just yet, please backup the files to another directory. When you click "Yes", it will be wiped. Click "No" if you want to open the installation folder instead.'
const REVISION_CONFIRM =
  'Are you sure you want to update? If you did not read the last popup, please go back and read it.'

export default function RootLayout () {
  const startup = useStartup()
  const {
    loading,
    platformName,
    settings,
    versions,
    account,
    serverVersionList
  } = startup
  const stores = useStoreState(settings, versions, account)
  const downloads = useDownloads(serverVersionList, versions)
  const popup = usePopup()
  useSpotlight()
  const { pathname } = useLocation()

  const {
    versionsList,
    launchesList,
    linuxUseWine,
    linuxWineCommand,
    customDataLocation
  } = stores
  const { downloadProgress, downloadQueue, downloadVersions } = downloads
  const {
    showPopup,
    popupMode,
    fadeOut,
    selectedGame,
    downloadCategory,
    downloadCategoryLocked,
    viewingInfoFromDownloads,
    showModInfo,
    closePopup,
    dismissPopup,
    setPopupMode,
    setShowPopup,
    setFadeOut
  } = popup

  const uninstallVersion = async (version: string, updateList = true) => {
    if (updateList)
      await versions?.set(
        'list',
        Object.fromEntries(
          Object.entries(versionsList).filter(([k]) => k !== version)
        )
      )

    const path =
      (customDataLocation ? customDataLocation + '/' : '') + 'game/' + version
    const baseDir = customDataLocation ? undefined : BaseDirectory.AppLocalData
    if (await exists(path, { baseDir }))
      await remove(path, { baseDir, recursive: true })
  }

  const launchGame = async (versionInfo: GameVersion) => {
    if (
      needsRevisionUpdate(
        versionInfo.lastRevision,
        versionInfo.id,
        versionsList
      )
    ) {
      const answer = await ask(REVISION_WARNING, {
        title: 'Revision Update',
        kind: 'warning'
      })
      if (!answer) {
        await openFolder(versionInfo.id)
        return
      }

      const confirmed = await ask(REVISION_CONFIRM, {
        title: 'Revision Update',
        kind: 'warning'
      })
      if (!confirmed) return

      setPopupMode(1)
      setShowPopup(true)
      setFadeOut(false)

      await uninstallVersion(versionInfo.id)
      await downloadVersions([{ id: versionInfo.id, type: 0 }])
      return
    }

    await invoke('launch_game', {
      name: versionInfo.id,
      executable: versionInfo.executable,
      displayName: versionInfo.displayName,
      useWine: !!(platformName == 'linux' && versionInfo.wine && linuxUseWine),
      wineCommand: linuxWineCommand
    })
    await versions?.set('launches', {
      ...launchesList,
      [versionInfo.game]: {
        ...launchesList[versionInfo.game],
        [versionInfo.id]: Date.now()
      }
    })
  }

  const gameActions: GameActions = {
    needsRevisionUpdate: (lastRevision, version) =>
      needsRevisionUpdate(lastRevision, version, versionsList),
    uninstallVersion,
    launchGame,
    getSpecialVersionsList: (game, versionCategory) =>
      availableVersions(
        {
          serverVersionList,
          installed: versionsList,
          downloadProgress,
          platformName,
          linuxUseWine
        },
        game,
        versionCategory
      )
  }

  useEffect(() => {
    if (!serverVersionList) return
    ;(async () => {
      for (const [key] of Object.entries(versionsList)) {
        const verInfo = serverVersionList.versions.find(item => item.id === key)
        if (
          verInfo &&
          needsRevisionUpdate(verInfo.lastRevision, key, versionsList)
        ) {
          await invoke('remove_stale_executable', {
            version: key,
            executable: verInfo.executable
          })
        }
      }
    })()
  }, [serverVersionList, versionsList])

  useEffect(() => {
    if (
      downloadProgress.length === 0 &&
      downloadQueue.length === 0 &&
      showPopup &&
      popupMode === 1
    ) {
      setTimeout(async () => {
        await notifyUser('Downloads Complete', 'All downloads finished!')
        await getCurrentWindow().requestUserAttention(
          UserAttentionType.Informational
        )
        closePopup()
      }, 0)
    }
  }, [downloadProgress, downloadQueue, showPopup, popupMode, closePopup])

  const popupIcon =
    (popupMode == 0 &&
      selectedGame &&
      (pathname === '/main/library' ||
        (downloadCategory != null && !downloadCategoryLocked))) ||
    viewingInfoFromDownloads ||
    (popupMode == 3 && showModInfo) ||
    popupMode == 4
      ? faChevronLeft
      : faXmark

  const popupContent =
    popupMode === 0 && selectedGame ? (
      <VersionsDownloadPopup />
    ) : popupMode === 0 && !selectedGame ? (
      <GamesDownloadPopup />
    ) : popupMode === 1 ? (
      <DownloadsPopup />
    ) : popupMode === 2 ? (
      <ManageVersionPopup />
    ) : popupMode === 3 ? (
      <ModDownloadsPopup />
    ) : popupMode === 4 ? (
      <VersionChangelogPopup />
    ) : popupMode === 5 ? (
      <ManageGamePopup />
    ) : popupMode === 6 ? (
      <ManageCategoryPopup />
    ) : null

  return (
    !loading && (
      <GlobalProvider
        value={{
          ...startup,
          ...stores,
          ...downloads,
          ...popup,
          ...gameActions
        }}
      >
        <div
          tabIndex={0}
          onKeyDown={e => {
            if (showPopup && e.key === 'Escape') closePopup()
          }}
        >
          <Sidebar />
          {platformName == 'windows' && (
            <div className='relative z-2 ml-59.75 w-[calc(100vw-239px)] border-b border-b-(--col3) h-8.25 bg-(--col1)' />
          )}
          <div
            className='relative z-0'
            style={{ '--page-top': platformName == 'windows' ? '116px' : '84px' } as React.CSSProperties}
          >
            <main className='ml-60'>
              <Outlet />
            </main>
          </div>
          {showPopup && (
            <div
              className={`popup-overlay ${fadeOut ? 'fade-out' : ''}`}
              onClick={e => {
                if (e.target === e.currentTarget) dismissPopup()
              }}
            >
              <div className='popup-box'>
                <button
                  className='popup-top-button left-6 btntheme1'
                  onClick={() => closePopup()}
                >
                  <FontAwesomeIcon icon={popupIcon} />
                </button>
                {popupContent}
              </div>
            </div>
          )}
        </div>
      </GlobalProvider>
    )
  )
}
