'use client'

import ProgressBar from '../../../components/ProgressBar'
import UpdaterShell from '../../../components/UpdaterShell'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faCircleCheck,
  faCircleNotch,
  faClock,
  faGaugeHigh,
  faPercent
} from '@fortawesome/free-solid-svg-icons'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { formatEtaSmart } from '../../../lib/util'
import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import prettyBytes from 'pretty-bytes'
import { useEffect, useRef, useState } from 'react'

export default function UpdatingPage () {
  const [started, setStarted] = useState<boolean>(false)
  const [finishing, setFinishing] = useState<boolean>(false)
  const [done, setDone] = useState<boolean>(false)

  const [downloadedBytes, setDownloadedBytes] = useState<number>(0)
  const [totalBytes, setTotalBytes] = useState<number>(0)
  const [etaSeconds, setEtaSeconds] = useState<number>(0)
  const [speedBytes, setSpeedBytes] = useState<number>(0)

  const progressTrackerRef = useRef<{
    lastTimeMs: number | null
    lastDownloaded: number
    smoothedSpeed: number
  }>({
    lastTimeMs: null,
    lastDownloaded: 0,
    smoothedSpeed: 0
  })

  useEffect(() => {
    let cancelled = false
    const unlisteners: (() => void)[] = []

    progressTrackerRef.current = {
      lastTimeMs: null,
      lastDownloaded: 0,
      smoothedSpeed: 0
    }

    const setupListeners = async () => {
      async function addListener<T> (
        eventName: string,
        handler: (payload: T) => void
      ) {
        const unlisten = await listen<T>(eventName, event => {
          if (!cancelled) {
            handler(event.payload)
          }
        })
        if (cancelled) {
          unlisten()
        } else {
          unlisteners.push(unlisten)
        }
      }

      await addListener<string>('update-starting', () => {
        setStarted(true)
        setDownloadedBytes(0)
        setTotalBytes(0)
        setSpeedBytes(0)
        setEtaSeconds(0)
        progressTrackerRef.current = {
          lastTimeMs: performance.now(),
          lastDownloaded: 0,
          smoothedSpeed: 0
        }
      })

      await addListener<string>('update-progress', payload => {
        const [totalStr, downloadedStr] = payload.split(':')
        const total = Number(totalStr)
        const downloaded = Number(downloadedStr)

        if (Number.isNaN(total) || Number.isNaN(downloaded)) {
          return
        }

        const now = performance.now()
        const tracker = progressTrackerRef.current

        setTotalBytes(total)
        setDownloadedBytes(downloaded)

        if (
          tracker.lastTimeMs === null ||
          downloaded < tracker.lastDownloaded
        ) {
          tracker.lastTimeMs = now
          tracker.lastDownloaded = downloaded
          return
        }

        const elapsedSeconds = (now - tracker.lastTimeMs) / 1000
        const deltaBytes = downloaded - tracker.lastDownloaded

        if (elapsedSeconds >= 0.01 && deltaBytes >= 0) {
          const instantaneousSpeed = deltaBytes / elapsedSeconds
          const nextSpeed =
            tracker.smoothedSpeed > 0
              ? 0.25 * instantaneousSpeed + (1 - 0.25) * tracker.smoothedSpeed
              : instantaneousSpeed

          tracker.smoothedSpeed = nextSpeed
          tracker.lastTimeMs = now
          tracker.lastDownloaded = downloaded

          setSpeedBytes(nextSpeed)

          const remainingBytes = Math.max(total - downloaded, 0)
          if (total > 0 && remainingBytes === 0) {
            setEtaSeconds(0)
          } else if (nextSpeed > 1) {
            setEtaSeconds(Math.ceil(remainingBytes / nextSpeed))
          }
        }
      })

      await addListener<string>('update-finishing', () => {
        setFinishing(true)
        setEtaSeconds(0)
      })

      await addListener<string>('update-done', () => {
        setDone(true)
        setEtaSeconds(0)
      })

      if (!cancelled) {
        await invoke('updater_approve_update')
      }
    }

    setupListeners()

    return () => {
      cancelled = true
      unlisteners.forEach(unlisten => unlisten())
    }
  }, [])

  const progressPercent =
    totalBytes > 0
      ? Math.min(Math.max((downloadedBytes / totalBytes) * 100, 0), 100)
      : 0

  const fmt = (n: number) =>
    prettyBytes(n, { minimumFractionDigits: 1, maximumFractionDigits: 1 })

  const title = done
    ? 'Restarting'
    : finishing
      ? 'Finishing up'
      : 'Updating'

  return (
    <UpdaterShell
      title={title}
      subtitle={
        finishing
          ? done
            ? 'The launcher will reopen in a moment'
            : 'Almost done'
          : started
            ? `${fmt(downloadedBytes)} of ${fmt(totalBytes)}`
            : 'Preparing the download'
      }
    >
      {!started && (
        <div className='updater-spinner'>
          <FontAwesomeIcon icon={faCircleNotch} spin className='text-(--accent)' />
        </div>
      )}
      {started && !finishing && (
        <>
          <ProgressBar progress={progressPercent} />
          <div className='stat-row'>
            <Stat icon={faPercent} label='Progress' value={`${progressPercent.toFixed(0)}%`} />
            <Stat icon={faGaugeHigh} label='Speed' value={`${fmt(speedBytes)}/s`} />
            <Stat icon={faClock} label='ETA' value={formatEtaSmart(etaSeconds)} />
          </div>
        </>
      )}
      {started && finishing && (
        <div className='updater-spinner'>
          <FontAwesomeIcon
            icon={done ? faCircleCheck : faCircleNotch}
            spin={!done}
            className='text-(--accent)'
          />
        </div>
      )}
    </UpdaterShell>
  )
}

function Stat ({
  icon,
  label,
  value
}: {
  icon: IconDefinition
  label: string
  value: string
}) {
  return (
    <div className='stat-chip'>
      <span className='stat-chip-label'>
        <FontAwesomeIcon icon={icon} />
        {label}
      </span>
      <span className='stat-chip-value'>{value}</span>
    </div>
  )
}
