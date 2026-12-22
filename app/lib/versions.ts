import type { DownloadProgress } from '../types/DownloadProgress'
import type { GameVersion } from '../types/GameVersion'
import type { ServerVersionsResponse } from '../types/ServerVersionsResponse'

export const needsRevisionUpdate = (
  lastRevision: number | undefined,
  version: string,
  installed: Record<string, number>
) => {
  if (!lastRevision || lastRevision <= 0) return false
  return installed[version] / 1000 <= lastRevision
}

export const availableVersions = (
  {
    serverVersionList,
    installed,
    downloadProgress,
    platformName,
    linuxUseWine
  }: {
    serverVersionList: ServerVersionsResponse | null
    installed: Record<string, number>
    downloadProgress: DownloadProgress[]
    platformName: string | null
    linuxUseWine: boolean
  },
  game?: number,
  versionCategory?: number
): GameVersion[] => {
  if (!serverVersionList) return []

  return serverVersionList.versions
    .filter(v => !Object.keys(installed).includes(v.id))
    .filter(v => !(platformName == 'linux' && v.wine && !linuxUseWine))
    .filter(v => !game || v.game == game)
    .filter(v => versionCategory === undefined || v.category == versionCategory)
    .filter(v => !downloadProgress.some(d => d.version === v.id))
    .sort((a, b) => a.game - b.game)
}
