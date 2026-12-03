import { ViewersScreenV3 } from '../../src/screens/people/ViewersScreenV3'

/**
 * Who looked, and when.
 *
 * A row is one person on one day — visits inside ten minutes of each other
 * count once, which the server decides. It used to be one row per person for
 * life with "43×" next to it, which said how keen somebody was and nothing
 * about when. The count is back beside the time, but it is that day's, on a
 * dated row: "×3, 10 min" says how often and when at once, and a single visit
 * says nothing extra. Above the list, one line with the last seven days'
 * visits: a count, so it is said to the free tier too, above the rows that
 * hide the names.
 */
export default function ViewersRoute() {
  return <ViewersScreenV3 />
}
