export interface Game {
  id: number
  name: string
  icon: number | null
  official: boolean
  verified: boolean
  developer: string | null
  categoryNames: Record<string, string>
}
