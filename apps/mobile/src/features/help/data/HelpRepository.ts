import type { ProblemReport, ReportReceipt } from './model';

export interface HelpRepository {
  /** The key stops a retried send filing the same report twice. */
  report(report: ProblemReport, idempotencyKey: string): Promise<ReportReceipt>;
}
