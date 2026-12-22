'use client'

import { useNavigate } from 'react-router'
import { useGlobal } from '../../providers/GlobalProvider'
import PageHeading from '../../components/PageHeading'
import GameIcon, { gameIconUrl } from '../../components/GameIcon'
import { SettingsSection } from '../../components/SettingsUI'
import { formatDistanceToNow } from 'date-fns'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faClockRotateLeft,
  faDownload,
  faEllipsis,
  faGamepad,
  faGauge,
  faGear,
  faHexagonNodes,
  faHome,
  faLayerGroup,
  faPlay,
  faRocket
} from '@fortawesome/free-solid-svg-icons'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import type { ReactNode } from 'react'

function StatTile ({
  icon,
  label,
  value
}: {
  icon: IconDefinition
  label: string
  value: ReactNode
}) {
  return (
    <div className='stat-tile'>
      <span className='page-heading-icon'>
        <FontAwesomeIcon icon={icon} />
      </span>
      <div className='min-w-0'>
        <p className='text-2xl font-medium tabular-nums'>{value}</p>
        <p className='text-sm text-gray-300 truncate'>{label}</p>
      </div>
    </div>
  )
}

function QuickAction ({
  icon,
  label,
  description,
  onClick
}: {
  icon: IconDefinition
  label: string
  description: string
  onClick: () => void
}) {
  return (
    <button className='entry-card' onClick={onClick}>
      <span className='entry-card-icon'>
        <FontAwesomeIcon icon={icon} />
      </span>
      <div className='entry-card-body text-left'>
        <p className='entry-card-title'>{label}</p>
        <p className='text-sm text-gray-300 truncate'>{description}</p>
      </div>
    </button>
  )
}

function RecentCard ({
  name,
  image,
  timestamp,
  onPlay,
  onManage
}: {
  name: string
  image?: number | null
  timestamp: number
  onPlay: () => void
  onManage: () => void
}) {
  return (
    <div className='recent-card'>
      <div className='recent-card-art'>
        {image ? (
          <>
            <img
              src={gameIconUrl(image)}
              alt=''
              aria-hidden
              draggable={false}
              className='recent-card-backdrop'
            />
            <div className='recent-card-icon'>
              <GameIcon icon={image} className='w-full h-full' />
            </div>
          </>
        ) : (
          <FontAwesomeIcon icon={faGamepad} />
        )}
      </div>
      <div className='recent-card-body'>
        <p className='recent-card-title' title={name}>
          {name}
        </p>
        <p className='text-sm text-gray-300 truncate'>
          Last played{' '}
          <span title={new Date(timestamp).toString()}>
            {formatDistanceToNow(new Date(timestamp), { addSuffix: true })}
          </span>
        </p>
      </div>
      <div className='recent-card-actions'>
        <button className='button btn-primary flex items-center gap-2' onClick={onPlay}>
          <FontAwesomeIcon icon={faPlay} />
          Play
        </button>
        <button className='button btntheme1 flex items-center gap-2' onClick={onManage}>
          <FontAwesomeIcon icon={faEllipsis} />
          Manage
        </button>
      </div>
    </div>
  )
}

