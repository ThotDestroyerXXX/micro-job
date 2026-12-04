import { randomUUID } from "node:crypto";
import { waitUntil } from "@vercel/functions";
import { eq, inArray } from "drizzle-orm";
import db from "@/db";
import type { NotificationType } from "@/db/enums";
import { notification, user } from "@/db/schema";
import { sendEmail } from "@/lib/send-email";
import { NotificationEmail } from "./notification-email";

export interface NotificationEvent {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  /** A page of this site */
  link: string;
  /** Show it under the bell only, whatever its type */
  skipEmail?: boolean;
}

/** The events important enough to also arrive by email. */
const EMAILED: ReadonlySet<NotificationType> = new Set([
  "application_received",
  "application_accepted",
  "application_rejected",
  "application_restored",
  "job_changed",
  "job_removed",
  "application_cancelled",
  "completion_requested",
  "account_restored",
  "report_filed",
  "appeal_filed",
]);

const siteUrl = (path: string) => {
  const site = process.env.BETTER_AUTH_URL?.replace(/\/$/, "");
  return site && `${site}${path}`;
};

async function sendEmails(events: NotificationEvent[]) {
  const recipients = await db
    .select({
      id: user.id,
      email: user.email,
      verified: user.emailVerified,
      banned: user.banned,
    })
    .from(user)
    .where(
      inArray(
        user.id,
        events.map((event) => event.userId)
      )
    );
  const byId = new Map(recipients.map((person) => [person.id, person]));

  // One at a time: the mail server refuses bursts
  for (const event of events) {
    const person = byId.get(event.userId);
    // Never write to an address nobody has proven to own
    if (!person?.verified || person.banned) continue;
    try {
      await sendEmail({
        to: person.email,
        subject: event.title,
        text: (
          <NotificationEmail
            title={event.title}
            body={event.body}
            url={siteUrl(event.link)}
          />
        ),
      });
    } catch (error) {
      console.error("Notification email failed:", error);
    }
  }
}

/**
 * Writes about someone's account itself. It reaches suspended people, who see no
 * bell, but still only a proven address. A failure is logged, never thrown.
 */
export function emailAccount(
  userId: string,
  message: { subject: string; body: string; link?: string; action?: string }
) {
  const send = async () => {
    const [person] = await db
      .select({ email: user.email, verified: user.emailVerified })
      .from(user)
      .where(eq(user.id, userId));
    if (!person?.verified) return;
    await sendEmail({
      to: person.email,
      subject: message.subject,
      text: (
        <NotificationEmail
          title={message.subject}
          body={message.body}
          url={message.link ? siteUrl(message.link) : undefined}
          action={message.action}
        />
      ),
    });
  };
  waitUntil(
    send().catch((error) => console.error("Account email failed:", error))
  );
}

/**
 * Records events under the recipients' bells and emails the important ones.
 * Call it after the change has been committed: a failure here is logged and
 * never undoes what the user did.
 */
export async function notify(events: NotificationEvent[]) {
  if (events.length === 0) return;
  try {
    await db.insert(notification).values(
      events.map(({ userId, type, title, body, link }) => ({
        id: randomUUID(),
        userId,
        type,
        title,
        body,
        link,
      }))
    );
  } catch (error) {
    console.error("Could not record notifications:", error);
  }

  const emailed = events.filter(
    (event) => !event.skipEmail && EMAILED.has(event.type)
  );
  if (emailed.length > 0) {
    // Sent after the response, so the user does not wait for the mail server
    waitUntil(
      sendEmails(emailed).catch((error) =>
        console.error("Notification emails failed:", error)
      )
    );
  }
}
