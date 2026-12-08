import nodemailer from 'nodemailer';
import { config } from '../config.js';

let transport = null;
if (config.smtp) {
  transport = nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.port === 465,
    auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
  });
}

export async function sendMail({ to, subject, text }) {
  if (!transport) {
    if (config.isProd) {
      console.error('[mail] SMTP is not configured; email NOT sent to', to);
      return false;
    }
    console.log(`\n[mail:dev] To: ${to}\n[mail:dev] Subject: ${subject}\n${text}\n`);
    return true;
  }
  await transport.sendMail({ from: config.mailFrom, to, subject, text });
  return true;
}
