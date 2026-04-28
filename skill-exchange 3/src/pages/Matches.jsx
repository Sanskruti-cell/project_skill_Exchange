import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Search, TrendingUp, Zap, SlidersHorizontal, Lock, Star } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { BASE_URL } from '../services/api';
import { useAuth } from '../services/AuthContext';
import { SkeletonCard } from '../components/Skeleton';
import { useToast } from '../components/Toast';

function MatchCard({ user, currentUser }) {
  const navigate = useNavigate();
  const toast    = useToast();

  // ✅ FIXED: isPremium ONLY from DB field — no rating fallback
  const isPremium      = user.isPremium === true;
  const viewerPremium  = currentUser?.isPremium === true;
  const showLock       = isPremium && !viewerPremium;

  const overlap    = user.skillsHave?.filter(s => currentUser?.skillsWant?.includes(s)) || [];
  const youTeach   = currentUser?.skillsHave?.filter(s => user.skillsWant?.includes(s)) || [];
  const matchScore = Math.min(100, Math.round(
    ((overlap.length + youTeach.length) / Math.max(1, currentUser?.skillsWant?.length || 1)) * 100
  ));

  const handleConnect = (e) => {
    e.stopPropagation();
    if (showLock) {
      toast.error('🔒 Premium user — upgrade to connect');
      return;
    }
    navigate(`/profile/${user._id}`);
  };

  return (
    <div
      className={`card p-5 cursor-pointer group transition-all ${
        isPremium ? 'border-amber-200 bg-amber-50/20' : 'card-hover'
      }`}
      onClick={() => navigate(`/profile/${user._id}`)}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="relative">
            {user.avatar
              ? <img src={user.avatar} alt={user.name} className="w-12 h-12 rounded-full object-cover" />
              : <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-lg ${isPremium ? 'bg-amber-400' : 'bg-brand-400'}`}>
                  {user.name?.charAt(0) || '?'}
                </div>
            }
            {/* ✅ Lock badge only if truly premium */}
            {isPremium && (
              <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-amber-400 rounded-full flex items-center justify-center border-2 border-white">
                <Lock size={9} className="text-white" />
              </div>
            )}
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="font-display font-semibold text-slate-800 text-sm">{user.name}</h3>
              {isPremium && (
                <span className="text-xs bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full font-semibold">PRO</span>
              )}
            </div>
            <p className="text-xs text-slate-400 capitalize">{user.experience || 'Beginner'} · {user.level || 'Intermediate'}</p>
          </div>
        </div>

        {showLock ? (
          <div className="flex items-center gap-1 bg-amber-100 text-amber-700 px-2.5 py-1 rounded-full">
            <Lock size={10} /><span className="text-xs font-bold">Premium</span>
          </div>
        ) : (
          <div className="flex items-center gap-1 bg-brand-50 text-brand-700 px-2.5 py-1 rounded-full">
            <TrendingUp size={11} /><span className="text-xs font-bold">{matchScore}%</span>
          </div>
        )}
      </div>

      <div className="w-full bg-slate-100 rounded-full h-1.5 mb-3 overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-700 ${isPremium ? 'bg-amber-300' : 'bg-gradient-to-r from-brand-400 to-brand-600'}`}
          style={{ width: `${matchScore}%` }} />
      </div>

      {user.rating != null && (
        <div className="flex items-center gap-1 mb-2">
          {[...Array(5)].map((_, i) => (
            <Star key={i} size={10}
              fill={i < Math.round(user.rating) ? 'currentColor' : 'none'}
              className={i < Math.round(user.rating) ? 'text-amber-400' : 'text-slate-200'} />
          ))}
          <span className="text-xs text-slate-500 ml-0.5">{Number(user.rating).toFixed(1)}</span>
        </div>
      )}

      <p className="text-xs text-slate-500 mb-3 line-clamp-2">{user.bio || 'SkillSwap member'}</p>

      {user.skillsHave?.length > 0 && (
        <div className="mb-2">
          <p className="text-xs text-slate-400 mb-1">They teach:</p>
          <div className="flex flex-wrap gap-1">
            {user.skillsHave.slice(0, 3).map(s => (
              <span key={s} className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                overlap.includes(s) ? 'bg-brand-100 text-brand-700 ring-1 ring-brand-300' : 'bg-slate-100 text-slate-600'
              }`}>
                {s} {overlap.includes(s) && '⭐'}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between mt-3">
        <span className="text-xs text-slate-400 capitalize">{user.availability || 'Flexible'}</span>
        {showLock ? (
          <button onClick={handleConnect}
            className="px-3 py-1.5 bg-amber-100 text-amber-700 border border-amber-300 text-xs rounded-lg font-semibold flex items-center gap-1.5 hover:bg-amber-200 transition-colors">
            <Lock size={10} /> Upgrade to Connect
          </button>
        ) : (
          <button onClick={handleConnect}
            className="px-3 py-1.5 bg-brand-600 text-white text-xs rounded-lg hover:bg-brand-700 transition-colors font-medium flex items-center gap-1.5">
            <Zap size={11} /> Connect
          </button>
        )}
      </div>

      {showLock && (
        <div className="mt-3 p-2 bg-amber-50 border border-amber-200 rounded-lg flex items-center gap-1.5">
          <Lock size={11} className="text-amber-600 flex-shrink-0" />
          <p className="text-xs text-amber-700">Premium user — upgrade to connect</p>
        </div>
      )}
    </div>
  );
}

export default function Matches() {
  const { user } = useAuth();
  const toast    = useToast();

  const [matches,     setMatches]     = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [search,      setSearch]      = useState('');
  const [filterLevel, setFilterLevel] = useState('all');
  const [filterType,  setFilterType]  = useState('all');
  const [sortBy,      setSortBy]      = useState('match');
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    const fetchMatches = async () => {
      try {
        const email = JSON.parse(localStorage.getItem('user'))?.email;
        const res   = await fetch(`${BASE_URL}/matches?email=${encodeURIComponent(email)}&limit=50`);
        const data  = await res.json();
        if (data.matches) setMatches(data.matches);
      } catch {
        toast.error('Failed to load matches');
      } finally {
        setLoading(false);
      }
    };
    fetchMatches();
  }, []);

  const scored = matches.map(m => {
    const overlap  = m.skillsHave?.filter(s => user?.skillsWant?.includes(s)) || [];
    const youTeach = user?.skillsHave?.filter(s => m.skillsWant?.includes(s)) || [];
    return { ...m, score: overlap.length + youTeach.length };
  });

  const filtered = scored.filter(m => {
    const q         = search.toLowerCase();
    const nameMatch = !q || m.name?.toLowerCase().includes(q) || m.skillsHave?.some(s => s.toLowerCase().includes(q));
    const levelMatch = filterLevel === 'all' || m.level?.toLowerCase() === filterLevel;

    // ✅ FIXED: strictly DB field, no rating fallback
    const isPremium = m.isPremium === true;
    const typeMatch = filterType === 'all'
      || (filterType === 'premium' && isPremium)
      || (filterType === 'free'    && !isPremium);

    return nameMatch && levelMatch && typeMatch;
  });

  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === 'match')       return b.score - a.score;
    if (sortBy === 'name')        return (a.name || '').localeCompare(b.name || '');
    if (sortBy === 'rating_high') return (b.rating || 0) - (a.rating || 0);
    if (sortBy === 'rating_low')  return (a.rating || 0) - (b.rating || 0);
    return 0;
  });

  // ✅ FIXED: count strictly from DB isPremium field
  const premiumCount = matches.filter(m => m.isPremium === true).length;
  const freeCount    = matches.length - premiumCount;

  return (
    <DashboardLayout title="Find Matches">
      <div className="p-4 md:p-6 space-y-5 animate-fade-in">

        <div>
          <h1 className="font-display font-bold text-2xl text-slate-900">Find Matches</h1>
          <p className="text-slate-500 text-sm mt-0.5">
            {freeCount} free · <span className="text-amber-600 font-medium">🔒 {premiumCount} premium</span>
          </p>
        </div>

        <div className="flex gap-3 flex-col sm:flex-row">
          <div className="flex-1 flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-4 py-2.5 shadow-sm focus-within:border-brand-300 transition-colors">
            <Search size={16} className="text-slate-400 flex-shrink-0" />
            <input value={search} onChange={e => setSearch(e.target.value)}
              className="flex-1 outline-none text-sm text-slate-700 placeholder-slate-400 bg-transparent"
              placeholder="Search by name or skill..." />
          </div>
          <div className="flex gap-2">
            <select value={sortBy} onChange={e => setSortBy(e.target.value)}
              className="px-3 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-700 bg-white font-medium focus:outline-none">
              <option value="match">Best Match</option>
              <option value="name">Name A–Z</option>
              <option value="rating_high">Rating: High → Low</option>
              <option value="rating_low">Rating: Low → High</option>
            </select>
            <button onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium transition-all ${
                showFilters ? 'bg-brand-600 text-white border-brand-600' : 'bg-white border-slate-200 text-slate-700 hover:border-brand-300'
              }`}>
              <SlidersHorizontal size={15} /> Filters
            </button>
          </div>
        </div>

        {showFilters && (
          <div className="card p-4 flex flex-wrap gap-6">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Level</p>
              <div className="flex gap-2 flex-wrap">
                {['all', 'beginner', 'intermediate', 'advanced'].map(l => (
                  <button key={l} onClick={() => setFilterLevel(l)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all capitalize ${filterLevel === l ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                    {l === 'all' ? 'All Levels' : l}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Type</p>
              <div className="flex gap-2">
                {[
                  { val: 'all',     label: 'All' },
                  { val: 'free',    label: '✅ Free' },
                  { val: 'premium', label: '🔒 Premium' },
                ].map(({ val, label }) => (
                  <button key={val} onClick={() => setFilterType(val)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${filterType === val ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Sort by Rating</p>
              <div className="flex gap-2 flex-wrap">
                {[
                  { val: 'rating_high', label: '⬆ High first' },
                  { val: 'rating_low',  label: '⬇ Low first' },
                ].map(({ val, label }) => (
                  <button key={val} onClick={() => setSortBy(val)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${sortBy === val ? 'bg-amber-500 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-3 gap-4">
          {[
            { label: 'Total Matches', value: matches.length,  color: 'text-brand-700 bg-brand-50' },
            { label: 'Showing',       value: sorted.length,   color: 'text-violet-700 bg-violet-50' },
            { label: 'Your Skills',   value: (user?.skillsHave?.length || 0) + (user?.skillsWant?.length || 0), color: 'text-amber-700 bg-amber-50' },
          ].map(s => (
            <div key={s.label} className={`card p-4 text-center ${s.color}`}>
              <p className="font-display font-bold text-2xl">{s.value}</p>
              <p className="text-xs font-medium opacity-80 mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : sorted.length === 0 ? (
          <div className="card p-12 text-center">
            <Users size={40} className="mx-auto mb-3 text-slate-300" />
            <h3 className="font-display font-bold text-slate-600 mb-1">No matches found</h3>
            <p className="text-slate-400 text-sm">Try adjusting your filters.</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {sorted.map(match => <MatchCard key={match._id} user={match} currentUser={user} />)}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
