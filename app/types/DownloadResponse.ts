export interface DownloadResponse {
  success: boolean
  data: {
    url: string
    hash: string
  }
}
