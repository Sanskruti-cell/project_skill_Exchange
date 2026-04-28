// frontend/src/pages/Upgrade.jsx
// FIXES:
//   1. POST to /upgrade (not /premium/upgrade) — matches upgradeUser controller
//   2. Send field name 'email' (not 'userEmail') — matches what upgradeUser reads
//   3. If targetProfileId exists, call /premium/unlock separately after upgrade

import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
    Check, Lock, Star, Zap, Users,
    MessageSquare, ArrowLeft, Loader, AlertCircle
} from 'lucide-react';
import { useAuth } from '../services/AuthContext';
import { useToast } from '../components/Toast';
import { BASE_URL } from '../services/api';

const formatCardNumber = (val) =>
    val.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim();

const formatExpiry = (val) =>
    val.replace(/\D/g, '').slice(0, 4).replace(/^(.{2})(.+)/, '$1/$2');

export default function Upgrade() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { user, updateUser } = useAuth();
    const toast = useToast();

    const targetProfileId =
        searchParams.get('userId') ||
        searchParams.get('profileId') ||
        searchParams.get('id');

    const [form, setForm]     = useState({ cardNumber: '', expiry: '', cvv: '', name: '' });
    const [errors, setErrors] = useState({});
    const [step, setStep]     = useState('form'); // form | processing | success
    const [apiError, setApiError] = useState('');

    const validate = () => {
        const e = {};
        if (form.cardNumber.replace(/\s/g, '').length < 16) e.cardNumber = 'Enter a valid 16-digit card number';
        if (form.expiry.length < 5)  e.expiry = 'Enter a valid expiry (MM/YY)';
        if (form.cvv.length < 3)     e.cvv    = 'Enter a valid CVV';
        if (!form.name.trim())       e.name   = 'Enter name on card';
        setErrors(e);
        return Object.keys(e).length === 0;
    };

    const handlePay = async () => {
        if (!validate()) return;
        if (!user?.email) { setApiError('Please log in first.'); return; }

        setApiError('');
        setStep('processing');

        // Simulate 2-second processing delay
        await new Promise(r => setTimeout(r, 2000));

        try {
            // ✅ FIX 1: Correct route — /upgrade (not /premium/upgrade)
            // ✅ FIX 2: Correct field name — 'email' (not 'userEmail')
            const res = await fetch(`${BASE_URL}/upgrade`, {
                method:  'POST',
                headers: { 'Content-Type': 'application/json' },
                body:    JSON.stringify({
                    email: user.email,   // ← upgradeUser reads req.body.email
                }),
            });

            const contentType = res.headers.get('content-type') || '';
            if (!contentType.includes('application/json')) {
                throw new Error(`Server error (${res.status}). Check backend is running on port 8000.`);
            }

            const data = await res.json();
            if (!res.ok || !data.success) throw new Error(data.message || 'Payment failed');

            // ── If a specific profile needs unlocking, call /premium/unlock too ──
            if (targetProfileId) {
                try {
                    await fetch(`${BASE_URL}/premium/unlock`, {
                        method:  'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body:    JSON.stringify({
                            currentUserEmail:  user.email,
                            profileIdToUnlock: targetProfileId,
                        }),
                    });
                } catch {
                    // Non-fatal — upgrade already succeeded
                    console.warn('Profile unlock step failed, but upgrade succeeded');
                }
            }

            // ── Sync updated user into AuthContext + localStorage ──
            const updatedUser = {
                ...user,
                ...(data.user || {}),
                isPremium:     true,
                isPremiumUser: true,
                unlockedProfiles: [
                    ...(user.unlockedProfiles || []),
                    ...(targetProfileId ? [targetProfileId] : []),
                ],
                unlockedWith: [
                    ...(user.unlockedWith || []),
                    ...(targetProfileId ? [targetProfileId] : []),
                ],
            };

            localStorage.setItem('user', JSON.stringify(updatedUser));
            updateUser(updatedUser);

            setStep('success');
            toast.success('Premium activated! 🎉');

            setTimeout(() => {
                if (targetProfileId) {
                    navigate(`/profile/${targetProfileId}`, { replace: true });
                } else {
                    navigate('/home', { replace: true });
                }
            }, 2500);

        } catch (err) {
            console.error('❌ Payment error:', err);
            setApiError(err.message || 'Payment failed. Please try again.');
            setStep('form');
            toast.error(err.message || 'Payment failed');
        }
    };

    const features = [
        { icon: Users,         text: 'View complete profile' },
        { icon: MessageSquare, text: 'Unlimited messaging' },
        { icon: Star,          text: 'Access all details' },
        { icon: Zap,           text: 'One-time payment' },
    ];

    if (step === 'success') {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 p-6">
                <div className="w-full max-w-md text-center animate-slide-up">
                    <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-6 shadow-lg">
                        <Check size={40} className="text-green-600" strokeWidth={2} />
                    </div>
                    <h2 className="font-display text-3xl font-bold text-slate-900 mb-2">Payment Successful! 🎉</h2>
                    <p className="text-slate-600 mb-1">Premium activated — unlimited chat unlocked</p>
                    <p className="text-slate-400 text-sm mb-6">Redirecting you now…</p>
                    <div className="flex justify-center">
                        <div className="w-8 h-8 border-2 border-brand-200 border-t-brand-600 rounded-full animate-spin" />
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-4 md:p-8">
            <div className="max-w-5xl mx-auto">

                <button
                    onClick={() => navigate(-1)}
                    className="flex items-center gap-2 text-slate-500 hover:text-brand-600 mb-8 transition-colors text-sm font-medium"
                >
                    <ArrowLeft size={18} /> Back
                </button>

                <div className="text-center mb-12">
                    <div className="flex items-center justify-center gap-2 mb-4">
                        <Lock size={32} className="text-amber-500" />
                        <h1 className="font-display text-4xl font-bold text-slate-900">Upgrade to Premium</h1>
                    </div>
                    <p className="text-slate-600 text-lg max-w-2xl mx-auto">
                        Pay ₹99 one-time to unlock unlimited chat access
                    </p>
                </div>

                <div className="grid md:grid-cols-5 gap-8">

                    {/* Plan details */}
                    <div className="md:col-span-2 space-y-4">
                        <div className="card overflow-hidden border-2 border-amber-200 bg-amber-50/30">
                            <div className="h-3 bg-gradient-to-r from-amber-400 to-amber-600" />
                            <div className="p-8">
                                <div className="flex items-center gap-3 mb-6">
                                    <div className="w-12 h-12 rounded-xl bg-amber-100 flex items-center justify-center">
                                        <Star size={24} className="text-amber-600" fill="currentColor" />
                                    </div>
                                    <div>
                                        <h2 className="font-display font-bold text-slate-900 text-lg">Premium Upgrade</h2>
                                        <p className="text-xs text-slate-400">One-time payment</p>
                                    </div>
                                </div>

                                <div className="flex items-end gap-1 mb-8 pb-8 border-b border-amber-200">
                                    <span className="font-display text-5xl font-bold text-slate-900">₹99</span>
                                    <span className="text-slate-500 text-sm mb-1">permanent access</span>
                                </div>

                                <div className="space-y-4">
                                    {features.map(({ icon: Icon, text }, idx) => (
                                        <div key={idx} className="flex items-center gap-3">
                                            <div className="w-6 h-6 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
                                                <Check size={14} className="text-green-600" strokeWidth={3} />
                                            </div>
                                            <span className="text-sm text-slate-700 font-medium">{text}</span>
                                        </div>
                                    ))}
                                </div>

                                <div className="mt-8 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                                    <p className="text-xs text-blue-700">
                                        ℹ️ After payment, you'll have permanent premium access with unlimited messaging.
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="p-4 bg-green-50 border border-green-200 rounded-xl text-center">
                            <p className="text-sm text-green-700 font-semibold">✨ 30-Day Money-Back Guarantee</p>
                            <p className="text-xs text-green-600 mt-1">Not satisfied? Full refund within 30 days.</p>
                        </div>
                    </div>

                    {/* Payment form */}
                    <div className="md:col-span-3">
                        <div className="card p-8 shadow-lg">

                            <div className="flex items-center gap-3 mb-8">
                                <div className="w-10 h-10 rounded-lg bg-brand-100 flex items-center justify-center">
                                    <Lock size={20} className="text-brand-600" />
                                </div>
                                <h3 className="font-display text-2xl font-bold text-slate-900">Payment Details</h3>
                            </div>

                            {apiError && (
                                <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
                                    <AlertCircle size={18} className="text-red-600 flex-shrink-0 mt-0.5" />
                                    <div>
                                        <p className="text-sm font-semibold text-red-700">Payment Failed</p>
                                        <p className="text-sm text-red-600 mt-1">{apiError}</p>
                                    </div>
                                </div>
                            )}

                            <div className="space-y-5">
                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-2">Card Number</label>
                                    <div className="relative">
                                        <input
                                            type="text"
                                            value={form.cardNumber}
                                            onChange={e => setForm(p => ({ ...p, cardNumber: formatCardNumber(e.target.value) }))}
                                            placeholder="4532 1234 5678 9012"
                                            maxLength={19}
                                            className={`input-field pr-12 text-lg tracking-wider ${errors.cardNumber ? 'border-red-300 bg-red-50' : ''}`}
                                        />
                                        <Lock size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                    </div>
                                    {errors.cardNumber && <p className="text-red-600 text-xs mt-2 font-medium">{errors.cardNumber}</p>}
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-semibold text-slate-700 mb-2">Expiry Date</label>
                                        <input
                                            type="text"
                                            value={form.expiry}
                                            onChange={e => setForm(p => ({ ...p, expiry: formatExpiry(e.target.value) }))}
                                            placeholder="MM/YY"
                                            maxLength={5}
                                            className={`input-field text-center ${errors.expiry ? 'border-red-300 bg-red-50' : ''}`}
                                        />
                                        {errors.expiry && <p className="text-red-600 text-xs mt-2 font-medium">{errors.expiry}</p>}
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold text-slate-700 mb-2">CVV</label>
                                        <input
                                            type="password"
                                            value={form.cvv}
                                            onChange={e => setForm(p => ({ ...p, cvv: e.target.value.replace(/\D/g, '').slice(0, 4) }))}
                                            placeholder="•••"
                                            maxLength={4}
                                            className={`input-field text-center ${errors.cvv ? 'border-red-300 bg-red-50' : ''}`}
                                        />
                                        {errors.cvv && <p className="text-red-600 text-xs mt-2 font-medium">{errors.cvv}</p>}
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-2">Name on Card</label>
                                    <input
                                        type="text"
                                        value={form.name}
                                        onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                                        placeholder="John Doe"
                                        className={`input-field ${errors.name ? 'border-red-300 bg-red-50' : ''}`}
                                    />
                                    {errors.name && <p className="text-red-600 text-xs mt-2 font-medium">{errors.name}</p>}
                                </div>
                            </div>

                            <button
                                onClick={handlePay}
                                disabled={step === 'processing'}
                                className="btn-primary w-full py-4 text-base font-bold flex items-center justify-center gap-2 mt-8 shadow-lg hover:shadow-xl transition-shadow disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                                {step === 'processing' ? (
                                    <><Loader size={20} className="animate-spin" /> Processing Payment…</>
                                ) : (
                                    <><Lock size={18} /> Pay ₹99 — Activate Premium</>
                                )}
                            </button>

                            <div className="mt-6 pt-6 border-t border-slate-200 text-center">
                                <p className="text-xs text-slate-500">🔒 Your payment information is secure and encrypted</p>
                                <p className="text-xs text-slate-400 mt-2">Demo simulation — no real payment is processed</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
