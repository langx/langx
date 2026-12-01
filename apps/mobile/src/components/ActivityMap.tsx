/**
 * Twenty weeks: what fits across a phone at the 3px gutter without the map
 * having to scroll, and the number the legend's "weeks ago" reads from.
 */
export const WEEKS = 20

/**
 * Every day this person showed up, and the ones they can still buy back.
 *
 * The grid is drawn from `streakDays` rather than from `dailyActivity`: the
 * streak's day is the user's local one and `dailyActivity` counts UTC days, so
 * shading the squares from the latter would slide the whole map by one for
 * anyone far enough east or west. One source, one meaning.
 */
export interface ActivityMapProps {
  /**
   * Somebody else's map. Read-only: no counts behind the shading, no repair —
   * buying back a day of a stranger's history is not a thing, and the endpoint
   * would refuse anyway.
   */
  handle?: string
}

/**
 * The public map sends a bucket, not a count. Turning it back into the lowest
 * count in each bucket is enough to reproduce the same shade, and is the only
 * thing the grid needs from it.
 */
export const INTENSITY_ACTIONS: Record<number, number> = { 1: 1, 2: 3, 3: 10, 4: 30 }
