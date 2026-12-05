/**
 * What on the dashboard waits for this person. No database here: server, pages
 * and tests share it.
 */
import type { Party } from "@/db/enums";
import { currentDay } from "@/lib/dates";
import {
  describeEngagement,
  EngagementRecord,
} from "@/modules/application/utils/engagement";

/** One application the person is a side of, with its job. */
export interface WorkRow {
  record: EngagementRecord;
  title: string;
  startDate: string | null;
  endDate: string | null;
  payType: string | null;
  payAmount: number;
  /** The job is gone from the site, but its finished work and pay remain */
  deleted: boolean;
  viewer: Party;
  /** The other side's name */
  other: string;
}

interface Work {
  applicationId: string;
  title: string;
  other: string;
}

export type Action =
  | (Work & {
      kind: "confirm";
      amount: number | null;
      hours: number | null;
      standsAt: Date;
    })
  | {
      kind: "applicants";
      jobId: string;
      title: string;
      count: number;
      deadline: string | null;
    }
  | (Work & {
      kind: "message";
      count: number;
      preview: string;
      sentAt: Date;
    })
  | (Work & {
      kind: "finish";
      payType: string | null;
      payAmount: number;
      endedOn: string;
    })
  | (Work & { kind: "review"; closesAt: Date })
  | (Work & { kind: "payment"; amount: number | null; completedAt: Date });

export const actionKey = (action: Action) =>
  action.kind === "applicants"
    ? `${action.kind}:${action.jobId}`
    : `${action.kind}:${action.applicationId}`;

/** What one application asks of this side. */
export function workActions(row: WorkRow, now = new Date()): Action[] {
  const engagement = describeEngagement(
    row.record,
    row.startDate,
    row.endDate,
    row.viewer,
    now
  );
  const { request, completion, reviews, applicationId } = engagement;
  const work = { applicationId, title: row.title, other: row.other };
  const actions: Action[] = [];

  if (!row.deleted) {
    if (request && !request.mine) {
      const { amount, hours, standsAt } = request;
      actions.push({ kind: "confirm", ...work, amount, hours, standsAt });
    }
    // Either side may mark work done from its start; only once it is over does
    // the dashboard ask for it
    const endedOn = row.endDate ?? row.startDate;
    if (engagement.canRequest && endedOn && endedOn < currentDay(now)) {
      const { payType, payAmount } = row;
      actions.push({ kind: "finish", ...work, payType, payAmount, endedOn });
    }
    if (reviews?.canWrite) {
      actions.push({ kind: "review", ...work, closesAt: reviews.closesAt });
    }
  }

  if (
    row.viewer === "worker" &&
    completion?.at &&
    !completion.paymentReceived
  ) {
    actions.push({
      kind: "payment",
      ...work,
      amount: completion.amount,
      completedAt: completion.at,
    });
  }
  return actions;
}

/** The order of the list: what runs out or holds someone up comes first. */
const ORDER: Action["kind"][] = [
  "confirm",
  "applicants",
  "message",
  "finish",
  "review",
  "payment",
];

/** Within one kind, the smaller number comes first. */
function urgency(action: Action) {
  switch (action.kind) {
    case "confirm":
      return action.standsAt.getTime();
    case "applicants":
      return action.deadline ? Date.parse(action.deadline) : Infinity;
    case "message":
      // The latest conversation first
      return -action.sentAt.getTime();
    case "finish":
      return Date.parse(action.endedOn);
    case "review":
      return action.closesAt.getTime();
    case "payment":
      return action.completedAt.getTime();
  }
}

export const sortActions = (actions: Action[]) =>
  [...actions].sort(
    (a, b) =>
      ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) ||
      urgency(a) - urgency(b) ||
      actionKey(a).localeCompare(actionKey(b))
  );
