import nodemailer from "nodemailer";

// Automated tests set EMAIL_TRANSPORT=json so that no real email is sent.
// The flag is ignored on the Vercel production deployment.
const isTestTransport =
  process.env.EMAIL_TRANSPORT === "json" &&
  process.env.VERCEL_ENV !== "production";

const transporter = isTestTransport
  ? nodemailer.createTransport({ jsonTransport: true })
  : nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: process.env.NODEMAILER_SECURE === "true" ? 465 : 587,
      secure: process.env.NODEMAILER_SECURE === "true", // true for 465, false for other ports
      auth: {
        user: process.env.NODEMAILER_USER,
        pass: process.env.NODEMAILER_APP_PASSWORD,
      },
    });

export default transporter;
