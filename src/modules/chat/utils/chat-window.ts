/**
 * When the two sides of an application may write to each other, and see each
 * other's contact details. No database here: the server and the tests share it.
 */

/** Days a chat stays open after rejection, withdrawal or cancellation. */
export const CHAT_GRACE_DAYS = 7;
/** Days it stays open after completion: the same as the review window. */
export const COMPLETED_CHAT_DAYS = 14;

const DAY = 24 * 60 * 60 * 1000;

export interface ChatRecord {
  status: string | null;
  accepted_at: Date | null;
  rejected_at: Date | null;
  withdrawn_at: Date | null;
  cancelled_at: Date | null;
  completed_at: Date | null;
  updated_at: Date | null;
}

/** The moment the chat becomes read-only, or null while there is none. */
export function chatClosesAt(record: ChatRecord): Date | null {
  const after = (from: Date | null, days: number) =>
    // Older rows may lack the exact moment; the last change is close enough
    new Date((from ?? record.updated_at ?? new Date(0)).getTime() + days * DAY);

  switch (record.status) {
    case "rejected":
      return after(record.rejected_at, CHAT_GRACE_DAYS);
    case "withdrawn":
      return after(record.withdrawn_at, CHAT_GRACE_DAYS);
    case "cancelled":
      return after(record.cancelled_at, CHAT_GRACE_DAYS);
    case "completed":
      return after(record.completed_at, COMPLETED_CHAT_DAYS);
    default:
      return null;
  }
}

/** What is true of the two people, beyond the application itself. */
export interface ChatConditions {
  suspended?: boolean;
  deleted?: boolean;
  /** One has blocked the other. Never sent to a browser */
  blocked?: boolean;
  now?: Date;
}

export function chatState(
  record: ChatRecord,
  {
    suspended = false,
    deleted = false,
    blocked = false,
    now = new Date(),
  }: ChatConditions = {}
) {
  const closesAt = chatClosesAt(record);
  // After a block, only work that is still going on keeps its chat
  const cutOff = blocked && record.status !== "accepted";
  return {
    canWrite:
      !suspended && !deleted && !cutOff && (!closesAt || now < closesAt),
    closesAt,
    /** The other account has been suspended */
    suspended,
    /** The other account no longer exists */
    deleted,
  };
}

/**
 * Email and phone number are shared once someone was accepted, for as long as
 * the chat is open.
 */
export function sharesContacts(record: ChatRecord, options?: ChatConditions) {
  return !!record.accepted_at && chatState(record, options).canWrite;
}
