// backend/utils/emailService.js
// Nodemailer + Gmail — sends OTP emails for password reset

import nodemailer from 'nodemailer';

// ═══════════════════════════════════════════════════════════════════
// CREATE TRANSPORTER
// ═══════════════════════════════════════════════════════════════════
// Uses Gmail SMTP. Requires:
//   GMAIL_USER = your gmail address       (in .env)
//   GMAIL_PASS = Gmail App Password       (in .env)
//
// HOW TO GET GMAIL APP PASSWORD:
//   1. Go to myaccount.google.com
//   2. Security → 2-Step Verification → turn ON
//   3. Security → App Passwords
//   4. Select app: Mail, Select device: Other → Generate
//   5. Copy the 16-char password → paste in .env as GMAIL_PASS
// ═══════════════════════════════════════════════════════════════════

const createTransporter = () => {
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_PASS,
    },
  });
};

// ═══════════════════════════════════════════════════════════════════
// SEND OTP EMAIL
// ═══════════════════════════════════════════════════════════════════

export const sendOTPEmail = async (toEmail, otp, userName = '') => {
  const transporter = createTransporter();

  const mailOptions = {
    from: `"Train The Buddy" <${process.env.GMAIL_USER}>`,
    to: toEmail,
    subject: '🔐 Your Password Reset OTP — Train The Buddy',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px; background: #f8fafc; border-radius: 16px;">
        <div style="text-align: center; margin-bottom: 24px;">
          <h2 style="color: #0f766e; margin: 0;">Train The Buddy</h2>
          <p style="color: #64748b; margin: 4px 0 0;">Password Reset Request</p>
        </div>

        <div style="background: white; border-radius: 12px; padding: 28px; box-shadow: 0 1px 4px rgba(0,0,0,0.06);">
          <p style="color: #1e293b; font-size: 16px; margin: 0 0 8px;">Hi ${userName || 'there'} 👋</p>
          <p style="color: #475569; font-size: 14px; margin: 0 0 24px;">
            We received a request to reset your password. Use the OTP below — it expires in <strong>10 minutes</strong>.
          </p>

          <div style="background: #f0fdfa; border: 2px dashed #0d9488; border-radius: 12px; padding: 20px; text-align: center; margin-bottom: 24px;">
            <p style="color: #64748b; font-size: 12px; margin: 0 0 8px; text-transform: uppercase; letter-spacing: 1px;">Your OTP</p>
            <p style="color: #0f766e; font-size: 40px; font-weight: bold; letter-spacing: 10px; margin: 0;">${otp}</p>
          </div>

          <p style="color: #94a3b8; font-size: 12px; margin: 0; text-align: center;">
            If you didn't request this, you can safely ignore this email.<br/>
            Your password will not be changed.
          </p>
        </div>

        <p style="color: #cbd5e1; font-size: 11px; text-align: center; margin-top: 20px;">
          © Train The Buddy • Built for students • Free forever
        </p>
      </div>
    `,
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log(`✅ OTP email sent to ${toEmail} — MessageId: ${info.messageId}`);
    return { success: true };
  } catch (err) {
    console.error('❌ Email send error:', err.message);
    throw new Error('Failed to send OTP email');
  }
};
