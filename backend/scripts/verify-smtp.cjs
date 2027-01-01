// Verify Gmail/SMTP credentials used for password reset emails.
// Usage: node backend/scripts/verify-smtp.cjs [--send]
// Reads SMTP_* from process.env, or from ../ai-invoice-generator.env if present.
const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');

const envPath = path.join(__dirname, '..', '..', 'ai-invoice-generator.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].trim();
  }
}

const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, EMAIL_FROM, EMAIL_FROM_NAME } = process.env;
if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS || !EMAIL_FROM) {
  console.error('Missing SMTP_* variables in environment or ai-invoice-generator.env');
  process.exit(1);
}

const port = Number(SMTP_PORT);
const transporter = nodemailer.createTransport({
  host: SMTP_HOST,
  port,
  secure: port === 465,
  requireTLS: port !== 465,
  auth: { user: SMTP_USER, pass: SMTP_PASS },
});

(async () => {
  try {
    await transporter.verify();
    console.log(`SMTP OK: ${SMTP_USER} via ${SMTP_HOST}:${port}`);
    if (process.argv.includes('--send')) {
      const info = await transporter.sendMail({
        from: EMAIL_FROM_NAME ? `"${EMAIL_FROM_NAME}" <${EMAIL_FROM}>` : EMAIL_FROM,
        to: SMTP_USER,
        subject: 'AI Invoice Generator - SMTP test',
        text: 'This is a test email confirming password-reset delivery from AI Invoice Generator.',
      });
      console.log('Test email sent:', info.messageId);
    }
  } catch (err) {
    console.error('SMTP FAILED:', err.code || '', err.message.split('\n')[0]);
    process.exitCode = 1;
  }
})();
