export const SLUG_MAX_LENGTH = 40

/** The slug the API would accept for this name, or an empty string when nothing is left. */
export function claimableSlug(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/-+$/, '')
}
