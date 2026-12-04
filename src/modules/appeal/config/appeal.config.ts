import { z } from "zod";

export const APPEAL_MIN = 20;
export const APPEAL_MAX = 1000;

export const appealSchema = z.object({
  token: z.string().min(20).max(100),
  message: z
    .string()
    .trim()
    .min(APPEAL_MIN, `Write at least ${APPEAL_MIN} characters`)
    .max(APPEAL_MAX, `At most ${APPEAL_MAX} characters`),
});
