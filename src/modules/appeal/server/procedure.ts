import { baseProcedure, createTRPCRouter } from "@/trpc/init";
import { appealSchema } from "../config/appeal.config";
import { submitAppeal } from "./appeal";

// Open to the signed-out on purpose: the secret in the link is what proves
// who is asking
export const appealRouter = createTRPCRouter({
  submit: baseProcedure.input(appealSchema).mutation(async ({ input, ctx }) => {
    await submitAppeal(input.token, input.message, ctx.ip);
    return { message: "Your appeal was sent." };
  }),
});
