// frontend/src/components/SmartMatches.jsx
// ==========================================
// OPTIONAL drop-in widget — does NOT modify any existing page.
// Shows AI-powered matches with semantic scores and reasons.
//
// To use it, drop it anywhere inside any existing page:
//
//   import SmartMatches from '../components/SmartMatches';
//   // then inside your JSX:
//   <SmartMatches />
//
// It reads the logged-in user from localStorage (same as your other components).
// It calls GET /api/match-users — the NEW endpoint, not the existing /api/auth/matches.

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { TrendingUp, Zap, BookOpen, Sparkles, RefreshCw, AlertCircle, Users } from 'lucide-react';

// ── Config ────────────────────────────────────────────────────────────────────
// Points to the NEW Node endpoint (port 8000, same as everything else)
const MATCH_API = 'http://localhost:8000/api/match-users';

// ── Sub-components ────────────────────────────────────────────────────────────

/** Score badge: colour changes based on score value */
function ScoreBadge({ score }) {
  if (score === null || score === undefined) {
    return (
      <span className="flex items-center gap-1 bg-slate-100 text-slate-500 px-2.5 py-1 rounded-full text-xs font-semibold">
        Match
      </span>
    );
  }

  const color =
    score >= 75 ? 'bg-brand-50 text-brand-700' :
    score >= 55 ? 'bg-amber-50 text-amber-700' :
                  'bg-slate-100 text-slate-600';

  return (
    <span className={`flex items-center gap-1 ${color} px-2.5 py-1 rounded-full text-xs font-semibold`}>
      <TrendingUp size={10} />
      {score.toFixed(0)}% match
    </span>
  );
}

/** Single match card — mirrors the style of your existing MatchCard in Matches.jsx */
function AIMatchCard({ match }) {
  const navigate = useNavigate();

  return (
    <div
      className="card card-hover p-5 cursor-pointer group"
      onClick={() => navigate(`/profile/${match._id}`)}
    >
      {/* Avatar + score */}
      <div className="flex items-start justify-between mb-4">
        <div className="relative">
          {match.avatar ? (
            <img
              src={match.avatar}
              alt={match.name}
              className="w-12 h-12 rounded-full object-cover"
            />
          ) : (
            <div className="w-12 h-12 rounded-full bg-brand-400 flex items-center justify-center text-white font-bold text-lg">
              {match.name?.charAt(0) || '?'}
            </div>
          )}
        </div>
        <ScoreBadge score={match.score} />
      </div>

      {/* Name + level */}
      <h3 className="font-display font-semibold text-slate-800 text-sm mb-0.5">
        {match.name || match.email}
      </h3>
      <p className="text-xs text-slate-400 capitalize mb-2">
        {match.experience || 'beginner'} · {match.availability || 'Flexible'}
      </p>

      {/* Bio */}
      <p className="text-xs text-slate-500 mb-3 line-clamp-2">
        {match.bio || 'SkillSwap member'}
      </p>

      {/* Skills they can teach you */}
      {match.skillOverlap?.length > 0 && (
        <div className="mb-3">
          <p className="text-xs text-slate-400 mb-1">Can teach you:</p>
          <div className="flex flex-wrap gap-1">
            {match.skillOverlap.slice(0, 3).map(s => (
              <span key={s} className="tag-teal text-xs">{s} ⭐</span>
            ))}
          </div>
        </div>
      )}

      {/* Skills you can teach them */}
      {match.youTeachThem?.length > 0 && (
        <div className="mb-3">
          <p className="text-xs text-slate-400 mb-1">You can teach:</p>
          <div className="flex flex-wrap gap-1">
            {match.youTeachThem.slice(0, 3).map(s => (
              <span key={s} className="tag-amber text-xs">{s}</span>
            ))}
          </div>
        </div>
      )}

      {/* AI reason chips */}
      {match.reasons?.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-3">
          {match.reasons.slice(0, 1).map((r, i) => (
            <span key={i} className="text-xs bg-slate-50 text-slate-500 px-2 py-0.5 rounded-full border border-slate-200">
              {r}
            </span>
          ))}
        </div>
      )}

      {/* Connect button */}
      <div className="flex items-center justify-between mt-2">
        <div className="flex flex-wrap gap-1">
          {match.skillsHave?.slice(0, 2).map(s => (
            <span key={s} className="text-xs text-slate-400">{s}</span>
          ))}
        </div>
        <button
          onClick={e => { e.stopPropagation(); navigate(`/profile/${match._id}`); }}
          className="px-3 py-1.5 bg-brand-600 text-white text-xs rounded-lg hover:bg-brand-700 transition-colors font-medium flex items-center gap-1.5"
        >
          <Zap size={11} /> Connect
        </button>
      </div>
    </div>
  );
}

