import { and, inArray, ne, or, isNull } from "drizzle-orm";
import db from "@/db";
import { user } from "@/db/schema";
import { blockedWith } from "@/modules/block/server/blocks";
import type { Contact } from "../config/chat.config";
import { ChatRecord, sharesContacts } from "../utils/chat-window";

/**
 * The contact details the viewer may see, by application id. Only applications
 * that currently share them are looked up at all.
 */
export async function contactsFor(
  viewerId: string,
  entries: { record: ChatRecord & { id: string }; otherId: string }[]
) {
  const blocked = await blockedWith(viewerId);
  const shared = entries.filter((entry) =>
    sharesContacts(entry.record, { blocked: blocked.has(entry.otherId) })
  );
  if (shared.length === 0) return new Map<string, Contact>();

  const people = await db
    .select({ id: user.id, email: user.email, phone: user.phoneNumber })
    .from(user)
    .where(
      and(
        inArray(
          user.id,
          shared.map((entry) => entry.otherId)
        ),
        // Nothing is shared about a suspended or deleted account
        isNull(user.deletedAt),
        or(isNull(user.banned), ne(user.banned, true))
      )
    );
  const byId = new Map(
    people.map(({ id, ...contact }) => [id, contact as Contact])
  );

  return new Map(
    shared.flatMap((entry) => {
      const contact = byId.get(entry.otherId);
      return contact ? [[entry.record.id, contact] as const] : [];
    })
  );
}
