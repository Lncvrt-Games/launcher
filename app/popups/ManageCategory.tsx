import {
  faDownload,
  faGamepad,
  faHardDrive
} from '@fortawesome/free-solid-svg-icons'
import { faLayerGroup } from '@fortawesome/free-solid-svg-icons'
import PageHeading from '../components/PageHeading'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { useGlobal } from '../providers/GlobalProvider'
import { invoke } from '@tauri-apps/api/core'
import { useEffect, useMemo, useState } from 'react'
import prettyBytes from 'pretty-bytes'

export default function ManageCategoryPopup () {
  const {
    versionsList,
    serverVersionList,
    closePopup,
    versions,
    managingGame,
    managingCategory,
    uninstallVersion
  } = useGlobal()
  const [categorySize, setCategorySize] = useState<number>(0)

  const gameInfo = serverVersionList?.games.find(g => g.id == managingGame)
  const categoryName =
    managingCategory != null
      ? gameInfo?.categoryNames[managingCategory]
      : undefined

  const categoryVersions = useMemo(
    () =>
      serverVersionList?.versions.filter(
        v => v.game == managingGame && v.category == managingCategory
      ) ?? [],
    [serverVersionList, managingGame, managingCategory]
  )
  const versionsInstalled = useMemo(
    () =>
      categoryVersions.filter(v => Object.keys(versionsList).includes(v.id)),
    [categoryVersions, versionsList]
  )

  useEffect(() => {
    if (versionsInstalled.length == 0) return

    let cancelled = false

    const run = async () => {
      let total = 0
      setCategorySize(0)

      for (const version of versionsInstalled) {
        if (cancelled) return

        const size = await invoke<string>('folder_size', {
          version: version.id
        }).catch(() => '0')

        total += Number(size)
        setCategorySize(total)
      }
    }

    run()

    return () => {
      cancelled = true
    }
  }, [versionsInstalled])

  return (
    <>
      <PageHeading variant='popup' icon={faLayerGroup}>Viewing {categoryName}</PageHeading>
      <div className='popup-content h-full w-full flex justify-center items-center flex-col gap-2'>
        <div className='flex flex-row gap-2 justify-center'>
          <div className='entry-info-item'>
            <FontAwesomeIcon icon={faGamepad} color='lightgray' />
            <p>Game: {gameInfo?.name}</p>
          </div>
          <div className='entry-info-item'>
            <FontAwesomeIcon icon={faDownload} color='lightgray' />
            <p>
              {categoryVersions.length
                ? `${versionsInstalled.length}/${categoryVersions.length}`
                : 'N/A'}{' '}
              versions installed
            </p>
          </div>
        </div>
        {versionsInstalled.length != 0 && (
          <div className='flex flex-row gap-2 justify-center'>
            <div className='entry-info-item'>
              <FontAwesomeIcon icon={faHardDrive} color='lightgray' />
              <p>
                Size on disk:{' '}
                {prettyBytes(categorySize, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2
                })}
              </p>
            </div>
            <button
              className='button btn-danger'
              onClick={async () => {
                closePopup()

                const ids = versionsInstalled.map(v => v.id)
                await versions?.set(
                  'list',
                  Object.fromEntries(
                    Object.entries(versionsList).filter(
                      ([k]) => !ids.includes(k)
                    )
                  )
                )

                for (const id of ids) await uninstallVersion(id, false)
              }}
              title='Click to uninstall all versions in this category. This will NOT remove any progress or any save files.'
            >
              Uninstall
            </button>
          </div>
        )}
      </div>
    </>
  )
}
