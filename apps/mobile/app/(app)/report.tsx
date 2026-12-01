import { ReportScreenV3 } from '../../src/screens/people/ReportScreenV3'

/**
 * Reporting, as a screen.
 *
 * It used to be a `chooseAlert` in three places, listing three of the six
 * reasons the API accepts and sending none of the `details` the schema has
 * always had. Both limits came from the shape: a native action sheet cannot
 * take free text, and seven options in one is not a list anybody reads.
 *
 * The reasons live here once rather than in each caller, which is also what
 * makes `REPORT_REASONS` the only place to add one — the previous copies had
 * already drifted from it by three entries.
 *
 * What is being reported comes in as params: `userId` is always the account the
 * report is filed against, and the optional ids say where it happened. A report
 * from a profile has neither.
 */
export default function ReportRoute() {
  return <ReportScreenV3 />
}
