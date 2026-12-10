const nodemailer = require('nodemailer');

/**
 * Creates a Nodemailer transporter when SMTP credentials are provided;
 * falls back to a JSON/stream dev transport so local development never crashes
 * if SMTP is not configured.
 */
function createTransporter() {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (host && user && pass && !user.includes('your_email')) {
    return nodemailer.createTransport({
      host,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT || 587) === 465,
      auth: { user, pass }
    });
  }

  return nodemailer.createTransport({
    jsonTransport: true
  });
}

module.exports = {
  transporter: createTransporter()
};
