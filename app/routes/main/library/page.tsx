'use client'

import PageHeading from '../../../components/PageHeading'
import { useEffect } from 'react'
import { useGlobal } from '../../../providers/GlobalProvider'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import EntryCard, { MetaItem } from '../../../components/EntryCard'
import {
  faCheck,
  faShieldHalved,
  faWarning,
  faGamepad,
  faDownload,
  faHexagonNodes,
  faPlus
} from '@fortawesome/free-solid-svg-icons'
import { platform } from '@tauri-apps/plugin-os'
import { useNavigate } from 'react-router'

export default function LibraryPage () {
  const {
    versionsList,
    serverVersionList,
    showPopup,
    setShowPopup,
    setPopupMode,
    setFadeOut,
    setSelectedVersionList,
    setSelectedGame,
    setCategory,
    setManagingGame,
    developerMode
  } = useGlobal()

  const navigate = useNavigate()

  useEffect(() => {
    if (!showPopup) return
    setSelectedVersionList([])
  }, [setSelectedVersionList, showPopup])

  const filteredGames =
    serverVersionList?.games.filter(g =>
      serverVersionList.versions
        .filter(v => v.game === g.id)
        .some(v => Object.keys(versionsList).includes(v.id))
    ) ?? []

  return (
    <div className='mx-4 mt-4'>
      <div className='page-header'>
        <PageHeading icon={faHexagonNodes}>Games</PageHeading>
        <button
          className='button btn-primary flex items-center gap-2'
          onClick={() => {
            setSelectedGame(null)
            setPopupMode(0)
            setShowPopup(true)
            setFadeOut(false)
          }}
          title='Click to download more games.'
        >
          <FontAwesomeIcon icon={faPlus} />
          Download game
        </button>
      </div>
      <div
        className='page-scroll entry-list'
      >
        {filteredGames.length == 0 ? (
          <div className='flex justify-center items-center h-full'>
            <div className='empty-state'><FontAwesomeIcon icon={faGamepad} /><p>No games installed</p></div>
          </div>
        ) : (
          filteredGames.map(i => {
            const gameVersions = (serverVersionList?.versions ?? []).filter(
              v => v.game === i.id
            )
            const installed = gameVersions.filter(v =>
              Object.keys(versionsList).includes(v.id)
            ).length
            return (
              <EntryCard
                key={i.id}
                icon={faGamepad}
                gameIcon={i.icon}
                title={i.name}
                tag={developerMode ? String(i.id) : undefined}
                hint='Click to view game installs. Right-click to manage this game.'
                onClick={() => {
                  setCategory(-1)
                  navigate('/main/game?id=' + i.id)
                }}
                onContextMenu={e => {
                  e.preventDefault()
                  setManagingGame(i.id)
                  setPopupMode(5)
                  setShowPopup(true)
                  setFadeOut(false)
                }}
                meta={
                  <>
                    <MetaItem
                      icon={faDownload}
                      text={
                        gameVersions.length
                          ? `${installed}/${gameVersions.length} installed`
                          : 'No versions yet'
                      }
                      title='Versions installed out of versions available'
                    />
                    {i.official ? (
                      <MetaItem icon={faCheck} tone='good' text='Official' />
                    ) : (
                      <MetaItem
                        icon={i.verified ? faShieldHalved : faWarning}
                        tone={i.verified ? 'good' : 'warn'}
                        text={i.verified ? 'Verified' : 'Unverified'}
                        title={
                          i.verified
                            ? 'This game is verified to be safe'
                            : 'This game is not verified to be safe. Proceed with caution.'
                        }
                      />
                    )}
                  </>
                }
              />
            )
          })
        )}
      </div>
    </div>
  )
}
