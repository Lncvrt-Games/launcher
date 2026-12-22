import { useCallback, useEffect, useRef, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { getCurrentWindow, UserAttentionType } from '@tauri-apps/api/window'
import type { Store } from '@tauri-apps/plugin-store'
import { DownloadProgress } from '../types/DownloadProgress'
import type { DownloadResponse } from '../types/DownloadResponse'
import type { ServerVersionsResponse } from '../types/ServerVersionsResponse'
import { API_BASE, fetchSignedJson } from '../lib/api'
import { notifyUser } from '../lib/notifications'

export type DownloadRequest = {
  id: string
  type: 0 | 1 | 2
  modDownload?: number
  gameId?: number
  modId?: number
  modVersion?: string
}

export type DownloadsState = {
  downloadProgress: DownloadProgress[]
  setDownloadProgress: Dispatch<SetStateAction<DownloadProgress[]>>
  downloadQueue: string[]
  setDownloadQueue: Dispatch<SetStateAction<string[]>>
  downloadVersions: (list: DownloadRequest[]) => Promise<void>
  selectedVersionList: string[]
  setSelectedVersionList: Dispatch<SetStateAction<string[]>>
  pauseDownload: (version: string) => Promise<void>
  resumeDownload: (version: string) => void
  cancelDownload: (version: string) => Promise<void>
  cancelAllDownloads: () => Promise<void>
  clearFailedDownloads: () => void
}

const patchDownload = (
  setDownloadProgress: Dispatch<SetStateAction<DownloadProgress[]>>,
  version: string,
  patch: Partial<DownloadProgress>
) =>
  setDownloadProgress(prev => {
    const i = prev.findIndex(d => d.version === version)
    if (i === -1) return prev
    const copy = [...prev]
    copy[i] = { ...copy[i], ...patch }
    return copy
  })

const recordCompleted = async (
  versions: Store | null,
  download: DownloadProgress,
  versionId: string
) => {
  if (download.type == 1) return
  if (download.type == 2) {
    const currentMods =
      (await versions?.get<Record<string, Record<string, number>>>('mods')) ??
      {}
    const modKey = download.modGame! + '-' + download.modId!
    await versions?.set('mods', {
      ...currentMods,
      [modKey]: {
        ...currentMods[modKey],
        [download.modVersion!]: Date.now()
      }
    })
    return
  }
  const currentList =
    (await versions?.get<Record<string, number>>('list')) ?? {}
  await versions?.set('list', { ...currentList, [versionId]: Date.now() })
}

export const useDownloads = (
  serverVersionList: ServerVersionsResponse | null,
  versions: Store | null
): DownloadsState => {
  const [downloadProgress, setDownloadProgress] = useState<DownloadProgress[]>(
    []
  )
  const [downloadQueue, setDownloadQueue] = useState<string[]>([])
  const [selectedVersionList, setSelectedVersionList] = useState<string[]>([])
  const [isProcessingQueue, setIsProcessingQueue] = useState(false)
  const skipRef = useRef(new Set<string>())

  const downloadVersions = useCallback(
    async (list: DownloadRequest[]): Promise<void> => {
      if (list.length === 0) return
      setSelectedVersionList([])

      const newVersions = list.filter(
        item =>
          !downloadQueue.includes(item.id) &&
          !downloadProgress.some(d => d.version === item.id)
      )
      if (newVersions.length === 0) return

      const newDownloads = newVersions.map(
        item =>
          new DownloadProgress(
            item.id,
            0,
            0,
            false,
            false,
            false,
            false,
            true,
            false,
            0,
            0,
            0,
            false,
            0,
            0,
            null,
            null,
            null,
            item.type,
            item.modDownload ?? null,
            item.gameId ?? null,
            item.modId ?? null,
            item.modVersion ?? null
          )
      )

      setDownloadProgress(prev => [...prev, ...newDownloads])
      setDownloadQueue(prev => [...prev, ...newVersions.map(v => v.id)])
    },
    [downloadQueue, downloadProgress]
  )

  useEffect(() => {
    if (isProcessingQueue || downloadQueue.length === 0) return

    const processNextDownload = async () => {
      setIsProcessingQueue(true)

      const versionId = downloadQueue[0]
      const finish = () => {
        setDownloadQueue(prev => prev.slice(1))
        setIsProcessingQueue(false)
      }

      const downloadInfo = downloadProgress.find(d => d.version == versionId)
      const info = serverVersionList?.versions.find(vf => vf.id == versionId)
      if (
        !downloadInfo ||
        !info ||
        !serverVersionList?.games.some(g => g.id == info.game)
      ) {
        setDownloadProgress(prev => prev.filter(d => d.version !== versionId))
        finish()
        return
      }

      const markFailed = async (reason: string) => {
        setDownloadProgress(prev =>
          prev.map(d =>
            d.version === versionId
              ? {
                  ...d,
                  queued: false,
                  failed: true,
                  progress: 0,
                  failReason: reason
                }
              : d
          )
        )
        await notifyUser(
          'Download Failed',
          `The download for version ${info.displayName} has failed: ${reason}.`
        )
        await getCurrentWindow().requestUserAttention(
          UserAttentionType.Critical
        )
      }

      setDownloadProgress(prev =>
        prev.map(d => (d.version === versionId ? { ...d, queued: false } : d))
      )

      if (skipRef.current.delete(versionId)) {
        setDownloadProgress(prev => prev.filter(d => d.version !== versionId))
        finish()
        return
      }

      const data = await fetchSignedJson<DownloadResponse>(
        API_BASE +
          '/launcher/download' +
          (downloadInfo.type == 0
            ? '?versionId=' + info.id + '&downloadId=' + info.download
            : '?downloadId=' +
              (downloadInfo.type == 1
                ? info.modSupportDownload
                : downloadInfo.modDownload)) +
          (downloadInfo.type == 2 ? '&modId=' + downloadInfo.modId : '')
      )
      if (!data?.success) {
        await markFailed('Could not get a download link from the server')
        finish()
        return
      }

      setDownloadProgress(prev =>
        prev.map(d =>
          d.version === versionId
            ? {
                ...d,
                url: data.data.url,
                executable: downloadInfo.type == 0 ? info.executable : null,
                hash: data.data.hash
              }
            : d
        )
      )

      if (skipRef.current.delete(versionId)) {
        setDownloadProgress(prev => prev.filter(d => d.version !== versionId))
        finish()
        return
      }

      let res: string
      try {
        res = await invoke<string>('download', {
          url: data.data.url,
          name: info.id,
          hash: data.data.hash,
          downloadType: downloadInfo.type,
          modId: String(downloadInfo.modId ?? ''),
          subfolder: info.subfolder ?? null
        })
      } catch {
        res = '-1:Could not start the download'
      }

      if (res === '1') {
        setDownloadProgress(prev => prev.filter(d => d.version !== versionId))
        await recordCompleted(versions, downloadInfo, versionId)
      } else if (res === '0') {
        setDownloadProgress(prev => {
          const i = prev.findIndex(d => d.version === versionId)
          if (i === -1) return prev
          if (prev[i].canceled) return prev.filter((_, idx) => idx !== i)
          const copy = [...prev]
          copy[i] = {
            ...copy[i],
            downloading: false,
            paused: true,
            failed: false
          }
          return copy
        })
      } else if (res.startsWith('-1')) {
        await markFailed(res.slice(3) || 'Unknown error')
      }

      finish()
    }

    processNextDownload()
  }, [
    downloadQueue,
    isProcessingQueue,
    downloadProgress,
    serverVersionList,
    versions
  ])

  useEffect(() => {
    let disposed = false
    let unlisteners: (() => void)[] = []

    const handlers: Record<string, (payload: string) => void> = {
      'download-size': payload => {
        const [version, size] = payload.split(':')
        patchDownload(setDownloadProgress, version, { size: Number(size) })
      },
      'download-progress': payload => {
        const [version, progress, progressBytes, speed, etaSecs] =
          payload.split(':')
        patchDownload(setDownloadProgress, version, {
          progress: Number(progress),
          progressBytes: Number(progressBytes),
          speed: Number(speed),
          etaSecs: Number(etaSecs)
        })
      },
      'download-hash-checking': payload =>
        patchDownload(setDownloadProgress, payload, {
          hash_checking: true,
          downloading: false
        }),
      'unzip-start': payload =>
        patchDownload(setDownloadProgress, payload, {
          hash_checking: false,
          unzipping: true
        }),
      'unzip-progress': payload => {
        const [version, unzipped, unzipTotal] = payload.split(':')
        patchDownload(setDownloadProgress, version, {
          unzipped: Number(unzipped),
          unzipTotal: Number(unzipTotal)
        })
      },
      'download-start': payload =>
        patchDownload(setDownloadProgress, payload, {
          downloading: true,
          paused: false,
          failed: false,
          failReason: undefined
        }),
      'download-stop': payload =>
        patchDownload(setDownloadProgress, payload, { downloading: false })
    }

    Promise.all(
      Object.entries(handlers).map(([event, handler]) =>
        listen<string>(event, e => handler(e.payload))
      )
    ).then(fns => {
      if (disposed) fns.forEach(fn => fn())
      else unlisteners = fns
    })

    return () => {
      disposed = true
      unlisteners.forEach(fn => fn())
    }
  }, [])

  const pauseDownload = async (version: string) => {
    const item = downloadProgress.find(d => d.version === version)
    if (!item?.downloading) return
    await invoke('cancel_download', { name: version })
  }

  const resumeDownload = (version: string) => {
    skipRef.current.delete(version)
    setDownloadProgress(prev =>
      prev.map(d =>
        d.version === version
          ? {
              ...d,
              queued: true,
              downloading: false,
              paused: false,
              failed: false,
              failReason: undefined,
              canceled: false
            }
          : d
      )
    )
    setDownloadQueue(prev => (prev.includes(version) ? prev : [...prev, version]))
  }

  const cancelDownload = async (version: string) => {
    const item = downloadProgress.find(d => d.version === version)
    if (!item) return
    if (item.downloading) {
      patchDownload(setDownloadProgress, version, { canceled: true })
      await invoke('cancel_download', { name: version })
      return
    }
    if (version === downloadQueue[0]) {
      skipRef.current.add(version)
      patchDownload(setDownloadProgress, version, { canceled: true })
      return
    }
    setDownloadQueue(prev => prev.filter(id => id !== version))
    setDownloadProgress(prev => prev.filter(d => d.version !== version))
  }

  const cancelAllDownloads = async () => {
    const head = downloadQueue[0]
    const activeIds = downloadProgress
      .filter(d => d.downloading || d.version === head)
      .map(d => d.version)
    setDownloadQueue(prev => prev.filter(id => activeIds.includes(id)))
    setDownloadProgress(prev =>
      prev
        .filter(d => activeIds.includes(d.version))
        .map(d => ({ ...d, canceled: true }))
    )
    for (const id of activeIds) {
      if (downloadProgress.find(d => d.version === id)?.downloading) {
        await invoke('cancel_download', { name: id })
      } else {
        skipRef.current.add(id)
      }
    }
  }

  const clearFailedDownloads = () =>
    setDownloadProgress(prev => prev.filter(d => !d.failed))

  return {
    downloadProgress,
    setDownloadProgress,
    downloadQueue,
    setDownloadQueue,
    downloadVersions,
    selectedVersionList,
    setSelectedVersionList,
    pauseDownload,
    resumeDownload,
    cancelDownload,
    cancelAllDownloads,
    clearFailedDownloads
  }
}
