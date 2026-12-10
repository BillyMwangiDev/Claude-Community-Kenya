/**
 * Event covers from an event's own photos.
 *
 * An event with no poster used to show a blank tile in the past-events grid.
 * Now it shows one of its own photos, taken at that event. Never a photo from
 * another event: see eventCover() in components/karibu/photos.ts for why a
 * shared pool was removed. The rows arrive already ordered (featured first,
 * then the album order), so the first photo seen for each event wins.
 */

export interface EventPhotoRow {
  eventSlug: string | null
  url: string
  thumbnailUrl: string | null
}

/** Event slug to the URL of its first photo (thumbnail when there is one). */
export function pickEventCovers(rows: readonly EventPhotoRow[]): Record<string, string> {
  const covers: Record<string, string> = {}
  for (const row of rows) {
    if (!row.eventSlug || covers[row.eventSlug]) continue
    const src = row.thumbnailUrl ?? row.url
    if (src) covers[row.eventSlug] = src
  }
  return covers
}
