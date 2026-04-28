// backend/controllers/forgotPasswordController.js
// Handles: send OTP → verify OTP → reset password

import User from '../models/User.js';
import bcrypt from 'bcryptjs';
import { sendOTPEmail } from '../utils/emailService.js';

// In-memory OTP store: { email → { otp, expiresAt, verified } }
// For production use Redis or save to DB instead
const otpStore = new Map();

// ═══════════════════════════════════════════════════════════════════
// STEP 1 — SEND OTP
// POST /api/auth/forgot-password/send-otp
// Body: { email }
// ═══════════════════════════════════════════════════════════════════

export const sendOTP = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ success: false, message: 'Email required' });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Check if user exists
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      // Don't reveal whether email exists — security best practice
      return res.status(200).json({
        success: true,
        message: 'If this email is registered, an OTP has been sent.',
      });
    }

    // Block Google-only users (they have no password to reset)
    if (user.authMethod === 'google' && !user.backupPassword) {
      return res.status(400).json({
        success: false,
        message: 'This account uses Google login. Please sign in with Google.',
      });
    }

    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes

    // Store OTP
    otpStore.set(normalizedEmail, { otp, expiresAt, verified: false, attempts: 0 });

    console.log(`📧 OTP generated for ${normalizedEmail}: ${otp}`);

    // Send email
    await sendOTPEmail(normalizedEmail, otp, user.name);

    res.json({
      success: true,
      message: 'OTP sent to your email. Valid for 10 minutes.',
    });
  } catch (err) {
    console.error('❌ Send OTP error:', err);
    res.status(500).json({ success: false, message: 'Failed to send OTP. Try again.' });
  }
};

// ═══════════════════════════════════════════════════════════════════
// STEP 2 — VERIFY OTP
// POST /api/auth/forgot-password/verify-otp
// Body: { email, otp }
// ═══════════════════════════════════════════════════════════════════

export const verifyOTP = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ success: false, message: 'Email and OTP required' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const stored = otpStore.get(normalizedEmail);

    // No OTP found
    if (!stored) {
      return res.status(400).json({ success: false, message: 'OTP not found. Please request a new one.' });
    }

    // Expired
    if (Date.now() > stored.expiresAt) {
      otpStore.delete(normalizedEmail);
      return res.status(400).json({ success: false, message: 'OTP expired. Please request a new one.' });
    }

    // Too many wrong attempts (max 5)
    if (stored.attempts >= 5) {
      otpStore.delete(normalizedEmail);
      return res.status(400).json({ success: false, message: 'Too many wrong attempts. Request a new OTP.' });
    }

    // Wrong OTP
    if (stored.otp !== otp.trim()) {
      stored.attempts += 1;
      otpStore.set(normalizedEmail, stored);
      const remaining = 5 - stored.attempts;
      return res.status(400).json({
        success: false,
        message: `Wrong OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
      });
    }

    // ✅ OTP correct — mark as verified
    otpStore.set(normalizedEmail, { ...stored, verified: true });

    console.log(`✅ OTP verified for ${normalizedEmail}`);

    res.json({ success: true, message: 'OTP verified. You can now reset your password.' });
  } catch (err) {
    console.error('❌ Verify OTP error:', err);
    res.status(500).json({ success: false, message: 'Verification failed. Try again.' });
  }
};

// ═══════════════════════════════════════════════════════════════════
// STEP 3 — RESET PASSWORD
// POST /api/auth/forgot-password/reset-password
// Body: { email, newPassword }
// ═══════════════════════════════════════════════════════════════════

export const resetPassword = async (req, res) => {
  try {
    const { email, newPassword } = req.body;

    if (!email || !newPassword) {
      return res.status(400).json({ success: false, message: 'Email and new password required' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const stored = otpStore.get(normalizedEmail);

    // Must have verified OTP first
    if (!stored || !stored.verified) {
      return res.status(400).json({ success: false, message: 'Please verify your OTP first.' });
    }

    // Double-check not expired
    if (Date.now() > stored.expiresAt) {
      otpStore.delete(normalizedEmail);
      return res.status(400).json({ success: false, message: 'Session expired. Please start over.' });
    }

    // Find user
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // ✅ Set plain password — User.js pre-save hook will hash it once
    user.password = newPassword;
    await user.save();

    // Clear OTP from store
    otpStore.delete(normalizedEmail);

    console.log(`✅ Password reset successful for ${normalizedEmail}`);

    res.json({ success: true, message: 'Password reset successful! You can now log in.' });
  } catch (err) {
    console.error('❌ Reset password error:', err);
    res.status(500).json({ success: false, message: 'Password reset failed. Try again.' });
  }
};
