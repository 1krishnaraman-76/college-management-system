import nodemailer from "nodemailer";

/**
 * Creates a Nodemailer transporter when SMTP env variables are configured.
 * Falls back to a safe console preview in local development without crashing.
 */
export async function sendMail({ to, subject, text, html }) {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    console.info(`[Mailer Preview] To: ${to} | Subject: ${subject}`);
    return { delivered: false, mode: "preview" };
  }

  const transporter = nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === "true",
    auth: { user, pass },
  });

  const info = await transporter.sendMail({
    from: process.env.SMTP_FROM || user,
    to,
    subject,
    text,
    html,
  });

  return { delivered: true, messageId: info.messageId };
}
