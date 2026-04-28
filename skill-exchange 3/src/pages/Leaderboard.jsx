// frontend/src/pages/Leaderboard.jsx
import { useState, useEffect, useRef } from 'react';
import {
  Trophy, Star, Zap, Users, BookOpen, TrendingUp,
  Award, Shield, Flame, Crown, Calendar, Clock,
  ChevronUp, ChevronDown, Minus, Target, Gift
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { BASE_URL } from '../services/api';
import { useAuth } from '../services/AuthContext';

// ─── Badge definitions ────────────────────────────────────────────────────────
const BADGE_META = {
  top_mentor:    { icon: '🎓', label: 'Top Mentor',    color: 'bg-purple-100 text-purple-700 border-purple-200',  desc: '5+ accepted exchanges' },
  most_active:   { icon: '⚡', label: 'Most Active',   color: 'bg-amber-100  text-amber-700  border-amber-200',   desc: 'Active 7 days in a row' },
  rising_star:   { icon: '🌟', label: 'Rising Star',   color: 'bg-blue-100   text-blue-700   border-blue-200',    desc: 'Top 10 in first month' },
  five_star:     { icon: '⭐', label: 'Five Star',     color: 'bg-yellow-100 text-yellow-700 border-yellow-200',  desc: 'Average rating ≥ 4.8' },
  skill_master:  { icon: '📚', label: 'Skill Master',  color: 'bg-green-100  text-green-700  border-green-200',   desc: '10+ skills listed' },
  connector:     { icon: '🤝', label: 'Connector',     color: 'bg-rose-100   text-rose-700   border-rose-200',    desc: '20+ connections made' },
  speedster:     { icon: '🚀', label: 'Speedster',     color: 'bg-cyan-100   text-cyan-700   border-cyan-200',    desc: 'Replied within 1 hour' },
  veteran:       { icon: '🏆', label: 'Veteran',       color: 'bg-orange-100 text-orange-700 border-orange-200',  desc: 'Member for 6+ months' },
};

// ─── Level definitions ────────────────────────────────────────────────────────
const LEVELS = [
  { name: 'Beginner',  min: 0,   color: 'text-slate-500',  bg: 'bg-slate-100',  icon: '🌱' },
  { name: 'Explorer',  min: 50,  color: 'text-blue-600',   bg: 'bg-blue-50',    icon: '🗺️' },
  { name: 'Skilled',   min: 150, color: 'text-green-600',  bg: 'bg-green-50',   icon: '⚙️' },
  { name: 'Pro',       min: 300, color: 'text-purple-600', bg: 'bg-purple-50',  icon: '💎' },
  { name: 'Expert',    min: 500, color: 'text-amber-600',  bg: 'bg-amber-50',   icon: '🔥' },
  { name: 'Legend',    min: 1000,color: 'text-rose-600',   bg: 'bg-rose-50',    icon: '👑' },
];

function getLevel(score) {
  return [...LEVELS].reverse().find(l => score >= l.min) || LEVELS[0];
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function RankBadge({ rank }) {
  if (rank === 1) return (
    <div className="w-10 h-10 flex items-center justify-center">
      <span className="text-2xl drop-shadow-md">🥇</span>
    </div>
  );
  if (rank === 2) return (
    <div className="w-10 h-10 flex items-center justify-center">
      <span className="text-2xl drop-shadow-md">🥈</span>
    </div>
  );
  if (rank === 3) return (
    <div className="w-10 h-10 flex items-center justify-center">
      <span className="text-2xl drop-shadow-md">🥉</span>
    </div>
  );
  return (
    <div className="w-10 h-10 flex items-center justify-center">
      <span className="text-sm font-bold text-slate-400">#{rank}</span>
    </div>
  );
}

function RankChange({ change }) {
  if (change === 0 || change == null) return <Minus size={12} className="text-slate-300" />;
  if (change > 0) return (
    <span className="flex items-center gap-0.5 text-green-500 text-xs font-bold">
      <ChevronUp size={12} />{change}
    </span>
  );
  return (
    <span className="flex items-center gap-0.5 text-red-400 text-xs font-bold">
      <ChevronDown size={12} />{Math.abs(change)}
    </span>
  );
}

function BadgePill({ type, small = false }) {
  const meta = BADGE_META[type];
  if (!meta) return null;
  return (
    <span
      title={meta.desc}
      className={`inline-flex items-center gap-1 border rounded-full font-medium cursor-default
        ${small ? 'text-xs px-1.5 py-0.5' : 'text-xs px-2 py-1'} ${meta.color}`}
    >
      {meta.icon} {!small && meta.label}
    </span>
  );
}

function LevelPill({ score, small = false }) {
  const level = getLevel(score || 0);
  return (
    <span className={`inline-flex items-center gap-1 rounded-full font-semibold
      ${small ? 'text-xs px-2 py-0.5' : 'text-xs px-2.5 py-1'} ${level.bg} ${level.color}`}>
      {level.icon} {level.name}
    </span>
  );
}

function StatChip({ icon: Icon, value, label, color = 'text-slate-600' }) {
  return (
    <div className="flex flex-col items-center">
      <div className={`flex items-center gap-1 font-bold text-sm ${color}`}>
        <Icon size={12} />{value ?? '—'}
      </div>
      <p className="text-xs text-slate-400">{label}</p>
    </div>
  );
}

// ── Top-3 Podium ──────────────────────────────────────────────────────────────
function Podium({ leaders }) {
  if (leaders.length < 1) return null;
  const order = [leaders[1], leaders[0], leaders[2]].filter(Boolean);

  return (
    <div className="flex items-end justify-center gap-3 pb-2 pt-4">
      {order.map((leader, idx) => {
        const isFirst = leader === leaders[0];
        const rank = leaders.indexOf(leader) + 1;
        const podiumHeight = isFirst ? 'h-32' : rank === 2 ? 'h-24' : 'h-16';
        return (
          <div key={leader._id} className="flex flex-col items-center gap-2 w-24">
            {isFirst && <Crown size={18} className="text-amber-500 animate-bounce" style={{ animationDuration: '2s' }} />}
            <div className={`relative ${isFirst ? 'w-16 h-16' : 'w-12 h-12'}`}>
              {leader.avatar
                ? <img src={leader.avatar} alt={leader.name}
                    className={`rounded-full object-cover w-full h-full ring-4 ${
                      isFirst ? 'ring-amber-400' : rank === 2 ? 'ring-slate-300' : 'ring-orange-400'
                    }`} />
                : <div className={`rounded-full w-full h-full flex items-center justify-center text-white font-bold ring-4 ${
                    isFirst ? 'bg-amber-500 ring-amber-400' : rank === 2 ? 'bg-slate-400 ring-slate-300' : 'bg-orange-500 ring-orange-400'
                  }`} style={{ fontSize: isFirst ? 24 : 18 }}>
                    {leader.name?.charAt(0) || '?'}
                  </div>
              }
              <span className="absolute -bottom-1 -right-1 text-base">{rank === 1 ? '🥇' : rank === 2 ? '🥈' : '🥉'}</span>
            </div>
            <p className="text-xs font-bold text-slate-700 text-center truncate w-full px-1">{leader.name?.split(' ')[0]}</p>
            <p className={`font-bold ${isFirst ? 'text-amber-600 text-sm' : 'text-slate-500 text-xs'}`}>{leader.score ?? leader.value} pts</p>
            <div className={`w-full rounded-t-lg ${podiumHeight} ${
              isFirst ? 'bg-gradient-to-t from-amber-500 to-amber-300' :
              rank === 2 ? 'bg-gradient-to-t from-slate-400 to-slate-300' :
              'bg-gradient-to-t from-orange-500 to-orange-300'
            }`} />
          </div>
        );
      })}
    </div>
  );
}

// ── Leaderboard row ───────────────────────────────────────────────────────────
function LeaderRow({ leader, rank, isMe, tab }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className={`border-b border-slate-50 last:border-0 transition-colors ${isMe ? 'bg-brand-50/70' : 'hover:bg-slate-50/80'}`}>
      <button
        onClick={() => setExpanded(e => !e)}
        className="w-full flex items-center gap-3 px-4 py-3.5 text-left"
      >
        <RankBadge rank={rank} />

        <div className="relative flex-shrink-0">
          {leader.avatar
            ? <img src={leader.avatar} alt={leader.name} className="w-10 h-10 rounded-full object-cover" />
            : <div className="w-10 h-10 rounded-full bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center text-white font-bold text-sm">
                {leader.name?.charAt(0) || '?'}
              </div>
          }
          {rank === 1 && (
            <span className="absolute -bottom-1 -right-1 text-xs">👑</span>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-semibold text-slate-800 text-sm truncate">
              {leader.name}
              {isMe && <span className="ml-1.5 text-brand-600 text-xs font-bold">(You)</span>}
            </p>
            <LevelPill score={leader.score} small />
          </div>
          {leader.badges?.length > 0 && (
            <div className="flex gap-1 mt-1 flex-wrap">
              {leader.badges.slice(0, 3).map(b => <BadgePill key={b} type={b} small />)}
              {leader.badges.length > 3 && (
                <span className="text-xs text-slate-400">+{leader.badges.length - 3}</span>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col items-center w-8 flex-shrink-0">
          <RankChange change={leader.rankChange} />
        </div>

        <div className="flex-shrink-0 text-right">
          <p className="font-bold text-slate-800 text-sm">{(leader.score || leader.value || 0).toLocaleString()}</p>
          <p className="text-xs text-slate-400">pts</p>
        </div>
      </button>

      {expanded && (
        <div className="px-4 pb-4 pt-0 border-t border-slate-100 bg-white/60">
          <div className="flex gap-6 justify-around py-3">
            <StatChip icon={Zap}      value={leader.exchanges}          label="Exchanges"  color="text-brand-600" />
            <StatChip icon={Star}     value={leader.rating?.toFixed(1)} label="Rating"     color="text-amber-500" />
            <StatChip icon={BookOpen} value={leader.skillsCount}        label="Skills"     color="text-green-600" />
            <StatChip icon={Users}    value={leader.connections}        label="Connects"   color="text-purple-600" />
          </div>
          {leader.badges?.length > 0 && (
            <div className="mt-2 pt-2 border-t border-slate-100">
              <p className="text-xs text-slate-400 mb-2 font-medium">Badges earned</p>
              <div className="flex gap-1.5 flex-wrap">
                {leader.badges.map(b => <BadgePill key={b} type={b} />)}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Empty state ───────────────────────────────────────────────────────────────
function EmptyState({ filter }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
      <div className="w-20 h-20 bg-amber-50 rounded-2xl flex items-center justify-center mb-4 border border-amber-100">
        <Trophy size={36} className="text-amber-300" />
      </div>
      <h3 className="font-bold text-slate-700 text-lg mb-1">No rankings yet</h3>
      <p className="text-slate-400 text-sm max-w-xs">
        {filter === 'weekly'
          ? 'No activity this week. Start exchanging skills to appear here!'
          : filter === 'monthly'
          ? 'No activity this month. Be the first to rank!'
          : 'Complete exchanges and earn reviews to climb the leaderboard.'}
      </p>
      <div className="mt-5 flex gap-2 text-xs text-slate-400">
        <span className="px-3 py-1.5 bg-slate-100 rounded-full">💡 Complete an exchange</span>
        <span className="px-3 py-1.5 bg-slate-100 rounded-full">⭐ Earn reviews</span>
      </div>
    </div>
  );
}

// ── My rank card ──────────────────────────────────────────────────────────────
function MyRankCard({ leaders, myEmail }) {
  const myIdx = leaders.findIndex(l => l.email === myEmail);
  if (myIdx === -1) return null;
  const me = leaders[myIdx];
  const level = getLevel(me.score || 0);
  const nextLevel = LEVELS[LEVELS.indexOf(level) + 1];
  const progress = nextLevel
    ? Math.min(100, Math.round(((me.score - level.min) / (nextLevel.min - level.min)) * 100))
    : 100;

  return (
    <div className="card p-4 border-2 border-brand-200 bg-gradient-to-r from-brand-50 to-white">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-brand-600 rounded-xl flex items-center justify-center text-white font-bold text-lg flex-shrink-0">
          #{myIdx + 1}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <p className="font-bold text-slate-800 text-sm">Your Rank</p>
            <LevelPill score={me.score} small />
          </div>
          <div className="flex items-center gap-2">
            <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
              <div className="h-full bg-brand-500 rounded-full transition-all duration-700"
                style={{ width: `${progress}%` }} />
            </div>
            <span className="text-xs text-slate-400 flex-shrink-0">
              {nextLevel ? `${progress}% to ${nextLevel.icon} ${nextLevel.name}` : '🏆 Max level!'}
            </span>
          </div>
        </div>
        <div className="text-right flex-shrink-0">
          <p className="font-bold text-brand-700">{(me.score || 0).toLocaleString()} pts</p>
          <p className="text-xs text-slate-400">{me.exchanges || 0} exchanges</p>
        </div>
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function Leaderboard() {
  const { user } = useAuth();
  const [leaders, setLeaders]   = useState([]);
  const [loading, setLoading]   = useState(true);
  const [tab, setTab]           = useState('score');
  const [filter, setFilter]     = useState('alltime');
  const [showPodium, setShowPodium] = useState(true);

  useEffect(() => {
    const fetchLeaders = async () => {
      setLoading(true);
      try {
        const res  = await fetch(`${BASE_URL}/leaderboard?by=${tab}&filter=${filter}`);
        const data = await res.json();
        setLeaders(data.leaderboard || []);
      } catch (e) {
        console.error('Leaderboard fetch error:', e);
        setLeaders([]);
      } finally {
        setLoading(false);
      }
    };
    fetchLeaders();
  }, [tab, filter]);

  const tabs = [
    { key: 'score',     label: '🏆 Overall'  },
    { key: 'exchanges', label: '⚡ Exchanges' },
    { key: 'reviews',   label: '⭐ Reviews'  },
    { key: 'skills',    label: '📚 Skills'   },
  ];

  const filters = [
    { key: 'weekly',  label: 'This Week',  icon: Flame    },
    { key: 'monthly', label: 'This Month', icon: Calendar },
    { key: 'alltime', label: 'All Time',   icon: Trophy   },
  ];

  return (
    <DashboardLayout title="Leaderboard">
      <div className="p-4 md:p-6 max-w-3xl mx-auto space-y-4 animate-fade-in">

        {/* ── Header ── */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-md">
              <Trophy size={22} className="text-white" />
            </div>
            <div>
              <h1 className="font-bold text-2xl text-slate-900">Leaderboard</h1>
              <p className="text-slate-500 text-sm">Top skill exchangers on the platform</p>
            </div>
          </div>
          <button
            onClick={() => setShowPodium(p => !p)}
            className="text-xs text-slate-400 hover:text-brand-600 transition-colors px-3 py-1.5 bg-slate-100 rounded-lg"
          >
            {showPodium ? 'Hide' : 'Show'} Podium
          </button>
        </div>

        {/* ── My rank card ── */}
        {leaders.length > 0 && <MyRankCard leaders={leaders} myEmail={user?.email} />}

        {/* ── Podium (top 3) ── */}
        {showPodium && leaders.length >= 3 && !loading && (
          <div className="card overflow-hidden">
            <div className="bg-gradient-to-b from-amber-50 to-white px-4 pt-2 pb-0">
              <p className="text-xs font-bold text-amber-600 text-center uppercase tracking-widest mb-2">🏆 Top 3 Champions</p>
              <Podium leaders={leaders.slice(0, 3)} />
            </div>
          </div>
        )}

        {/* ── Tabs ── */}
        <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
          {tabs.map(t => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex-shrink-0 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                tab === t.key
                  ? 'bg-brand-600 text-white shadow-sm shadow-brand-200'
                  : 'bg-white border border-slate-200 text-slate-600 hover:border-brand-300 hover:text-brand-600'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* ── Time filters ── */}
        <div className="flex gap-1.5">
          {filters.map(f => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                filter === f.key
                  ? 'bg-slate-800 text-white'
                  : 'bg-white border border-slate-200 text-slate-500 hover:border-slate-400'
              }`}
            >
              <f.icon size={12} />
              {f.label}
            </button>
          ))}
        </div>

        {/* ── Badge legend ── */}
        <details className="group">
          <summary className="flex items-center gap-2 cursor-pointer text-sm font-semibold text-slate-600 select-none list-none">
            <Award size={15} className="text-brand-500" />
            Badge Guide
            <span className="ml-auto text-xs text-slate-400 group-open:hidden">tap to expand</span>
          </summary>
          <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-2">
            {Object.entries(BADGE_META).map(([key, meta]) => (
              <div key={key} className={`flex items-start gap-2 p-2.5 rounded-xl border text-xs ${meta.color}`}>
                <span className="text-base flex-shrink-0">{meta.icon}</span>
                <div>
                  <p className="font-bold">{meta.label}</p>
                  <p className="opacity-75 mt-0.5 leading-tight">{meta.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </details>

        {/* ── Level guide ── */}
        <details className="group">
          <summary className="flex items-center gap-2 cursor-pointer text-sm font-semibold text-slate-600 select-none list-none">
            <TrendingUp size={15} className="text-brand-500" />
            Level System
            <span className="ml-auto text-xs text-slate-400 group-open:hidden">tap to expand</span>
          </summary>
          <div className="mt-3 flex gap-2 flex-wrap">
            {LEVELS.map(l => (
              <div key={l.name} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border ${l.bg} ${l.color}`}>
                {l.icon} {l.name}
                <span className="opacity-60 font-normal ml-1">{l.min}+ pts</span>
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-400 mt-2 ml-1">
            Score = (exchanges × 10) + (avg rating × 20) + (skills × 5) + (connections × 2)
          </p>
        </details>

        {/* ── Leaderboard table ── */}
        <div className="card overflow-hidden">
          <div className="flex items-center gap-3 px-4 py-2.5 bg-slate-50 border-b border-slate-100">
            <div className="w-10" />
            <div className="w-10" />
            <p className="flex-1 text-xs font-bold text-slate-400 uppercase tracking-wider">User</p>
            <p className="w-8 text-xs font-bold text-slate-400 uppercase tracking-wider text-center">±</p>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Score</p>
          </div>

          {loading ? (
            <div className="p-12 flex flex-col items-center gap-3">
              <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
              <p className="text-sm text-slate-400">Loading rankings…</p>
            </div>
          ) : leaders.length === 0 ? (
            <EmptyState filter={filter} />
          ) : (
            <div>
              {leaders.map((leader, i) => (
                <LeaderRow
                  key={leader._id || leader.email}
                  leader={leader}
                  rank={i + 1}
                  isMe={leader.email === user?.email}
                  tab={tab}
                />
              ))}
            </div>
          )}
        </div>

        {/* ── Anti-abuse notice ── */}
        <p className="text-xs text-center text-slate-300 pb-2">
          🛡️ Rankings update every hour · Suspicious activity is automatically flagged
        </p>
      </div>
    </DashboardLayout>
  );
}
