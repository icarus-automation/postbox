/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the Postbox API, with `/api/v1` and no trailing slash. */
  readonly VITE_API_BASE_URL?: string
}
