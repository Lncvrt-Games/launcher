import { faDownload } from '@fortawesome/free-solid-svg-icons'
import { faLayerGroup } from '@fortawesome/free-solid-svg-icons'
import PageHeading from '../components/PageHeading'
import { useGlobal } from '../providers/GlobalProvider'
import {
  faAdd,
  faArrowUpRightFromSquare,
  faInfo,
  faRemove
} from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'

export default function VersionsDownloadPopup () {
  const {
    serverVersionList,
    getSpecialVersionsList,
    selectedVersionList,
    setSelectedVersionList,
    setManagingVersion,
    setManagingGame,
    setManagingCategory,
    setPopupMode,
    selectedGame,
    setViewingInfoFromDownloads,
    downloadVersions,
    developerMode,
    downloadCategory,
    setDownloadCategory
  } = useGlobal()

  const game = serverVersionList?.games.find(g => g.id === selectedGame)

  if (!selectedGame || !game) return null

  const categoryIds = Object.keys(game.categoryNames).map(Number)
  const allVersions = getSpecialVersionsList(selectedGame)
  const inCategoryView =
    downloadCategory != null && categoryIds.includes(downloadCategory)

  const list = inCategoryView
    ? allVersions.filter(v => v.category === downloadCategory)
    : allVersions.filter(v => !categoryIds.includes(v.category))
  const categories = inCategoryView
    ? []
    : Object.entries(game.categoryNames)
        .map(([key, name]) => ({
          id: Number(key),
          name,
          versions: allVersions.filter(v => v.category === Number(key))
        }))
        .filter(c => c.versions.length > 0)
        .sort((a, b) => b.id - a.id)

  const allIds = (inCategoryView ? list : allVersions).map(v => v.id)
  const allSelected =
    allIds.length > 0 && allIds.every(id => selectedVersionList.includes(id))

  return (
    <>
      <PageHeading variant='popup' icon={faLayerGroup} gameIcon={game?.icon}>
        {inCategoryView
          ? `Select versions to download from ${game.categoryNames[downloadCategory]}`
          : 'Select versions to download'}
      </PageHeading>
      <div className='popup-content'>
        {categories.length != 0 || list.length != 0 ? (
          <>
            {categories.map(c => {
              const selectedCount = c.versions.filter(v =>
                selectedVersionList.includes(v.id)
              ).length
              return (
                <div
                  key={`category-${c.id}`}
                  className='popup-entry grid items-center gap-3'
                  style={{ gridTemplateColumns: 'auto minmax(0, 1fr) auto' }}
                >
                  <button
                    className='button btntheme1'
                    onClick={() => {
                      setManagingGame(game.id)
                      setManagingCategory(c.id)
                      setViewingInfoFromDownloads(true)
                      setPopupMode(6)
                    }}
                    title='Click to view category info.'
                  >
                    <FontAwesomeIcon icon={faInfo} /> Info
                  </button>
                  <p
                    className='text-2xl text-center truncate'
                    title={`${c.name} (${c.versions.length} available${
                      selectedCount ? `, ${selectedCount} selected` : ''
                    })`}
                  >
                    {developerMode ? (
                      <span className='text-sm'>{c.id} </span>
                    ) : (
                      ''
                    )}
                    {c.name}
                  </p>
                  <button
                    className='button btntheme1'
                    onClick={() => setDownloadCategory(c.id)}
                    title='Click to view versions in this category.'
                  >
                    <FontAwesomeIcon icon={faArrowUpRightFromSquare} /> View
                  </button>
                </div>
              )
            })}
            {list.map(v => (
              <div
                key={v.id}
                className='popup-entry grid items-center gap-3'
                style={{ gridTemplateColumns: 'auto minmax(0, 1fr) auto' }}
              >
                <button
                  className='button btntheme1'
                  onClick={() => {
                    setManagingVersion(v.id)
                    setViewingInfoFromDownloads(true)
                    setPopupMode(2)
                  }}
                  title='Click to view version info.'
                >
                  <FontAwesomeIcon icon={faInfo} /> Info
                </button>
                <p
                  className='text-2xl text-center truncate'
                  title={v.displayName}
                >
                  {developerMode ? (
                    <span className='text-sm'>{v.id} </span>
                  ) : (
                    ''
                  )}
                  {v.displayName}
                </p>
                <button
                  className='button btntheme1'
                  onClick={() => {
                    setSelectedVersionList(prev =>
                      prev.includes(v.id)
                        ? prev.filter(i => i !== v.id)
                        : [...prev, v.id]
                    )
                  }}
                  title={
                    selectedVersionList.includes(v.id)
                      ? 'This version will be downloaded. Click to remove from the list of versions that will be downloaded.'
                      : 'This version will NOT be downloaded. Click to add from the list of versions that will be downloaded.'
                  }
                >
                  {selectedVersionList.includes(v.id) ? (
                    <>
                      <FontAwesomeIcon icon={faRemove} /> Remove
                    </>
                  ) : (
                    <>
                      <FontAwesomeIcon icon={faAdd} /> Add
                    </>
                  )}
                </button>
              </div>
            ))}
          </>
        ) : (
          <div className='flex flex-col gap-2 justify-center text-center w-full h-full'>
            <div className='empty-state'><FontAwesomeIcon icon={faDownload} /><p>No versions available to download</p></div>
            <p>
              You may already have all versions installed for this{' '}
              {inCategoryView ? 'category' : 'game'}
            </p>
          </div>
        )}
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
            setDownloadCategory(null)
            setPopupMode(1)
          }}
          disabled={selectedVersionList.length == 0}
          title={`Download ${selectedVersionList.length} version${
            selectedVersionList.length == 1 ? '' : 's'
          } of ${game.name}.`}
        >
          <FontAwesomeIcon icon={faDownload} />
          Download {selectedVersionList.length} version
          {selectedVersionList.length == 1 ? '' : 's'}
        </button>
        <button
          className='button btntheme1 w-fit mt-2 ml-2 -mb-4'
          onClick={() => {
            setSelectedVersionList(prev =>
              allSelected
                ? prev.filter(id => !allIds.includes(id))
                : [...prev, ...allIds.filter(id => !prev.includes(id))]
            )
          }}
          disabled={allIds.length == 0}
          title={
            allSelected
              ? 'Click to remove all selected versions for download.'
              : 'Click to add all versions for download.'
          }
        >
          {allSelected ? 'Remove All' : 'Add All'}
        </button>
      </div>
    </>
  )
}
