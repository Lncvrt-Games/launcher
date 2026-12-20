import type { Game } from './Game'
import type { GameVersion } from './GameVersion'

export interface ServerVersionsResponse {
  versions: GameVersion[]
  games: Game[]
}
