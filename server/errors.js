export class HttpError extends Error {
  constructor(status, message, details) {
    super(message)
    this.status = status
    this.details = details
  }
}

export const badRequest = (message, details) => new HttpError(400, message, details)
export const unauthorized = (message = 'Authentication required.') => new HttpError(401, message)
export const forbidden = (message = 'You do not have permission to do this.') =>
  new HttpError(403, message)
export const notFound = (message = 'Resource not found.') => new HttpError(404, message)
export const conflict = (message, details) => new HttpError(409, message, details)
export const tooMany = (message = 'Too many requests. Try again later.') => new HttpError(429, message)
