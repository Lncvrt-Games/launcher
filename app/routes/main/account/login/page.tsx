'use client'

import { faRightToBracket } from '@fortawesome/free-solid-svg-icons'
import { AccountCard, AccountFrame, LoginForm, useAccountDone } from '../../../../components/AccountUI'

export default function AccountLoginPage () {
  const done = useAccountDone()
  return (
    <AccountFrame icon={faRightToBracket} title='Log in'>
      <AccountCard>
        <LoginForm
          errorTitle='Failed to login'
          submitLabel='Log in'
          showLinks
          onDone={done}
        />
      </AccountCard>
    </AccountFrame>
  )
}
