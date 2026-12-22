'use client'

import { faDownload } from '@fortawesome/free-solid-svg-icons'
import PageHeading from '../components/PageHeading'
import {
  faArrowUpRightFromSquare,
  faHardDrive
} from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { useGlobal } from '../providers/GlobalProvider'
import { invoke } from '@tauri-apps/api/core'
import { useEffect, useState } from 'react'
import prettyBytes from 'pretty-bytes'
import { openFolder } from '../lib/util'

export default function ManageVersionPopup () {
  const {
    versionsList,
    serverVersionList,
    managingVersion,
    viewingInfoFromDownloads,
    setManagingVersion,
    closePopup,
    setPopupMode,
    setSelectedVersionList,
    downloadVersions,
    uninstallVersion
  } = useGlobal()
  const [versionSize, setVersionSize] = useState<number>(0)

  useEffect(() => {
    if (viewingInfoFromDownloads) return
    invoke<string>('folder_size', {
      version: managingVersion
    }).then(size => {
      setVersionSize(Number(size))
    })
  }, [managingVersion, setVersionSize, viewingInfoFromDownloads])

  if (!managingVersion) return null

  const versionInfo = serverVersionList?.versions.find(
    vf => vf.id == managingVersion
  )

  return (
    <>
      <PageHeading variant='popup' icon={faDownload}>Viewing {versionInfo?.displayName}</PageHeading>
      <div className='popup-content h-full w-full flex justify-center items-center flex-col gap-2'>
        <div className='flex flex-row gap-2 justify-center'>
          {!viewingInfoFromDownloads && (
            <div className='entry-info-item'>
              <p>
                Installed{' '}
                {new Intl.DateTimeFormat(undefined).format(
                  versionsList[managingVersion] ?? 0
                )}
              </p>
            </div>
          )}
          {versionInfo && (
            <>
              {versionInfo.releaseDate != 0 && (
                <div className='entry-info-item'>
                  <p>
                    Released{' '}
                    {new Intl.DateTimeFormat(undefined).format(
                      versionInfo?.releaseDate
                        ? versionInfo.releaseDate * 1000
                        : 0
                    )}
                  </p>
                </div>
              )}
              {versionInfo.changelog && (
                <button
                  className='button btntheme1'
                  onClick={() => setPopupMode(4)}
                >
                  View Changelog
                  <FontAwesomeIcon icon={faArrowUpRightFromSquare} />
                </button>
              )}
            </>
          )}
        </div>
        {!viewingInfoFromDownloads && (
          <div className='flex flex-row gap-2 justify-center'>
            <div className='entry-info-item'>
              <FontAwesomeIcon icon={faHardDrive} color='lightgray' />
              <p>
                Size on disk:{' '}
                {prettyBytes(versionSize, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2
                })}
              </p>
            </div>
            <button
              className='button btntheme1'
              onClick={async () => openFolder(managingVersion)}
              title="Click to browse the game's files."
            >
              Open Folder
              <FontAwesomeIcon icon={faArrowUpRightFromSquare} />
            </button>
            <button
              className='button btn-danger'
              onClick={async () => {
                closePopup()
                uninstallVersion(managingVersion)
              }}
              title='Click to uninstall this game. This will NOT remove any progress or any save files.'
            >
              Uninstall
            </button>
            <button
              className='button btntheme1'
              onClick={async () => {
                setManagingVersion(null)
                setPopupMode(1)

                uninstallVersion(managingVersion)

                setSelectedVersionList([managingVersion])
                await downloadVersions([
                  {
                    id: managingVersion,
                    type: 0
                  }
                ])
              }}
              title="Click to reinstall this game. This will NOT remove any progress or any save files. This WILL uninstall any modifications to the game's executable files."
            >
              Reinstall
            </button>
          </div>
        )}
      </div>
    </>
  )
}
