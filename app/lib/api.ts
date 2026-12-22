import { app } from '@tauri-apps/api'
import { fetch } from '@tauri-apps/plugin-http'
import { arch, platform } from '@tauri-apps/plugin-os'
import { verifySignature } from './util'

export const API_BASE = 'https://games.lncvrt.xyz/api'

export const fetchSignedJson = async <T>(
  url: string,
  extraHeaders: Record<string, string> = {}
): Promise<T | null> => {
  try {
    const response = await fetch(url, {
      headers: {
        Requester: 'LncvrtGamesLauncherClient',
        ClientVersion: await app.getVersion(),
        ClientPlatform: platform() + '-' + arch(),
        ...extraHeaders
      }
    })
    const signature = response.headers.get('x-signature') ?? ''
    const data = await response.json()
    if (
      response.status != 200 ||
      !(await verifySignature(JSON.stringify(data), signature))
    )
      return null
    return data as T
  } catch {
    return null
  }
}
