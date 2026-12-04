/**
 * The rules of an application after it is sent: finishing, cancelling and
 * reviewing. No database here, so the server and the tests share one truth.
 */
import type { CancelledBy, Party } from "@/db/enums";
import type { CompletionInput } from "../config/application.config";

/** Days to answer a completion request before it stands by itself. */
export const RESPONSE_DAYS = 7;
/** Days after completion in which reviews can be written. */
export const REVIEW_DAYS = 14;

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export const otherParty = (party: Party): Party =>
  party === "worker" ? "employer" : "worker";

/** The moment a calendar day has ended everywhere on earth (UTC-12). */
const dayEnded = (day: string) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + 36 * HOUR);

/** True once the day has begun somewhere on earth (UTC+14). */
export function hasStarted(startDate: string | null, now = new Date()) {
  if (!startDate) return true;
  const latestDay = new Date(now.getTime() + 14 * HOUR);
  return latestDay.toISOString().slice(0, 10) >= startDate;
}

/** When an unanswered completion request takes effect. */
export function completionStandsAt(requestedAt: Date, endDate: string | null) {
  const from = Math.max(
    requestedAt.getTime(),
    endDate ? dayEnded(endDate).getTime() : 0
  );
  return new Date(from + RESPONSE_DAYS * DAY);
}

export const reviewsCloseAt = (completedAt: Date) =>
  new Date(completedAt.getTime() + REVIEW_DAYS * DAY);

const cents = (value: number) => Math.round(value * 100) / 100;

/** What a finished piece of work is worth, or why it cannot be worked out. */
export function completionAmount(
  payType: string | null,
  payAmount: number,
  input: CompletionInput
): { hours: number | null; amount: number } | { problem: string } {
  if (payType === "Hourly") {
    if (!input.hours) return { problem: "Enter the number of hours worked" };
    return {
      hours: cents(input.hours),
      amount: cents(input.hours * payAmount),
    };
  }
  return { hours: null, amount: cents(input.amount ?? payAmount) };
}

export interface EngagementRecord {
  id: string;
  status: string | null;
  completion_requested_by: Party | null;
  completion_requested_at: Date | null;
  completion_hours: string | null;
  completion_amount: string | null;
  dispute_reason: string | null;
  completed_at: Date | null;
  cancelled_by: CancelledBy | null;
  cancel_reason: string | null;
  employer_rating: number | null;
  employer_review: string | null;
  worker_rating: number | null;
  worker_review: string | null;
  employer_review_removed_at: Date | null;
  worker_review_removed_at: Date | null;
  payment_received_at: Date | null;
}

export interface Review {
  rating: number;
  text: string;
}

const review = (rating: number | null, text: string | null): Review | null =>
  rating === null ? null : { rating, text: text ?? "" };

const number = (value: string | null) =>
  value === null ? null : Number(value);

/** The two reviews of finished work, as far as one side may know them. */
function describeReviews(record: EngagementRecord, viewer: Party, now: Date) {
  if (record.status !== "completed" || !record.completed_at) return null;
  const byEmployer = {
    written: review(record.employer_rating, record.employer_review),
    removed: !!record.employer_review_removed_at,
  };
  const byWorker = {
    written: review(record.worker_rating, record.worker_review),
    removed: !!record.worker_review_removed_at,
  };
  const [mine, theirs] =
    viewer === "employer" ? [byEmployer, byWorker] : [byWorker, byEmployer];
  const closesAt = reviewsCloseAt(record.completed_at);
  const open = now < closesAt;
  const revealed = !open || (!!mine.written && !!theirs.written);
  return {
    closesAt,
    // A removed review was still written: there is no second one
    canWrite: open && !mine.written,
    mine: mine.removed ? null : mine.written,
    mineRemoved: mine.removed,
    theirs: revealed && !theirs.removed ? theirs.written : null,
    /** The other side has written, but it cannot be read yet */
    theirsHidden: !revealed && !!theirs.written && !theirs.removed,
  };
}

/**
 * What one side may see and do. This is what is sent to the browser: the other
 * side's review stays out of it until it may be read.
 */
export function describeEngagement(
  record: EngagementRecord,
  startDate: string | null,
  endDate: string | null,
  viewer: Party,
  now = new Date()
) {
  const status = record.status ?? "applied";
  const accepted = status === "accepted";
  const asked = accepted ? record.completion_requested_at : null;

  return {
    applicationId: record.id,
    viewer,
    status,
    started: hasStarted(startDate, now),
    canWithdraw: viewer === "worker" && status === "applied",
    canRequest: accepted && !asked && hasStarted(startDate, now),
    canCancel: accepted && !asked,
    request: asked
      ? {
          mine: record.completion_requested_by === viewer,
          standsAt: completionStandsAt(asked, endDate),
          hours: number(record.completion_hours),
          amount: number(record.completion_amount),
        }
      : null,
    disputeReason: accepted && !asked ? record.dispute_reason : null,
    cancellation:
      status === "cancelled"
        ? {
            mine: record.cancelled_by === viewer,
            byModerator: record.cancelled_by === "platform",
            reason: record.cancel_reason ?? "",
          }
        : null,
    completion:
      status === "completed"
        ? {
            at: record.completed_at,
            hours: number(record.completion_hours),
            amount: number(record.completion_amount),
            paymentReceived: !!record.payment_received_at,
          }
        : null,
    reviews: describeReviews(record, viewer, now),
  };
}

export type Engagement = ReturnType<typeof describeEngagement>;

export interface Earning {
  completedAt: Date;
  amount: number;
  received: boolean;
}

/** Totals per calendar month (UTC), newest first. */
export function monthlyTotals(earnings: Earning[]) {
  const months = new Map<
    string,
    { month: string; jobs: number; total: number; received: number }
  >();
  for (const { completedAt, amount, received } of earnings) {
    const month = completedAt.toISOString().slice(0, 7);
    const entry = months.get(month) ?? {
      month,
      jobs: 0,
      total: 0,
      received: 0,
    };
    entry.jobs += 1;
    entry.total = cents(entry.total + amount);
    if (received) entry.received = cents(entry.received + amount);
    months.set(month, entry);
  }
  return [...months.values()].sort((a, b) => b.month.localeCompare(a.month));
}
