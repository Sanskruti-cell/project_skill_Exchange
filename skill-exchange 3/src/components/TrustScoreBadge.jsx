// frontend/src/components/TrustScoreBadge.jsx
// =============================================
// OPTIONAL small badge that shows a user's trust score.
// Drop it into any profile card or user profile page.
//
// Usage:
//   import TrustScoreBadge from '../components/TrustScoreBadge';
//   <TrustScoreBadge email="user@example.com" />
//   <TrustScoreBadge user={userObject} />   // pass full user object directly

import { useState, useEffect } from 'react';
import { Shield } from 'lucide-react';

const TRUST_URL = 'http://localhost:8000/api/trust-score';

const GRADE_STYLE = {
  'A+': 'bg-green-50  text-green-700  border-green-200',
  'A':  'bg-green-50  text-green-700  border-green-200',
  'B':  'bg-brand-50  text-brand-700  border-brand-200',
  'C':  'bg-amber-50  text-amber-700  border-amber-200',
  'D':  'bg-slate-100 text-slate-600  border-slate-200',
  'E':  'bg-red-50    text-red-600    border-red-200',
};

export default function TrustScoreBadge({ email, user, size = 'sm' }) {
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch_ = async () => {
      setLoading(true);
      try {
        const body = user ? { user } : email ? { email } : null;
        if (!body) return;
        const res  = await fetch(TRUST_URL, {
          method:  'POST',
          headers: { 'Content-Type': 'application/json' },
          body:    JSON.stringify(body),
        });
        const json = await res.json();
        setData(json);
      } catch { /* fail silently — badge just won't show */ }
      finally   { setLoading(false); }
    };
    fetch_();
  }, [email, user]);

  if (loading || !data) return null;

  const gradeClass = GRADE_STYLE[data.grade] || GRADE_STYLE['D'];

  if (size === 'sm') {
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xs font-semibold ${gradeClass}`}
        title={`Trust Score: ${data.score}/100 — ${data.label}`}>
        <Shield size={10} /> {data.score}
      </span>
    );
  }

  // size === 'lg' — full card breakdown
  return (
    <div className="card p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-display font-bold text-slate-800 flex items-center gap-2">
          <Shield size={16} className="text-brand-500" /> Trust Score
        </h3>
        <span className={`flex items-center gap-1.5 px-3 py-1 rounded-full border font-bold text-sm ${gradeClass}`}>
          {data.grade} · {data.score}/100
        </span>
      </div>

      <p className="text-sm text-slate-500">{data.label}</p>

      {/* Score bar */}
      <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-700 ${
            data.score >= 80 ? 'bg-green-500' :
            data.score >= 60 ? 'bg-brand-500' :
            data.score >= 40 ? 'bg-amber-500' : 'bg-red-400'
          }`}
          style={{ width: `${data.score}%` }}
        />
      </div>

      {/* Factors breakdown */}
      {data.factors?.length > 0 && (
        <div className="space-y-2">
          {data.factors.map((f, i) => (
            <div key={i} className="flex items-center justify-between py-1.5 border-b border-slate-50 last:border-0">
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-slate-700 truncate">{f.factor}</p>
                <p className="text-xs text-slate-400 truncate">{f.details}</p>
              </div>
              <div className="flex items-center gap-1 ml-3 flex-shrink-0">
                <span className="text-xs font-bold text-brand-600">{f.points}</span>
                <span className="text-xs text-slate-400">/{f.maxPts}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
