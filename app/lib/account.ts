import { fetch } from '@tauri-apps/plugin-http'
import type { Store } from '@tauri-apps/plugin-store'
import { API_BASE, fetchSignedJson } from './api'
import { verifySignature } from './util'
import type { ServerVersionsResponse } from '../types/ServerVersionsResponse'

export type LoginData = {
  session: string
  username: string
  id: string
  admin: boolean
}

export type AccountResult =
  | { tampered: true }
  | {
      tampered: false
      success: boolean
      message?: string
      data?: unknown
    }

export const accountRequest = async (
  path: string,
  body: Record<string, string>,
  authorization?: string
): Promise<AccountResult> => {
  try {
    const response = await fetch(API_BASE + '/account/' + path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(authorization !== undefined ? { authorization } : {})
      },
      body: JSON.stringify(body)
    })
    const signature = response.headers.get('x-signature') ?? ''
    const data = await response.json()
    if (
      response.status != 200 ||
      !(await verifySignature(JSON.stringify(data), signature))
    )
      return { tampered: true }
    return { tampered: false, ...data }
  } catch {
    return {
      tampered: false,
      success: false,
      message: 'Could not reach the server. Check your connection and try again.'
    }
  }
}

export const refreshManifest = async (
  session: string,
  setServerVersionList: (value: ServerVersionsResponse | null) => void
) => {
  const manifest = await fetchSignedJson<ServerVersionsResponse>(
    API_BASE + '/launcher/versions',
    { Authorization: session }
  )
  if (manifest) setServerVersionList(manifest)
}

export const saveLogin = async (account: Store | null, login: LoginData) => {
  await account?.set('session', login.session)
  await account?.set('name', login.username)
  await account?.set('id', login.id)
  await account?.set('admin', login.admin)
}
