import { useGlobal } from '../providers/GlobalProvider'
import PageHeading from '../components/PageHeading'
import GameIcon from '../components/GameIcon'
import ProgressBar from '../components/ProgressBar'
import { MetaItem } from '../components/EntryCard'
import { formatEtaSmart } from '../lib/util'
import prettyBytes from 'pretty-bytes'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faClock,
  faDownload,
  faFileZipper,
  faHourglassHalf,
  faPause,
  faPlay,
  faPlug,
  faPuzzlePiece,
  faRotateRight,
  faShieldHalved,
  faTrash,
  faTriangleExclamation,
  faXmark,
  faCircleCheck
} from '@fortawesome/free-solid-svg-icons'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import type { DownloadProgress } from '../types/DownloadProgress'

const fmtBytes = (n: number) =>
  prettyBytes(n, { minimumFractionDigits: 1, maximumFractionDigits: 1 })

function statusOf (
  v: DownloadProgress,
  queuePosition: number
): { label: string; icon: IconDefinition; tone: 'neutral' | 'good' | 'warn' } {
  if (v.canceled) return { label: 'Cancelling', icon: faXmark, tone: 'neutral' }
  if (v.failed)
    return { label: 'Failed', icon: faTriangleExclamation, tone: 'warn' }
  if (v.hash_checking)
    return { label: 'Verifying', icon: faShieldHalved, tone: 'neutral' }
  if (v.unzipping)
    return { label: 'Unzipping', icon: faFileZipper, tone: 'neutral' }
  if (v.downloading)
    return { label: 'Downloading', icon: faDownload, tone: 'good' }
  if (v.paused) return { label: 'Paused', icon: faPause, tone: 'neutral' }
  if (v.queued)
    return {
      label: queuePosition <= 0 ? 'Up next' : `Queued #${queuePosition + 1}`,
      icon: faClock,
      tone: 'neutral'
    }
  return { label: 'Waiting', icon: faHourglassHalf, tone: 'neutral' }
}

