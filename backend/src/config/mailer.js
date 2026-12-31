import dotenv from "dotenv";
dotenv.config();
import nodemailer from "nodemailer";

const isProd =
  process.env.NODE_ENV === "production" || process.env.STATUS === "production";

const host = process.env.SMTP_HOST || (isProd ? "smtp.ukr.net" : "localhost");
const port = Number(process.env.SMTP_PORT || (isProd ? 465 : 1025));
const secure = process.env.SMTP_SECURE
  ? process.env.SMTP_SECURE === "true"
  : port === 465;

const transporter = nodemailer.createTransport({
  host,
  port,
  secure,
  auth:
    isProd || process.env.EMAIL_PASSWORD
      ? {
          user: process.env.EMAIL_SEND,
          pass: process.env.EMAIL_PASSWORD,
        }
      : undefined,
  connectionTimeout: 10000,
  greetingTimeout: 10000,
  socketTimeout: 15000,
});

export async function verifyEmailTransporter() {
  if (isProd && (!process.env.EMAIL_SEND || !process.env.EMAIL_PASSWORD)) {
    console.warn(
      "[EMAIL] EMAIL_SEND or EMAIL_PASSWORD is missing in production.",
    );
    return false;
  }

  try {
    await transporter.verify();
    console.log(`[EMAIL] SMTP transporter is ready (${host}:${port})`);
    return true;
  } catch (err) {
    console.error(`[EMAIL] SMTP verify failed (${host}:${port}):`, err.message);
    return false;
  }
}

export default transporter;
