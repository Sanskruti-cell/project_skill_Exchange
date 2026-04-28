// frontend/src/pages/ForgotPassword.jsx
// 3-step flow: Enter Email → Verify OTP → Set New Password

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowLeft, AlertCircle, CheckCircle, Mail, KeyRound, Lock } from 'lucide-react';
import { BASE_URL } from '../services/api';

// ── Step indicator ──────────────────────────────────────────────────
const steps = ['Enter Email', 'Verify OTP', 'New Password'];

function StepBar({ current }) {
  return (
    <div className="flex items-center gap-2 mb-8">
      {steps.map((label, i) => (
        <div key={label} className="flex items-center gap-2 flex-1">
          <div className="flex items-center gap-1.5">
            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors
              ${i < current ? 'bg-brand-600 text-white' :
                i === current ? 'bg-brand-600 text-white ring-4 ring-brand-100' :
                'bg-slate-200 text-slate-400'}`}>
              {i < current ? <CheckCircle size={14} /> : i + 1}
            </div>
            <span className={`text-xs font-medium hidden sm:block
              ${i === current ? 'text-brand-700' : i < current ? 'text-brand-500' : 'text-slate-400'}`}>
              {label}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div className={`flex-1 h-0.5 ${i < current ? 'bg-brand-400' : 'bg-slate-200'}`} />
          )}
        </div>
      ))}
    </div>
  );
}

// ── Main component ──────────────────────────────────────────────────
export default function ForgotPassword() {
  const navigate = useNavigate();

  const [step, setStep]         = useState(0); // 0=email, 1=otp, 2=newpw
  const [email, setEmail]       = useState('');
  const [otp, setOtp]           = useState(['', '', '', '', '', '']);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw]     = useState(false);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');
  const [success, setSuccess]   = useState('');
  const [resendTimer, setResendTimer] = useState(0);

  // ── Helpers ────────────────────────────────────────────────────────

  const startResendTimer = () => {
    setResendTimer(30);
    const interval = setInterval(() => {
      setResendTimer(prev => {
        if (prev <= 1) { clearInterval(interval); return 0; }
        return prev - 1;
      });
    }, 1000);
  };

  const handleOtpChange = (value, index) => {
    if (!/^\d*$/.test(value)) return; // digits only
    const updated = [...otp];
    updated[index] = value.slice(-1);
    setOtp(updated);
    // Auto-focus next box
    if (value && index < 5) {
      document.getElementById(`otp-${index + 1}`)?.focus();
    }
  };

  const handleOtpKeyDown = (e, index) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      document.getElementById(`otp-${index - 1}`)?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length === 6) {
      setOtp(pasted.split(''));
      document.getElementById('otp-5')?.focus();
    }
  };

  // ── Step 1: Send OTP ───────────────────────────────────────────────
  const handleSendOTP = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!email) { setError('Please enter your email'); return; }

    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/forgot-password/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.toLowerCase().trim() }),
      });
      const data = await res.json();

      if (!res.ok) { setError(data.message || 'Failed to send OTP'); return; }

      setSuccess(`OTP sent to ${email}`);
      startResendTimer();
      setTimeout(() => { setSuccess(''); setStep(1); }, 1200);
    } catch (err) {
      setError('Server error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // ── Resend OTP ─────────────────────────────────────────────────────
  const handleResend = async () => {
    if (resendTimer > 0) return;
    setError('');
    setOtp(['', '', '', '', '', '']);
    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/forgot-password/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.toLowerCase().trim() }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.message || 'Failed to resend OTP'); return; }
      setSuccess('New OTP sent!');
      startResendTimer();
      setTimeout(() => setSuccess(''), 2000);
    } catch {
      setError('Server error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // ── Step 2: Verify OTP ─────────────────────────────────────────────
  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    setError('');

    const otpValue = otp.join('');
    if (otpValue.length < 6) { setError('Enter all 6 digits'); return; }

    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/forgot-password/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.toLowerCase().trim(), otp: otpValue }),
      });
      const data = await res.json();

      if (!res.ok) { setError(data.message || 'Invalid OTP'); return; }

      setSuccess('OTP verified!');
      setTimeout(() => { setSuccess(''); setStep(2); }, 1000);
    } catch {
      setError('Server error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // ── Step 3: Reset Password ─────────────────────────────────────────
  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');

    if (newPassword.length < 6) { setError('Password must be at least 6 characters'); return; }
    if (newPassword !== confirmPassword) { setError('Passwords do not match'); return; }

    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/forgot-password/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.toLowerCase().trim(), newPassword }),
      });
      const data = await res.json();

      if (!res.ok) { setError(data.message || 'Reset failed'); return; }

      setSuccess('Password reset successful! Redirecting to login...');
      setTimeout(() => navigate('/login'), 2000);
    } catch {
      setError('Server error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // ── Render ──────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50">
      <div className="w-full max-w-md animate-slide-up">

        {/* Logo */}
        <div className="flex items-center gap-2 mb-8">
          <svg width="32" height="32" viewBox="0 0 56 56" fill="none">
            <rect width="56" height="56" rx="16" fill="#0f766e" />
            <path d="M8 18 L30 18 L30 12 L48 22 L30 32 L30 26 L8 26 Z" fill="#5eead4" />
            <path d="M48 38 L26 38 L26 44 L8 34 L26 24 L26 30 L48 30 Z" fill="white" fillOpacity="0.7" />
          </svg>
          <span className="font-display font-bold text-lg text-brand-800">Train The Buddy</span>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-8">

          <StepBar current={step} />

          {/* ── STEP 0: Enter Email ── */}
          {step === 0 && (
            <>
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-brand-50 flex items-center justify-center">
                  <Mail size={20} className="text-brand-600" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">Forgot Password?</h2>
                  <p className="text-slate-500 text-sm">We'll send an OTP to your email</p>
                </div>
              </div>

              {error && (
                <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-100 rounded-xl mb-4 text-red-600 text-sm">
                  <AlertCircle size={15} /> {error}
                </div>
              )}
              {success && (
                <div className="flex items-center gap-2 p-3 bg-green-50 border border-green-100 rounded-xl mb-4 text-green-600 text-sm">
                  <CheckCircle size={15} /> {success}
                </div>
              )}

              <form onSubmit={handleSendOTP} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Email address</label>
                  <input
                    type="email"
                    name="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="input-field"
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                  />
                </div>
                <button type="submit" disabled={loading}
                  className="btn-primary w-full flex items-center justify-center gap-2 py-3 text-base">
                  {loading
                    ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    : <> Send OTP <ArrowRight size={18} /> </>}
                </button>
              </form>
            </>
          )}

          {/* ── STEP 1: Verify OTP ── */}
          {step === 1 && (
            <>
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-brand-50 flex items-center justify-center">
                  <KeyRound size={20} className="text-brand-600" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">Enter OTP</h2>
                  <p className="text-slate-500 text-sm">Sent to <span className="font-medium text-slate-700">{email}</span></p>
                </div>
              </div>

              {error && (
                <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-100 rounded-xl mb-4 text-red-600 text-sm">
                  <AlertCircle size={15} /> {error}
                </div>
              )}
              {success && (
                <div className="flex items-center gap-2 p-3 bg-green-50 border border-green-100 rounded-xl mb-4 text-green-600 text-sm">
                  <CheckCircle size={15} /> {success}
                </div>
              )}

              <form onSubmit={handleVerifyOTP} className="space-y-6">
                {/* OTP boxes */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-3 text-center">
                    6-digit OTP
                  </label>
                  <div className="flex gap-2 justify-center" onPaste={handleOtpPaste}>
                    {otp.map((digit, i) => (
                      <input
                        key={i}
                        id={`otp-${i}`}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={digit}
                        onChange={(e) => handleOtpChange(e.target.value, i)}
                        onKeyDown={(e) => handleOtpKeyDown(e, i)}
                        className={`w-11 h-13 text-center text-xl font-bold rounded-xl border-2 outline-none transition-colors
                          ${digit ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-slate-200 bg-white text-slate-900'}
                          focus:border-brand-500 focus:ring-2 focus:ring-brand-100`}
                        style={{ height: '52px' }}
                      />
                    ))}
                  </div>
                  <p className="text-xs text-slate-400 text-center mt-2">OTP expires in 10 minutes</p>
                </div>

                <button type="submit" disabled={loading}
                  className="btn-primary w-full flex items-center justify-center gap-2 py-3 text-base">
                  {loading
                    ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    : <> Verify OTP <ArrowRight size={18} /> </>}
                </button>
              </form>

              {/* Resend */}
              <div className="flex items-center justify-between mt-4">
                <button onClick={() => setStep(0)}
                  className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
                  <ArrowLeft size={14} /> Change email
                </button>
                <button onClick={handleResend} disabled={resendTimer > 0 || loading}
                  className={`text-sm font-medium ${resendTimer > 0 ? 'text-slate-400 cursor-not-allowed' : 'text-brand-600 hover:underline'}`}>
                  {resendTimer > 0 ? `Resend in ${resendTimer}s` : 'Resend OTP'}
                </button>
              </div>
            </>
          )}

          {/* ── STEP 2: New Password ── */}
          {step === 2 && (
            <>
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-brand-50 flex items-center justify-center">
                  <Lock size={20} className="text-brand-600" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">Set New Password</h2>
                  <p className="text-slate-500 text-sm">Choose a strong password</p>
                </div>
              </div>

              {error && (
                <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-100 rounded-xl mb-4 text-red-600 text-sm">
                  <AlertCircle size={15} /> {error}
                </div>
              )}
              {success && (
                <div className="flex items-center gap-2 p-3 bg-green-50 border border-green-100 rounded-xl mb-4 text-green-600 text-sm">
                  <CheckCircle size={15} /> {success}
                </div>
              )}

              <form onSubmit={handleResetPassword} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">New Password</label>
                  <div className="relative">
                    <input
                      type={showPw ? 'text' : 'password'}
                      name="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="input-field pr-11"
                      placeholder="At least 6 characters"
                      autoComplete="new-password"
                      required
                    />
                    <button type="button" onClick={() => setShowPw(!showPw)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs">
                      {showPw ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Confirm Password</label>
                  <input
                    type={showPw ? 'text' : 'password'}
                    name="confirm-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="input-field"
                    placeholder="Re-enter password"
                    autoComplete="new-password"
                    required
                  />
                  {confirmPassword && newPassword !== confirmPassword && (
                    <p className="text-red-500 text-xs mt-1">Passwords do not match</p>
                  )}
                  {confirmPassword && newPassword === confirmPassword && newPassword.length >= 6 && (
                    <p className="text-green-500 text-xs mt-1 flex items-center gap-1">
                      <CheckCircle size={12} /> Passwords match
                    </p>
                  )}
                </div>

                <button type="submit" disabled={loading}
                  className="btn-primary w-full flex items-center justify-center gap-2 py-3 text-base mt-2">
                  {loading
                    ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    : <> Reset Password <ArrowRight size={18} /> </>}
                </button>
              </form>
            </>
          )}
        </div>

        {/* Back to login */}
        <p className="text-center text-slate-500 text-sm mt-6">
          Remember your password?{' '}
          <Link to="/login" className="text-brand-600 font-semibold hover:underline">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
