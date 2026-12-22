'use client'

import { faArrowsRotate } from '@fortawesome/free-solid-svg-icons'
import { AccountCard, AccountFrame, LoginForm, useAccountDone } from '../../../../components/AccountUI'

export default function AccountRefreshLoginPage () {
  const done = useAccountDone()
  return (
    <AccountFrame icon={faArrowsRotate} title='Refresh login' back>
      <AccountCard>
        <LoginForm
          errorTitle='Failed to refresh login'
          submitLabel='Refresh login'
          onDone={done}
        />
      </AccountCard>
    </AccountFrame>
  )
}
