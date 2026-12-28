/** Every API request starts with this. Set `VITE_API_BASE_URL` to point somewhere else. */
export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1'
).replace(/\/+$/, '')

/** The API's origin, which Better Auth's client takes apart from its path. */
export const API_ORIGIN = new URL(API_BASE_URL, window.location.origin).origin
