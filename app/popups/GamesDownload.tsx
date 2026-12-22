import { useGlobal } from '../providers/GlobalProvider'
import { faGamepad, faDownload } from '@fortawesome/free-solid-svg-icons'
import PageHeading from '../components/PageHeading'
import {
  faArrowUpRightFromSquare,
  faInfo
} from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'

export default function GamesDownloadPopup () {
  const {
    serverVersionList,
    setSelectedGame,
    setDownloadCategory,
    setManagingGame,
    setPopupMode,
    setShowPopup,
    setFadeOut,
    setViewingInfoFromDownloads,
    developerMode,
    downloadVersions,
    selectedVersionList,
    setSelectedVersionList
  } = useGlobal()

  return (
    <>
      <PageHeading variant='popup' icon={faGamepad}>Select a game to download</PageHeading>
      <div className='popup-content'>
        {serverVersionList?.games
          .filter(g => {
            const gameVersions = serverVersionList.versions.filter(
              gv => gv.game === g.id
            )
            if (gameVersions.length > 0) return true
          })
          .map((g, i) => (
            <div
              key={i}
              className='popup-entry grid items-center gap-3'
              style={{ gridTemplateColumns: 'auto minmax(0, 1fr) auto' }}
            >
              <button
                className='button btntheme3'
                onClick={() => {
                  setViewingInfoFromDownloads(true)
                  setManagingGame(g.id)
                  setPopupMode(5)
                  setShowPopup(true)
                  setFadeOut(false)
                }}
                title='Click to view game info.'
              >
                <FontAwesomeIcon icon={faInfo} /> Info
              </button>
              <p className='text-2xl text-center truncate' title={g.name}>
                {developerMode ? <span className='text-sm'>{g.id} </span> : ''}
                {g.name}
              </p>
              <button
                className='button btntheme3'
                onClick={() => {
                  setDownloadCategory(null)
                  setSelectedGame(g.id)
                }}
                title='Click to view versions of the game.'
              >
                <FontAwesomeIcon icon={faArrowUpRightFromSquare} /> View
              </button>
            </div>
          ))}
      </div>
      <div className='flex justify-center'>
        <button
          className='button btn-primary w-fit mt-2 -mb-4 flex items-center gap-2'
          onClick={async () => {
            await downloadVersions(
              selectedVersionList.map(versionId => ({
                id: versionId,
                type: 0
              }))
            )
            setPopupMode(1)
          }}
          disabled={selectedVersionList.length == 0}
          title={`Download ${selectedVersionList.length} version${
            selectedVersionList.length == 1 ? '' : 's'
          }.`}
        >
          <FontAwesomeIcon icon={faDownload} />
          Download {selectedVersionList.length} version
          {selectedVersionList.length == 1 ? '' : 's'}
        </button>
        <button
          className='button btntheme1 w-fit mt-2 ml-2 -mb-4'
          onClick={() => setSelectedVersionList([])}
          disabled={selectedVersionList.length == 0}
          title='Click to remove all selected versions for download.'
        >
          Remove All
        </button>
      </div>
    </>
  )
}