export default function HomePage () {
  const {
    launchesList,
    serverVersionList,
    versionsList,
    accountName,
    launchGame,
    setManagingVersion,
    setPopupMode,
    setShowPopup,
    setFadeOut,
    setSelectedGame,
    setCategory,
    downloadProgress
  } = useGlobal()
  const navigate = useNavigate()

  const filteredLaunchesList = Object.fromEntries(
    Object.entries(launchesList)
      .flatMap(([gameId, launches]) => {
        const entries = Object.entries(launches).filter(([version]) => {
          return (
            serverVersionList?.versions.find(v => version == v.id) &&
            Object.entries(versionsList).find(([v]) => v == version)
          )
        })

        if (entries.length === 0) return []

        const [version, timestamp] = entries.reduce((latest, current) =>
          current[1] > latest[1] ? current : latest
        )

        return [[`${gameId}-${version}`, timestamp] as const]
      })
      .sort((a, b) => b[1] - a[1])
  )

  const recentLaunches = Object.entries(filteredLaunchesList)
    .flatMap(([key, timestamp]) => {
      const versionInfo = serverVersionList?.versions.find(
        v => v.id == key.split('-').slice(1).join('-')
      )
      if (!versionInfo) return []
      const gameId = Number(key.split('-')[0])
      const image = serverVersionList?.games.find(g => g.id == gameId)?.icon
      return [{ key, timestamp, versionInfo, image }]
    })
    .slice(0, 6)

  const installedVersions =
    serverVersionList?.versions.filter(v =>
      Object.keys(versionsList).includes(v.id)
    ) ?? []
  const installedGames =
    serverVersionList?.games.filter(g =>
      installedVersions.some(v => v.game === g.id)
    ) ?? []

  const latestKey = Object.keys(filteredLaunchesList)[0]
  const latestVersion = latestKey
    ? serverVersionList?.versions.find(
        v => v.id == latestKey.split('-').slice(1).join('-')
      )
    : undefined

  const openDownloads = () => {
    setSelectedGame(null)
    setPopupMode(0)
    setShowPopup(true)
    setFadeOut(false)
  }

  return (
    <div className='mx-4 mt-4'>
      <div className='page-header'>
        <PageHeading icon={faHome}>Home</PageHeading>
      </div>
      <div className='page-scroll home-stack'>
        <section className='home-hero'>
          <div className='min-w-0'>
            <p className='text-sm text-gray-300'>Welcome back</p>
            <p className='text-3xl font-medium truncate'>{accountName ?? 'Player'}</p>
            <p className='text-gray-300 mt-1'>
              {installedVersions.length
                ? `${installedGames.length} ${installedGames.length === 1 ? 'game' : 'games'} ready to play`
                : 'Nothing installed yet. Download a game to get started.'}
            </p>
          </div>
          <div className='flex flex-wrap gap-2 shrink-0'>
            {latestVersion ? (
              <button
                className='button btn-primary flex items-center gap-2'
                onClick={async () => await launchGame(latestVersion)}
              >
                <FontAwesomeIcon icon={faPlay} />
                Continue {latestVersion.displayName}
              </button>
            ) : (
              <button
                className='button btn-primary flex items-center gap-2'
                onClick={openDownloads}
              >
                <FontAwesomeIcon icon={faDownload} />
                Download a game
              </button>
            )}
          </div>
        </section>

        <SettingsSection icon={faGauge} title='At a glance' description='Your library right now'>
          <div className='home-stats'>
            <StatTile icon={faGamepad} label='Games' value={installedGames.length} />
            <StatTile icon={faLayerGroup} label='Versions installed' value={installedVersions.length} />
            <StatTile icon={faDownload} label='Downloading now' value={downloadProgress.length} />
          </div>
        </SettingsSection>

        <SettingsSection icon={faClockRotateLeft} title='Jump back in' description='Pick up where you left off'>
          <div className='home-body'>
          {recentLaunches.length === 0 ? (
            <p className='text-gray-300'>You have not launched anything yet.</p>
          ) : (
            <div className='recent-strip'>
              {recentLaunches.map(({ key, timestamp, versionInfo, image }) => (
                <RecentCard
                  key={key}
                  name={versionInfo.displayName}
                  image={image}
                  timestamp={timestamp}
                  onPlay={() => launchGame(versionInfo)}
                  onManage={() => {
                    setManagingVersion(versionInfo.id)
                    setPopupMode(2)
                    setShowPopup(true)
                    setFadeOut(false)
                  }}
                />
              ))}
            </div>
          )}
        </div>
        </SettingsSection>

        {installedGames.length > 0 && (
          <SettingsSection icon={faGamepad} title='Your games' description='Installed games and their versions'>
            <div className='home-body'>
            <div className='game-grid'>
              {installedGames.map(g => {
                const count = installedVersions.filter(v => v.game === g.id).length
                return (
                  <button
                    key={g.id}
                    className='entry-card'
                    onClick={() => {
                      setCategory(-1)
                      navigate('/main/game?id=' + g.id)
                    }}
                  >
                    <span className={g.icon ? 'entry-card-icon game-art' : 'entry-card-icon'}>
                      <GameIcon icon={g.icon} className='w-full h-full' />
                    </span>
                    <div className='entry-card-body text-left'>
                      <p className='entry-card-title'>{g.name}</p>
                      <p className='text-sm text-gray-300 truncate'>
                        {count} {count === 1 ? 'version' : 'versions'} installed
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </SettingsSection>
        )}

        <SettingsSection icon={faRocket} title='Quick actions' description='Jump to the common places'>
          <div className='home-body'>
          <div className='quick-grid'>
            <QuickAction
              icon={faHexagonNodes}
              label='Library'
              description='Browse everything you have installed'
              onClick={() => navigate('/main/library')}
            />
            <QuickAction
              icon={faDownload}
              label='Download games'
              description='Find new games and versions'
              onClick={openDownloads}
            />
            <QuickAction
              icon={faGear}
              label='Settings'
              description='Theme, storage and maintenance'
              onClick={() => navigate('/main/settings')}
            />
          </div>
        </div>
        </SettingsSection>
      </div>
    </div>
  )
}
