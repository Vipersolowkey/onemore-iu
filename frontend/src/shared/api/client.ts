import { API_BASE_URL } from '@/shared/config/env'

export class ApiError extends Error {
  readonly status?: number
  constructor(message: string, status?: number) {
    super(message)
    this.status = status
  }
}

/** JSON request to the backend under /api/v1, with errors turned into readable messages. */
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${API_BASE_URL}/api/v1${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    })
  } catch {
    throw new ApiError('Không kết nối được máy chủ. Kiểm tra backend đã chạy và VITE_API_BASE_URL.')
  }
  if (!res.ok) {
    let detail = res.statusText
    try {
      const body = await res.json()
      detail = typeof body?.detail === 'string' ? body.detail : JSON.stringify(body?.detail ?? body)
    } catch {
      /* body is not JSON */
    }
    throw new ApiError(`Máy chủ trả lỗi ${res.status}: ${detail}`, res.status)
  }
  return (await res.json()) as T
}
