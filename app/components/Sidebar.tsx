'use client'

import '../styles/sidebar.css'
import Icon from '../assets/Icon.png'
import { openUrl } from '@tauri-apps/plugin-opener'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import GameIcon from './GameIcon'
import {
  faCog,
  faDownload,
  faGamepad,
  faHexagonNodes,
  faHome,
  faLayerGroup,
  faUser,
  faUserShield
} from '@fortawesome/free-solid-svg-icons'
import { faDiscord } from '@fortawesome/free-brands-svg-icons'
import { platform, version } from '@tauri-apps/plugin-os'
import { useGlobal } from '../providers/GlobalProvider'
import { getCurrentWindow } from '@tauri-apps/api/window'
import React, { useLayoutEffect, useRef, useState } from 'react'
import { message } from '@tauri-apps/plugin-dialog'
import ExpandArrow from './ExpandArrow'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'

type Indicator = { top: number; height: number; visible: boolean }

export default function Sidebar () {
  const {
    serverVersionList,
    versionsList,
    setShowPopup,
    setPopupMode,
    setFadeOut,
    downloadProgress,
    category,
    setCategory,
    linuxUseWine,
    setManagingGame,
    setManagingCategory,
    settings,
    developerMode,
    accountName,
    accountAdmin,
    sidebarShowGames,
    version: launcherVersion
  } = useGlobal()

  const { pathname } = useLocation()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const navRef = useRef<HTMLElement>(null)
  const [indicator, setIndicator] = useState<Indicator>({
    top: 0,
    height: 0,
    visible: false
  })
  const [devModeClicks, setDevModeClicks] = useState<number>(0)

  const onLibrary =
    pathname === '/main/library' || pathname.startsWith('/main/game')
  const gameId = Number(searchParams.get('id') || 0)

  useLayoutEffect(() => {
    const active = navRef.current?.querySelector<HTMLElement>('.link.active')
    const next: Indicator = active
      ? { top: active.offsetTop, height: active.offsetHeight, visible: true }
      : { top: 0, height: 0, visible: false }
    setIndicator(prev =>
      prev.top === next.top &&
      prev.height === next.height &&
      prev.visible === next.visible
        ? prev
        : next
    )
  })

  const games =
    onLibrary && sidebarShowGames
      ? (serverVersionList?.games ?? []).filter(g =>
          serverVersionList?.versions
            .filter(v => v.game === g.id)
            .some(v => Object.keys(versionsList).includes(v.id))
        )
      : []

  return (
    <aside className='sidebar'>
      {platform() == 'macos' && (
        <div
          className='macos-drag'
          onMouseDown={async e => {
            if (e.buttons === 1) {
              if (e.detail === 2) {
                await getCurrentWindow().toggleMaximize()
              } else {
                await getCurrentWindow().startDragging()
              }
            }
          }}
        />
      )}
      <div
        className={
          'brand flex items-center gap-3 px-4 min-w-0 ' +
          (platform() == 'windows' ? 'pt-1' : 'pt-2') +
          (platform() == 'macos'
            ? Number(version().split('.')[0]) >= 26
              ? ' mt-6'
              : ' mt-5'
            : '')
        }
        onMouseDown={async e => {
          if (platform() != 'macos') return
          if (e.buttons === 1) {
            if (e.detail === 2) {
              await getCurrentWindow().toggleMaximize()
            } else {
              await getCurrentWindow().startDragging()
            }
          }
        }}
      >
        <img draggable={false} src={Icon} width={32} height={32} alt='' />
        <div className='min-w-0'>
          <p className='brand-name lexend-font truncate'>Lncvrt Games</p>
          <p className='brand-version truncate'>Launcher v{launcherVersion}</p>
        </div>
      </div>
      <nav ref={navRef} className='nav-links relative overflow-auto'>
        <span
          aria-hidden
          className='nav-indicator'
          style={{
            transform: `translateY(${indicator.top}px)`,
            height: indicator.height,
            opacity: indicator.visible ? 1 : 0
          }}
        />
        <Link
          draggable={false}
          to='/main'
          className={`link ${pathname === '/main' ? 'active' : ''}`}
        >
          <FontAwesomeIcon icon={faHome} />
          <span className='link-label'>Home</span>
        </Link>
        <Link
          draggable={false}
          to='/main/library'
          className={`link ${onLibrary ? 'active' : ''}`}
          onContextMenu={async e => {
            e.preventDefault()

            if (developerMode) {
              await settings?.set('developerMode', false)
              await message(
                'Developer mode disabled! You can enable it again by right clicking the games button 3 times again.',
                { title: 'Developer mode off', kind: 'info' }
              )
              return
            }

            if (devModeClicks == 2) {
              await settings?.set('developerMode', true)
              setDevModeClicks(0)
              await message(
                'Developer mode sucessfully enabled! You can disable it by right clicking the games button again.',
                { title: 'Developer mode on', kind: 'info' }
              )
            } else {
              setDevModeClicks(devModeClicks + 1)
            }
          }}
        >
          <FontAwesomeIcon icon={faHexagonNodes} />
          <span className='link-label'>Library</span>
          {onLibrary && (
            <div
              className='expand-toggle'
              onClick={async e => {
                e.preventDefault()
                await settings?.set('sidebarShowGames', !sidebarShowGames)
              }}
            >
              <ExpandArrow open={sidebarShowGames} />
            </div>
          )}
        </Link>
        {games.map(i => (
          <React.Fragment key={i.id}>
            <div
              draggable={false}
              className={`link sub-link ${
                pathname === '/main/game' && gameId == i.id ? 'active' : ''
              }`}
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
              title='Click to view game installs.'
            >
              <GameIcon
                icon={i.icon}
                fallback={
                  Object.entries(i.categoryNames).length > 0
                    ? faLayerGroup
                    : faGamepad
                }
                className='w-5 h-5 rounded-sm'
              />
              <span className='link-label'>{i.name}</span>
            </div>
            {Object.entries(i.categoryNames)
              .sort(([a], [b]) => Number(b) - Number(a))
              .filter(([key]) =>
                Object.keys(versionsList).some(v => {
                  const info = serverVersionList?.versions.find(
                    vf => vf.id == v
                  )
                  if (!info) return false
                  if (platform() == 'linux' && info.wine && !linuxUseWine)
                    return false
                  return info.game === i.id && info.category === Number(key)
                })
              )
              .map(([key, value]) => (
                <div
                  key={`${i.id}-${key}`}
                  draggable={false}
                  className={`link sub-link sub-link-nested ${
                    pathname === '/main/game' &&
                    gameId == i.id &&
                    category == Number(key)
                      ? 'active'
                      : ''
                  }`}
                  onClick={() => {
                    setCategory(Number(key))
                    navigate('/main/game?id=' + i.id)
                  }}
                  onContextMenu={e => {
                    e.preventDefault()
                    setManagingGame(i.id)
                    setManagingCategory(Number(key))
                    setPopupMode(6)
                    setShowPopup(true)
                    setFadeOut(false)
                  }}
                  title="Click to view this game's category. Right-click to view category info."
                >
                  <FontAwesomeIcon icon={faGamepad} />
                  <span className='link-label'>{value}</span>
                </div>
              ))}
          </React.Fragment>
        ))}
        {downloadProgress.length != 0 && (
          <button
            className='link'
            onClick={() => {
              setPopupMode(1)
              setShowPopup(true)
              setFadeOut(false)
            }}
          >
            <FontAwesomeIcon icon={faDownload} />
            <span className='link-label'>Downloads</span>
            <span className='nav-badge'>{downloadProgress.length}</span>
          </button>
        )}
        <Link
          draggable={false}
          to='/main/settings'
          className={`link ${pathname === '/main/settings' ? 'active' : ''}`}
        >
          <FontAwesomeIcon icon={faCog} />
          <span className='link-label'>Settings</span>
        </Link>
        <Link
          draggable={false}
          to='/main/account'
          className={`link ${pathname.startsWith('/main/account') ? 'active' : ''}`}
        >
          <FontAwesomeIcon icon={accountAdmin ? faUserShield : faUser} />
          <span className='link-label'>{accountName ?? 'Account'}</span>
        </Link>
        <button
          onClick={() => openUrl('https://games.lncvrt.xyz/discord')}
          className='link'
        >
          <FontAwesomeIcon icon={faDiscord} />
          <span className='link-label'>Community</span>
        </button>
      </nav>
    </aside>
  )
}
