import { expect, it } from "vitest";
import {
  calculateProfileCompletion,
  getMissingProfileFields,
} from "@/lib/profile-completion";
import type { Session } from "@/lib/auth";

const complete = {
  name: "Ann",
  email: "ann@example.com",
  image: "ann.png",
  bio: "Hello",
  location: "Town",
  username: "ann",
  skills: [{ name: "cooking", years: 2 }],
  latitude: 1,
  longitude: 1,
} as unknown as Session["user"];

it("can reach 100% without a phone number", () => {
  expect(calculateProfileCompletion(complete)).toBe(100);
  expect(getMissingProfileFields(complete)).toEqual([]);
});
