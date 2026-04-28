import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight, AlertCircle } from 'lucide-react';
import { useAuth } from '../services/AuthContext';
import { BASE_URL } from '../services/api';
import { GoogleLogin } from '@react-oauth/google';

export default function Signup() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, googleLogin } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const savedUser = localStorage.getItem('user');
    if (savedUser) {
      navigate('/home');
    }
  }, [navigate]);

  const handleEmailSignup = async (e) => {
    e.preventDefault();
    setError('');
    if (!name || !email || !password) {
      setError('Fill all fields');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.toLowerCase().trim(),
          password
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Signup failed');
        setLoading(false);
        return;
      }
      localStorage.setItem('user', JSON.stringify(data.user));
      localStorage.setItem('loggedIn', 'true');
      login(data.user);
      navigate('/onboarding');
    } catch (err) {
      setError('Server error');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    setError('');
    setLoading(true);
    try {
      const token = credentialResponse.credential;
      const base64Url = token.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(
        atob(base64).split('').map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join('')
      );
      const userInfo = JSON.parse(jsonPayload);
      const res = await fetch(`${BASE_URL}/google-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: userInfo.email,
          name: userInfo.name,
          avatar: userInfo.picture,
          googleId: userInfo.sub,
          token: token
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Google signup failed');
        setLoading(false);
        return;
      }
      localStorage.setItem('user', JSON.stringify(data.user));
      localStorage.setItem('loggedIn', 'true');
      googleLogin(data.user);
      navigate('/onboarding');
    } catch (err) {
      setError('Google signup failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      <div className="hidden lg:flex lg:w-1/2 mesh-bg flex-col justify-between p-12 relative overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="absolute rounded-full border border-white/20"
              style={{ width: `${100 + i * 80}px`, height: `${100 + i * 80}px`, top: `${20 + i * 10}%`, left: `${10 + i * 5}%`, opacity: 0.3 - i * 0.04 }} />
          ))}
        </div>
        <div className="relative z-10">
          <div className="flex items-center gap-2.5">
            <svg width="36" height="36" viewBox="0 0 56 56" fill="none">
              <rect width="56" height="56" rx="16" fill="#0f766e" />
              <path d="M8 18 L30 18 L30 12 L48 22 L30 32 L30 26 L8 26 Z" fill="#5eead4" />
              <path d="M48 38 L26 38 L26 44 L8 34 L26 24 L26 30 L48 30 Z" fill="white" fillOpacity="0.7" />
            </svg>
            <span className="font-display font-bold text-xl text-white tracking-tight">Train The Buddy</span>
          </div>
        </div>
        <div className="relative z-10 space-y-6">
          <h1 className="font-display text-4xl font-bold text-white leading-tight">
            Exchange Skills,<br /><span className="text-brand-300">Not Money.</span>
          </h1>
          <p className="text-brand-100/80 text-lg leading-relaxed">Connect with peers who know what you want to learn — and teach what you know.</p>
          <div className="grid grid-cols-3 gap-4">
            {[
              { label: 'Active Users', value: '2,400+' },
              { label: 'Skills Listed', value: '180+' },
              { label: 'Exchanges Done', value: '8,000+' },
            ].map(stat => (
              <div key={stat.label} className="glass rounded-xl p-4 text-center">
                <div className="font-display text-2xl font-bold text-white">{stat.value}</div>
                <div className="text-brand-200/70 text-xs mt-0.5">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 lg:p-12 bg-slate-50">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-2 mb-8">
            <svg width="32" height="32" viewBox="0 0 56 56" fill="none">
              <rect width="56" height="56" rx="16" fill="#0f766e" />
              <path d="M8 18 L30 18 L30 12 L48 22 L30 32 L30 26 L8 26 Z" fill="#5eead4" />
            </svg>
            <span className="font-display font-bold text-lg text-brand-800">Train The Buddy</span>
          </div>

          <div className="space-y-2 mb-8">
            <h2 className="font-display text-3xl font-bold text-slate-900">Create account</h2>
            <p className="text-slate-500">Join to start exchanging skills</p>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-100 rounded-xl mb-4 text-red-600 text-sm">
              <AlertCircle size={16} /> {error}
            </div>
          )}

          <div className="mb-6">
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={() => setError('Google sign-up failed')}
              useOneTap={false}
              shape="rectangular"
              size="large"
              width="100%"
              text="signup_with"
              theme="outline"
            />
          </div>

          <div className="flex items-center gap-3 mb-6">
            <div className="flex-1 h-px bg-slate-200" />
            <span className="text-slate-400 text-sm">or create with email</span>
            <div className="flex-1 h-px bg-slate-200" />
          </div>

          <form onSubmit={handleEmailSignup} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Full name</label>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="input-field" placeholder="Your name" />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Email address</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input-field" placeholder="you@example.com" />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Password</label>
              <div className="relative">
                <input type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} className="input-field pr-11" placeholder="At least 6 characters" />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full flex items-center justify-center gap-2 py-3">
              {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <>Create Account <ArrowRight size={18} /></>}
            </button>
          </form>

          <p className="text-center text-slate-500 text-sm mt-6">
            Already have an account? <Link to="/login" className="text-brand-600 font-semibold hover:underline">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
