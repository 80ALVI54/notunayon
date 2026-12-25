export class ApiError extends Error {
  status: number
  details?: Record<string, unknown>
  code?: string

  constructor(message: string, status: number, details?: Record<string, unknown>, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
    this.code = code
  }
}

interface ApiOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  signal?: AbortSignal
}

export async function api<T = unknown>(path: string, options: ApiOptions = {}): Promise<T> {
  const { method = 'GET', body, signal } = options
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  let response: Response
  try {
    response = await fetch(path, {
      method,
      headers,
      credentials: 'same-origin',
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    })
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error
    throw new ApiError('Network error. Check your connection and try again.', 0)
  }
  if (response.status === 204) return undefined as T
  const text = await response.text()
  let data: unknown = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = null
    }
  }
  if (!response.ok) {
    const payload = (data || {}) as { error?: string; details?: Record<string, unknown>; code?: string }
    // A protected call returned 401: the login session is missing or has expired.
    // Tell the app shell so it can send the user back to the login page.
    if (response.status === 401 && !path.startsWith('/api/auth/')) {
      window.dispatchEvent(new Event('notunayon:unauthorized'))
      throw new ApiError('Your session has ended. Please log in again.', response.status, payload.details, payload.code)
    }
    throw new ApiError(payload.error || `Request failed (${response.status}).`, response.status, payload.details, payload.code)
  }
  return data as T
}

export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error && error.message) return error.message
  return fallback
}

export async function uploadImageFile(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new ApiError('Only JPG, PNG, or WEBP images are allowed.', 400)
  }
  if (file.size > 2.5 * 1024 * 1024) {
    throw new ApiError('Image must be 2.5 MB or smaller.', 400)
  }
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Could not read the image file.'))
    reader.readAsDataURL(file)
  })
  const result = await api<{ url: string }>('/api/uploads/image', { method: 'POST', body: { data } })
  return result.url
}
