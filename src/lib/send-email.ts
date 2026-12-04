import { render } from "react-email";
import { ReactNode } from "react";

export async function sendEmail({
  to,
  subject,
  text,
  headers,
}: {
  to: string;
  subject: string;
  text: ReactNode;
  headers?: Record<string, string>;
}): Promise<void> {
  const nodemailer = (await import("@/lib/nodemailer")).default;

  try {
    await nodemailer.sendMail({
      from: process.env.NODEMAILER_USER,
      to: to,
      subject,
      html: await render(text),
      headers,
    });
  } catch (error) {
    console.error("Error sending email:", error);
    throw new Error("Failed to send email");
  }
}