/** Skeleton loading card */
function SkeletonCard() {
  return (
    <div className="card p-5 animate-pulse">
      <div className="flex items-start justify-between mb-4">
        <div className="w-12 h-12 rounded-full bg-slate-200" />
        <div className="w-16 h-6 rounded-full bg-slate-200" />
      </div>
      <div className="h-4 bg-slate-200 rounded mb-2 w-3/4" />
      <div className="h-3 bg-slate-100 rounded mb-3 w-1/2" />
      <div className="h-3 bg-slate-100 rounded mb-1 w-full" />
      <div className="h-3 bg-slate-100 rounded w-2/3" />
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function SmartMatches({ topN = 6, showTitle = true }) {
  const [matches,   setMatches]   = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState(null);
  const [aiPowered, setAiPowered] = useState(false);
  const navigate = useNavigate();

  const fetchMatches = async () => {
    setLoading(true);
    setError(null);

    try {
      const userData = JSON.parse(localStorage.getItem('user'));
      const email    = userData?.email;

      if (!email) {
        setError('Please log in to see matches.');
        return;
      }

      const res  = await fetch(`${MATCH_API}?email=${encodeURIComponent(email)}&top_n=${topN}`);
      const data = await res.json();

      if (!res.ok) throw new Error(data.message || 'Failed to load matches');

      setMatches(data.matches  || []);
      setAiPowered(data.ai_powered ?? false);

    } catch (err) {
      console.error('[SmartMatches]', err);
      setError(err.message || 'Could not load AI matches');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchMatches(); }, []);

  return (
    <div className="space-y-4">
      {/* Header */}
      {showTitle && (
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display font-bold text-slate-800 flex items-center gap-2">
              {aiPowered ? (
                <>
                  <Sparkles size={18} className="text-brand-500" />
                  AI-Powered Matches
                </>
              ) : (
                <>
                  <Users size={18} className="text-brand-500" />
                  Recommended Matches
                </>
              )}
            </h2>
            {aiPowered && (
              <p className="text-xs text-brand-600 mt-0.5 font-medium">
                Ranked by semantic skill similarity — not just keywords
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* AI badge */}
            {aiPowered && (
              <span className="flex items-center gap-1 px-2.5 py-1 bg-brand-50 text-brand-700 rounded-full text-xs font-semibold border border-brand-100">
                <Sparkles size={10} /> AI
              </span>
            )}

            {/* Refresh button */}
            <button
              onClick={fetchMatches}
              disabled={loading}
              className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 transition-colors disabled:opacity-40"
              title="Refresh matches"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            </button>

            {/* See all */}
            <button
              onClick={() => navigate('/matches')}
              className="text-sm text-brand-600 font-semibold hover:underline"
            >
              See all
            </button>
          </div>
        </div>
      )}

      {/* Fallback notice */}
      {!loading && !error && !aiPowered && matches.length > 0 && (
        <div className="flex items-center gap-2 px-3 py-2 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-700">
          <AlertCircle size={13} />
          AI matching service offline — showing keyword matches. Start the Python service for better results.
        </div>
      )}

      {/* Error state */}
      {error && (
        <div className="card p-6 text-center">
          <AlertCircle size={28} className="mx-auto mb-2 text-red-400" />
          <p className="text-sm text-slate-600 font-medium mb-1">Could not load matches</p>
          <p className="text-xs text-slate-400 mb-4">{error}</p>
          <button onClick={fetchMatches} className="btn-primary text-sm py-2 px-4">
            Try again
          </button>
        </div>
      )}

      {/* Loading skeletons */}
      {loading && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(topN)].map((_, i) => <SkeletonCard key={i} />)}
        </div>
      )}

      {/* Empty state */}
      {!loading && !error && matches.length === 0 && (
        <div className="card p-10 text-center">
          <Users size={36} className="mx-auto mb-3 text-slate-300" />
          <p className="font-display font-semibold text-slate-600 mb-1">No matches yet</p>
          <p className="text-sm text-slate-400 mb-4">
            Add skills to your profile to get AI-powered matches
          </p>
          <button onClick={() => navigate('/profile')} className="btn-primary text-sm">
            Update Profile
          </button>
        </div>
      )}

      {/* Match cards grid */}
      {!loading && !error && matches.length > 0 && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {matches.map(match => (
            <AIMatchCard key={match._id || match.email} match={match} />
          ))}
        </div>
      )}
    </div>
  );
}
