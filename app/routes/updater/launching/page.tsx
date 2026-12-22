'use client'

import UpdaterShell from '../../../components/UpdaterShell'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCircleNotch } from '@fortawesome/free-solid-svg-icons'

export default function LaunchingPage () {
  return (
    <UpdaterShell title='Launching' subtitle='Starting the launcher'>
      <div className='updater-spinner'>
        <FontAwesomeIcon icon={faCircleNotch} spin className='text-(--accent)' />
        <span>Almost there</span>
      </div>
    </UpdaterShell>
  )
}
