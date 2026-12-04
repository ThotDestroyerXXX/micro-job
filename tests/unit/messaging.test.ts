import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { reminderWindows } from "@/modules/application/utils/reminders";
import { canStillEdit, messageSchema } from "@/modules/chat/config/chat.config";
import {
  chatState,
  ChatRecord,
  sharesContacts,
} from "@/modules/chat/utils/chat-window";
import { emailGroup } from "@/modules/notification/config/preferences";
import { readUnsubscribe } from "@/modules/notification/config/unsubscribe";
import {
  isValidUnsubscribe,
  unsubscribeQuery,
} from "@/modules/notification/server/unsubscribe";
import {
  createUploadTicket,
  privatePhotoUrl,
} from "@/modules/photo/server/cloudinary";

const at = (day: number) => new Date(Date.UTC(2030, 0, day));

const record: ChatRecord = {
  status: "applied",
  accepted_at: null,
  rejected_at: null,
  withdrawn_at: null,
  cancelled_at: null,
  completed_at: null,
  updated_at: at(1),
};

describe("a chat after a block", () => {
  const blocked = { blocked: true, now: at(2) };

  it("closes at once, unless the work is still going on", () => {
    expect(chatState(record, blocked).canWrite).toBe(false);
    const accepted = { ...record, status: "accepted", accepted_at: at(1) };
    expect(chatState(accepted, blocked).canWrite).toBe(true);
    expect(sharesContacts(accepted, blocked)).toBe(true);
    const done = { ...accepted, status: "completed", completed_at: at(1) };
    expect(chatState(done, { now: at(2) }).canWrite).toBe(true);
    expect(chatState(done, blocked).canWrite).toBe(false);
    expect(sharesContacts(done, blocked)).toBe(false);
  });

  it("does not say why", () => {
    expect(chatState(record, blocked)).not.toHaveProperty("blocked");
  });
});

describe("messages", () => {
  it("need text or a photo", () => {
    const thread = { applicationId: "a" };
    expect(messageSchema.safeParse({ ...thread, body: "  " }).success).toBe(
      false
    );
    expect(
      messageSchema.parse({ ...thread, photo: { publicId: "p" } }).body
    ).toBe("");
  });

  it("can be edited for fifteen minutes", () => {
    const sent = at(1);
    const later = (minutes: number) =>
      new Date(sent.getTime() + minutes * 60_000);
    expect(canStillEdit(sent, later(14))).toBe(true);
    expect(canStillEdit(sent, later(15))).toBe(false);
  });
});

describe("email settings", () => {
  beforeEach(() => vi.stubEnv("BETTER_AUTH_SECRET", "a-test-secret"));
  afterEach(() => vi.unstubAllEnvs());

  it("never switch off notices about the account", () => {
    expect(emailGroup("account_restored")).toBe("always");
    expect(emailGroup("review_received")).toBe("reviews");
    expect(emailGroup("message_received")).toBeUndefined();
  });

  it("can be changed from a link only with its own signature", () => {
    const query = new URLSearchParams(unsubscribeQuery("someone", "work")!);
    const wanted = readUnsubscribe(Object.fromEntries(query))!;
    const valid = (changes: Partial<typeof wanted>) => {
      const { userId, group, signature } = { ...wanted, ...changes };
      return isValidUnsubscribe(userId, group, signature);
    };
    expect(valid({})).toBe(true);
    expect(valid({ userId: "someone-else" })).toBe(false);
    expect(valid({ group: "reviews" })).toBe(false);
    expect(valid({ signature: `${wanted.signature}x` })).toBe(false);
    expect(readUnsubscribe({ u: "a", g: "everything", s: "b" })).toBeNull();
    vi.stubEnv("BETTER_AUTH_SECRET", "");
    expect(valid({})).toBe(false);
    expect(unsubscribeQuery("someone", "work")).toBeNull();
  });
});

describe("chat photos", () => {
  beforeEach(() => vi.stubEnv("IMAGES", "fake"));
  afterEach(() => vi.unstubAllEnvs());

  it("are uploaded as private files, other photos are not", () => {
    expect(createUploadTicket("someone", "chat").fields.type).toBe(
      "authenticated"
    );
    expect(createUploadTicket("someone", "job").fields.type).toBeUndefined();
  });

  it("open only with a signed address", () => {
    expect(privatePhotoUrl("microjob/dev/u/chat-1", 5)).toMatch(
      /^https:\/\/res\.cloudinary\.com\/fake-cloud\/image\/authenticated\/s--[\w-]{8}--\/c_limit,h_1280,w_1280,q_auto\/v5\/microjob\/dev\/u\/chat-1$/
    );
  });
});

describe("reminder dates", () => {
  it("look one day ahead, a week back and three days before reviews close", () => {
    const windows = reminderWindows(new Date("2030-03-10T11:00:00Z"));
    expect(windows.tomorrow).toBe("2030-03-11");
    expect(windows.ended).toEqual({ from: "2030-03-03", before: "2030-03-10" });
    expect(windows.reviews).toEqual({
      completedAfter: new Date("2030-02-24T11:00:00Z"),
      completedBefore: new Date("2030-02-27T11:00:00Z"),
    });
  });
});
