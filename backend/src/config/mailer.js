import dotenv from "dotenv";
import nodemailer from "nodemailer";

dotenv.config();

const isLocalDev =
  process.env.STATUS === "development" || process.env.SMTP_HOST === "mailpit";

const transporter = isLocalDev
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST || "mailpit",
      port: Number(process.env.SMTP_PORT) || 1025,
      secure: false, // Mailpit does not use TLS/SSL on port 1025
    })
  : nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.ukr.net",
      port: Number(process.env.SMTP_PORT) || 465,
      secure: true, // SSL for production SMTP
      auth: {
        user: process.env.EMAIL_SEND,
        pass: process.env.EMAIL_PASSWORD,
      },
    });

export default transporter;
