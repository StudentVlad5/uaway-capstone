import dotenv from "dotenv";
dotenv.config();
import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp.ukr.net",
  port: Number(process.env.SMTP_PORT || 465),
  secure: (process.env.SMTP_PORT || "465") === "465", // SSL
  auth: {
    user: process.env.EMAIL_SEND,
    pass: process.env.EMAIL_PASSWORD,
  },
  connectionTimeout: 10000,
  greetingTimeout: 10000,
  socketTimeout: 15000,
});

export async function verifyEmailTransporter() {
  if (!process.env.EMAIL_SEND || !process.env.EMAIL_PASSWORD) {
    console.warn("[EMAIL] EMAIL_SEND or EMAIL_PASSWORD is missing.");
    return false;
  }
  try {
    await transporter.verify();
    console.log("[EMAIL] SMTP transporter is ready");
    return true;
  } catch (err) {
    console.error("[EMAIL] SMTP verify failed:", err.message);
    return false;
  }
}

export default transporter;
