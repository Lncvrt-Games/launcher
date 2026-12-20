'use client'

import { Outlet } from 'react-router'

export default function RootLayout () {
  return (
    <div className='dark-theme w-screen h-screen flex items-center justify-center lexend-font'>
      <Outlet />
    </div>
  )
}
