'use client'

import { Outlet } from 'react-router'

export default function RootLayout () {
  return (
    <>
      <html lang='en'>
        <body className='dark-theme'>
          <div className='w-screen h-screen flex items-center justify-center lexend-font'>
            <Outlet />
          </div>
        </body>
      </html>
    </>
  )
}
