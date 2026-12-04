import { inArray } from "drizzle-orm";
import db from "@/db";
import { notification_preference } from "@/db/schema";
import { EMAIL_GROUPS, EmailGroup } from "../config/preferences";

export type Preferences = Record<EmailGroup, boolean>;

const ALL_ON = Object.fromEntries(
  EMAIL_GROUPS.map((group) => [group, true])
) as Preferences;

/** The settings of several people at once. No row means everything is on. */
export async function preferencesOf(userIds: string[]) {
  const rows = userIds.length
    ? await db
        .select()
        .from(notification_preference)
        .where(inArray(notification_preference.userId, userIds))
    : [];
  const saved = new Map(
    rows.map(({ userId, ...settings }) => [userId, settings as Preferences])
  );
  return (userId: string): Preferences => saved.get(userId) ?? ALL_ON;
}

export async function getPreferences(userId: string) {
  return (await preferencesOf([userId]))(userId);
}

export async function setPreference(
  userId: string,
  group: EmailGroup,
  enabled: boolean
) {
  await db
    .insert(notification_preference)
    .values({ userId, [group]: enabled })
    .onConflictDoUpdate({
      target: notification_preference.userId,
      set: { [group]: enabled },
    });
}