export default function DownloadsPopup () {
  const {
    downloadProgress,
    downloadQueue,
    serverVersionList,
    pauseDownload,
    resumeDownload,
    cancelDownload,
    cancelAllDownloads,
    clearFailedDownloads
  } = useGlobal()

  const failedCount = downloadProgress.filter(d => d.failed).length
  const activeCount = downloadProgress.filter(d => d.downloading).length
  const queuedCount = downloadProgress.filter(
    d => d.queued && !d.failed && !d.downloading
  ).length
  const pausedCount = downloadProgress.filter(d => d.paused).length

  return (
    <>
      <PageHeading variant='popup' icon={faDownload}>
        Downloads
      </PageHeading>

      <div className='download-summary'>
        <div className='flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-300'>
          <MetaItem icon={faDownload} tone='good' text={`${activeCount} active`} />
          <MetaItem icon={faClock} text={`${queuedCount} queued`} />
          <MetaItem icon={faPause} text={`${pausedCount} paused`} />
          {failedCount > 0 && (
            <MetaItem
              icon={faTriangleExclamation}
              tone='warn'
              text={`${failedCount} failed`}
            />
          )}
        </div>
        <div className='flex items-center gap-2 shrink-0'>
          {failedCount > 0 && (
            <button className='button btntheme1' onClick={clearFailedDownloads}>
              <FontAwesomeIcon icon={faTrash} />
              Clear failed
            </button>
          )}
          <button
            className='button btn-danger flex items-center gap-2'
            disabled={downloadProgress.length === 0}
            onClick={() => cancelAllDownloads()}
          >
            <FontAwesomeIcon icon={faXmark} />
            Cancel all
          </button>
        </div>
      </div>

      <div className='download-list'>
        {downloadProgress.length === 0 && (
          <div className='empty-state'>
            <FontAwesomeIcon icon={faCircleCheck} />
            <p>No downloads right now</p>
          </div>
        )}
        {downloadProgress.map(v => {
          const info = serverVersionList?.versions.find(vf => vf.id == v.version)
          const queuePosition = downloadQueue.indexOf(v.version)
          const status = statusOf(v, queuePosition)
          const name = info?.displayName ?? v.version
          const kind =
            v.type == 1 ? 'Mod loader' : v.type == 2 ? 'Mod' : 'Game version'
          const kindIcon = v.type == 1 ? faPlug : v.type == 2 ? faPuzzlePiece : faDownload
          const gameIcon = serverVersionList?.games.find(
            g => g.id == (info?.game ?? v.modGame)
          )?.icon
          const isRunning = v.downloading || v.hash_checking || v.unzipping

          const progress = v.unzipping
            ? v.unzipTotal > 0
              ? (v.unzipped / v.unzipTotal) * 100
              : 0
            : v.hash_checking
              ? 100
              : v.progress

          return (
            <div key={v.version} className='download-card'>
              <div className='flex items-center gap-3 min-w-0'>
                <span className={gameIcon ? 'entry-card-icon game-art' : 'entry-card-icon'}>
                  <GameIcon icon={gameIcon} fallback={kindIcon} className='w-full h-full' />
                </span>
                <div className='flex flex-col min-w-0 flex-1'>
                  <p className='entry-card-title'>{name}</p>
                  <p className='text-sm text-gray-300 truncate'>{kind}</p>
                  {v.failed && v.failReason && (
                    <p className='text-sm text-red-300 truncate' title={v.failReason}>
                      {v.failReason}
                    </p>
                  )}
                </div>
                <MetaItem icon={status.icon} tone={status.tone} text={status.label} />
              </div>

              <ProgressBar progress={progress} />

              <div className='flex items-center justify-between gap-3'>
                <p className='text-sm text-gray-300 truncate min-w-0'>
                  {v.unzipping
                    ? `${v.unzipped} / ${v.unzipTotal} files`
                    : v.failed
                      ? 'The download did not finish. Retry to continue from where it stopped.'
                      : v.queued && !v.downloading
                        ? 'Waiting for the downloads before it'
                        : `${fmtBytes(v.progressBytes)} of ${fmtBytes(v.size)}${
                            v.downloading
                              ? ` · ${fmtBytes(v.speed)}/s · ${formatEtaSmart(v.etaSecs)} left`
                              : ''
                          }`}
                </p>
                <div className='flex items-center gap-2 shrink-0'>
                  {v.downloading && !v.canceled && (
                    <>
                      <button
                        className='button btntheme1 flex items-center gap-2'
                        onClick={() => pauseDownload(v.version)}
                      >
                        <FontAwesomeIcon icon={faPause} />
                        Pause
                      </button>
                      <button
                        className='button btn-danger flex items-center gap-2'
                        onClick={() => cancelDownload(v.version)}
                      >
                        <FontAwesomeIcon icon={faXmark} />
                        Cancel
                      </button>
                    </>
                  )}
                  {v.paused && (
                    <>
                      <button
                        className='button btn-primary flex items-center gap-2'
                        onClick={() => resumeDownload(v.version)}
                      >
                        <FontAwesomeIcon icon={faPlay} />
                        Resume
                      </button>
                      <button
                        className='button btn-danger flex items-center gap-2'
                        onClick={() => cancelDownload(v.version)}
                      >
                        <FontAwesomeIcon icon={faXmark} />
                        Cancel
                      </button>
                    </>
                  )}
                  {v.failed && (
                    <>
                      <button
                        className='button btn-primary flex items-center gap-2'
                        onClick={() => resumeDownload(v.version)}
                      >
                        <FontAwesomeIcon icon={faRotateRight} />
                        Retry
                      </button>
                      <button
                        className='button btntheme1 flex items-center gap-2'
                        onClick={() => cancelDownload(v.version)}
                      >
                        <FontAwesomeIcon icon={faTrash} />
                        Remove
                      </button>
                    </>
                  )}
                  {v.queued && !v.failed && !v.downloading && !v.canceled && (
                    <button
                      className='button btn-danger flex items-center gap-2'
                      onClick={() => cancelDownload(v.version)}
                    >
                      <FontAwesomeIcon icon={faXmark} />
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}
