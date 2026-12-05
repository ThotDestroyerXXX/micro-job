import { expect, it, vi } from "vitest";
import { EmailTemplate } from "@/components/email-template";
import transporter from "@/lib/nodemailer";
import { sendEmail } from "@/lib/send-email";

it("renders the verification email with the code", async () => {
  const send = vi.spyOn(transporter, "sendMail");

  await sendEmail({
    to: "someone@example.com",
    subject: "Verify your email address",
    text: EmailTemplate({ otpCode: "482913" }),
  });

  const message = send.mock.calls[0][0];
  expect(message.to).toBe("someone@example.com");
  expect(message.html).toContain("482913");
  expect(message.html).toContain("Verify your email address");
  expect(message.html).toContain("IBM Plex Sans");
});
