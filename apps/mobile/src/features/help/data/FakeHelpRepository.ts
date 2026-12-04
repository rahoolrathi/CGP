import type { HelpRepository } from './HelpRepository';
import { HelpError, type ProblemReport, type ReportReceipt } from './model';

const LATENCY_MS = 900;
/** The server limits reports per employee; the demo allows a few per session. */
const MAX_PER_SESSION = 5;

export class FakeHelpRepository implements HelpRepository {
  private sent = new Map<string, ReportReceipt>();
  private next = 2418;

  async report(_report: ProblemReport, idempotencyKey: string) {
    await new Promise((resolve) => setTimeout(resolve, LATENCY_MS));
    const earlier = this.sent.get(idempotencyKey);
    if (earlier) return earlier;
    if (this.sent.size >= MAX_PER_SESSION) throw new HelpError('tooMany');
    const receipt = { ticket: `CGB-${this.next++}` };
    this.sent.set(idempotencyKey, receipt);
    return receipt;
  }
}
