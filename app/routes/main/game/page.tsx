'use client'

import PageHeading from '../../../components/PageHeading'
import { useEffect } from 'react'
import { useGlobal } from '../../../providers/GlobalProvider'
import { platform } from '@tauri-apps/plugin-os'
import {
  faWarning,
  faLayerGroup,
  faDownload,
  faPlay,
  faCalendarCheck,
  faTriangleExclamation,
  faPuzzlePiece,
  faComments,
  faTrophy
} from '@fortawesome/free-solid-svg-icons'
import EntryCard, { MetaItem } from '../../../components/EntryCard'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { ask } from '@tauri-apps/plugin-dialog'
import { BaseDirectory, exists } from '@tauri-apps/plugin-fs'
import { WebviewWindow } from '@tauri-apps/api/webviewWindow'
import { useSearchParams } from 'react-router'

export default function GamePage () {
  const {
    versionsList,
    serverVersionList,
    showPopup,
    setShowPopup,
    setPopupMode,
    setFadeOut,
    setSelectedVersionList,
    setManagingVersion,
    setSelectedGame,
    category,
    setCategory,
    setDownloadCategory,
    setManagingGame,
    setManagingCategory,
    downloadVersions,
    downloadProgress,
    linuxUseWine,
    customDataLocation,
    needsRevisionUpdate,
    launchGame,
    developerMode,
    theme,
    accountSession,
    accountId,
    accountName,
    version
  } = useGlobal()

  const [searchParams] = useSearchParams()

  const id = Number(searchParams.get('id') || 0)
  const game = serverVersionList?.games.find(g => g.id === id)

  useEffect(() => {
    if (!showPopup) return
    setSelectedVersionList([])
  }, [setSelectedVersionList, showPopup])

  if (!id || !game) return null

  const filteredVersions = Object.keys(versionsList).filter(v => {
    const info = serverVersionList?.versions.find(vf => vf.id == v)
    if (!info) return false
    if (platform() == 'linux' && info.wine && !linuxUseWine) return false
    return (
      info.game === id &&
      (category == -1 ? info.category == -1 : info.category == category)
    )
  })

  return (
    <div className='mx-4 mt-4'>
      <div className='page-header'>
        <PageHeading icon={faLayerGroup} gameIcon={game.icon}>{game.name} Installs</PageHeading>
        <div className='flex gap-2'>
          {game.id == 1 && (
            <>
              <button
                className='button btntheme1 flex items-center gap-2'
                onClick={async () => {
                  const window = await WebviewWindow.getByLabel(
                    'berrydashchatroom'
                  )
                  if (window) {
                    await window.setFocus()
                    return
                  }
                  new WebviewWindow('berrydashchatroom', {
                    title: 'Berry Dash Chatroom',
                    url: `https://games.lncvrt.xyz/game/berry-dash/chatroom?launcher=${version}&theme=${theme}&accountToken=${accountSession}&accountId=${accountId}&accountName=${accountName}`,
                    width: 800,
                    height: 600,
                    minWidth: 800,
                    minHeight: 600
                  })
                }}
                title='View the chatroom for this game.'
              >
                <FontAwesomeIcon icon={faComments} />
                Chatroom
              </button>
              <button
                className='button btntheme1 flex items-center gap-2'
                onClick={async () => {
                  const window = await WebviewWindow.getByLabel(
                    'berrydashleaderboards'
                  )
                  if (window) {
                    await window.setFocus()
                    return
                  }
                  new WebviewWindow('berrydashleaderboards', {
                    title: 'Berry Dash Leaderboards',
                    url: `https://games.lncvrt.xyz/game/berry-dash/leaderboards?launcher=${version}&theme=${theme}`,
                    width: 800,
                    height: 600,
                    minWidth: 800,
                    minHeight: 600
                  })
                }}
                title='View the leaderboards for this game.'
              >
                <FontAwesomeIcon icon={faTrophy} />
                Leaderboards
              </button>
            </>
          )}
          {game.id == 9 && category == -1 && (
            <button
              className='button btntheme1 flex items-center gap-2'
              onClick={async () => {
                const window = await WebviewWindow.getByLabel('xpsdashboard')
                if (window) {
                  await window.setFocus()
                  return
                }
                new WebviewWindow('xpsdashboard', {
                  title: 'XPS Dashboard',
                  url: 'https://xps.lncvrt.xyz/dashboard/',
                  width: 1280,
                  height: 720,
                  minWidth: 1280,
                  minHeight: 720
                })
              }}
              title='Open the GDPS Dashboard!'
            >
              Dashboard
            </button>
          )}
          {game.id == 11 && category == -1 && (
            <button
              className='button btntheme1 flex items-center gap-2'
              onClick={async () => {
                const window = await WebviewWindow.getByLabel('georayschatroom')
                if (window) {
                  await window.setFocus()
                  return
                }
                new WebviewWindow('georayschatroom', {
                  title: 'Geometry Rays Chatroom',
                  url: `https://games.lncvrt.xyz/game/geometry-rays/chatroom?launcher=${version}&theme=${theme}`,
                  width: 800,
                  height: 600,
                  minWidth: 800,
                  minHeight: 600
                })
              }}
              title='View the chatroom for this game.'
            >
              <FontAwesomeIcon icon={faComments} />
              Chatroom
            </button>
          )}
          {category != -1 && (
            <button
              className='button btntheme1 flex items-center gap-2'
              onClick={() => {
                setCategory(-1)
              }}
              title='Click to go up a level.'
            >
              Back
            </button>
          )}
          <button
            className='button btn-primary flex items-center gap-2'
            onClick={() => {
              setSelectedGame(id)
              setDownloadCategory(category == -1 ? null : category)
              setPopupMode(0)
              setShowPopup(true)
              setFadeOut(false)
            }}
            title='Click to download more versions of this game.'
          >
            <FontAwesomeIcon icon={faDownload} />
            Download versions
          </button>
        </div>
      </div>
      <div
        className='page-scroll entry-list'
      >
        {category == -1 &&
          Object.entries(game.categoryNames)
            .filter(([key]) => {
              const count = Object.keys(versionsList).filter(v => {
                const info = serverVersionList?.versions.find(vf => vf.id == v)
                if (!info) return false

                if (platform() == 'linux' && info.wine && !linuxUseWine)
                  return false

                return info.game === id && info.category === Number(key)
              }).length

              return count >= 1
            })
            .sort(([a], [b]) => Number(b) - Number(a))
            .map(([key, value]) => {
              const count = Object.keys(versionsList).filter(v => {
                const info = serverVersionList?.versions.find(vf => vf.id == v)
                if (!info) return false
                if (platform() == 'linux' && info.wine && !linuxUseWine)
                  return false
                return info.game === id && info.category == Number(key)
              }).length
              return (
                <EntryCard
                  key={key}
                  icon={faLayerGroup}
                  title={value}
                  tag={developerMode ? key : undefined}
                  hint='Click to view category. Right-click to view category info.'
                  onClick={() => setCategory(Number(key))}
                  onContextMenu={e => {
                    e.preventDefault()
                    setManagingGame(id)
                    setManagingCategory(Number(key))
                    setPopupMode(6)
                    setShowPopup(true)
                    setFadeOut(false)
                  }}
                  meta={
                    <MetaItem
                      icon={faDownload}
                      text={`${count} install${count === 1 ? '' : 's'}`}
                    />
                  }
                />
              )
            })}
        {filteredVersions.length === 0 &&
          (category !== -1 ||
            Object.keys(versionsList).filter(v => {
              const info = serverVersionList?.versions.find(vf => vf.id == v)
              if (!info) return false

              if (platform() == 'linux' && info.wine && !linuxUseWine)
                return false

              return info.game === id
            }).length === 0) && (
            <div className='flex justify-center items-center h-full'>
              <div className='empty-state'><FontAwesomeIcon icon={faLayerGroup} /><p>No versions installed</p></div>
            </div>
          )}
        {filteredVersions
          .sort((a, b) => {
            const infoA = serverVersionList?.versions.find(vf => vf.id == a)
            const infoB = serverVersionList?.versions.find(vf => vf.id == b)
            if (!infoA || !infoB) return 0
            return infoB.place - infoA.place
          })
          .map(v => {
            const versionInfo = serverVersionList?.versions.find(
              vf => vf.id == v
            )
            if (!versionInfo) return

            const outdated = needsRevisionUpdate(versionInfo.lastRevision, v)
            return (
              <EntryCard
                key={v}
                icon={faPlay}
                title={versionInfo.displayName}
                tag={developerMode ? versionInfo.id : undefined}
                hint='Click to launch game. Right-click to manage this version install.'
                onClick={async () => await launchGame(versionInfo)}
                onContextMenu={e => {
                  e.preventDefault()
                  setManagingVersion(v)
                  setPopupMode(2)
                  setShowPopup(true)
                  setFadeOut(false)
                }}
                meta={
                  <>
                    <MetaItem
                      icon={faCalendarCheck}
                      text={`Installed ${new Intl.DateTimeFormat(undefined).format(versionsList[v])}`}
                      title='The date the game was installed.'
                    />
                    {platform() == 'linux' && versionInfo.wine && !outdated && (
                      <MetaItem
                        icon={faWarning}
                        tone='warn'
                        text='Uses wine'
                        title='This version is using wine. It cannot be guarenteed to work fully and might not work at all.'
                      />
                    )}
                    {outdated && (
                      <MetaItem
                        icon={faTriangleExclamation}
                        tone='warn'
                        text='Needs revision update'
                      />
                    )}
                  </>
                }
                actions={
                  <>
                    {versionInfo.modSupportDownload && (
                      <button
                        className='button btntheme1 flex items-center gap-2'
                        title='Click to manage mods for this game!'
                        onClick={async e => {
                          e.stopPropagation()

                          if (
                            !(await exists(
                              customDataLocation
                                ? customDataLocation + '/'
                                : '' + 'game/' + v + '/BepInEx',
                              {
                                baseDir: customDataLocation
                                  ? undefined
                                  : BaseDirectory.AppLocalData
                              }
                            ))
                          ) {
                            if (
                              (await ask(
                                "You don't have BepInEx (the mod loader for Unity Games), would you like to install it now? It is about 1MB in size. If you choose yes, it will download the recommended BepInEx version for " +
                                  versionInfo.displayName +
                                  '.',
                                { title: 'BepInEx not found!', kind: 'error' }
                              )) &&
                              !downloadProgress.find(d => d.version == v)
                            ) {
                              await downloadVersions([
                                {
                                  id: v,
                                  type: 1
                                }
                              ])
                            }
                            return
                          }
                          setManagingVersion(v)
                          setPopupMode(3)
                          setShowPopup(true)
                          setFadeOut(false)
                        }}
                      >
                        <FontAwesomeIcon icon={faPuzzlePiece} />
                        Mod Manager
                      </button>
                    )}
                  </>
                }
              />
            )
          })}
      </div>
    </div>
  )
}
