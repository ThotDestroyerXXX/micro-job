import { describe, expect, it } from "vitest";
import {
  changePasswordSchema,
  resetPasswordSchema,
} from "@/modules/auth/config/auth-form.config";
import {
  chatState,
  ChatRecord,
  sharesContacts,
} from "@/modules/chat/utils/chat-window";
import { profileInputSchema } from "@/modules/profile/config/profile.config";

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

const writable = (changes: Partial<ChatRecord>, day: number) =>
  chatState({ ...record, ...changes }, { now: at(day) }).canWrite;

describe("when a chat can be written in", () => {
  it("is closed once the other account is deleted", () => {
    expect(chatState(record, { deleted: true, now: at(2) })).toMatchObject({
      canWrite: false,
      deleted: true,
    });
  });

  it("is open while the application is undecided or accepted", () => {
    expect(writable({}, 300)).toBe(true);
    expect(writable({ status: "accepted", accepted_at: at(1) }, 300)).toBe(
      true
    );
  });

  it("stays open 7 days after rejection, withdrawal or cancellation", () => {
    for (const changes of [
      { status: "rejected", rejected_at: at(10) },
      { status: "withdrawn", withdrawn_at: at(10) },
      { status: "cancelled", cancelled_at: at(10) },
    ]) {
      expect(writable(changes, 16)).toBe(true);
      expect(writable(changes, 17)).toBe(false);
    }
  });

  it("stays open 14 days after completion", () => {
    const done = { status: "completed", completed_at: at(10) };
    expect(writable(done, 23)).toBe(true);
    expect(writable(done, 24)).toBe(false);
  });

  it("falls back to the last change for older rows", () => {
    expect(writable({ status: "rejected" }, 7)).toBe(true);
    expect(writable({ status: "rejected" }, 8)).toBe(false);
  });

  it("closes at once when the other account is suspended", () => {
    expect(chatState(record, { suspended: true }).canWrite).toBe(false);
  });
});

describe("when contact details are shared", () => {
  const shares = (changes: Partial<ChatRecord>, day = 12) =>
    sharesContacts({ ...record, ...changes }, { now: at(day) });

  it("needs an acceptance", () => {
    expect(shares({})).toBe(false);
    expect(shares({ status: "rejected", rejected_at: at(10) })).toBe(false);
    expect(shares({ status: "accepted", accepted_at: at(2) })).toBe(true);
  });

  it("ends when the chat closes", () => {
    const cancelled = {
      status: "cancelled",
      accepted_at: at(2),
      cancelled_at: at(10),
    };
    expect(shares(cancelled, 16)).toBe(true);
    expect(shares(cancelled, 17)).toBe(false);
  });
});

describe("phone numbers", () => {
  const phone = (value: string) =>
    profileInputSchema.safeParse({ name: "A", username: "abc", phone: value });

  it("are stored with the country code and without punctuation", () => {
    expect(phone("+62 812-3456 (7890)").data?.phone).toBe("+6281234567890");
    expect(phone("").data?.phone).toBe("");
  });

  it("need a country code", () => {
    expect(phone("0812 3456 7890").success).toBe(false);
    expect(phone("+0812345678").success).toBe(false);
    expect(phone("+62abc").success).toBe(false);
  });
});

describe("new passwords", () => {
  it("must be long enough and typed twice the same", () => {
    const reset = { code: "123456", password: "longenough1" };
    expect(
      resetPasswordSchema.safeParse({ ...reset, confirmPassword: "other" })
        .success
    ).toBe(false);
    expect(
      changePasswordSchema.safeParse({
        currentPassword: "x",
        password: "short",
        confirmPassword: "short",
      }).success
    ).toBe(false);
  });
});
