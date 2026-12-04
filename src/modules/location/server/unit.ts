import { cookies, headers } from "next/headers";
import { defaultUnit, DistanceUnit, UNIT_COOKIE } from "@/lib/geo";

/** The remembered unit, otherwise a guess from the browser's language. */
export async function getDistanceUnit(): Promise<DistanceUnit> {
  const saved = (await cookies()).get(UNIT_COOKIE)?.value;
  if (saved === "km" || saved === "mi") return saved;
  return defaultUnit((await headers()).get("accept-language"));
}
