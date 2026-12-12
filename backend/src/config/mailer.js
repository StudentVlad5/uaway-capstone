import dotenv from "dotenv";
dotenv.config();
import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: "smtp.ukr.net",
  port: 465,
  secure: true, // SSL
  auth: {
    user: process.env.EMAIL_SEND,
    pass: process.env.EMAIL_PASSWORD,
  },
});

export default transporter;
