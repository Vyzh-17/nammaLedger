import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

interface SendEmailOptions {
  to: string;
  subject: string;
  text: string;
  html: string;
}

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter | null {
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
    return null;
  }
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }
  return transporter;
}

export async function sendEmail(options: SendEmailOptions): Promise<void> {
  const mailer = getTransporter();
  if (!mailer) {
    if (env.NODE_ENV === 'development') {
      console.info(`[EMAIL DEV FALLBACK] To: ${options.to} | Subject: ${options.subject}\n${options.text}`);
    }
    return;
  }

  await mailer.sendMail({
    from: env.EMAIL_FROM,
    to: options.to,
    subject: options.subject,
    text: options.text,
    html: options.html,
  });
}
