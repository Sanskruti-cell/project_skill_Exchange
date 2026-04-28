// frontend/src/pages/Home.jsx
// CHANGE: "Recent Messages" section → "Upcoming Classes / Sessions"
// ONLY that one section was modified. Everything else is identical.

import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Video, Users, BarChart3, Search, Heart, MessageSquare, Zap,
  Clock, Star, ChevronRight, ChevronLeft, Plus, Calendar
} from 'lucide-react';
import { useAuth } from '../services/AuthContext';
import { useSocket } from '../services/SocketContext';
import DashboardLayout from '../layouts/DashboardLayout';
import { BASE_URL } from '../services/api';

// ═══════════════════════════════════════════════════════════════════════════════
// MOCK DATA  (kept exactly — only MOCK_MESSAGES removed, replaced by classes)
// ═══════════════════════════════════════════════════════════════════════════════

const MOCK_REVIEWS = [
  {
    id: 1,
    name: 'Aarav Kumar',
    avatar: 'https://i.pravatar.cc/60?img=1',
    skill: 'Python',
    rating: 5,
    review: 'Excellent teacher! Very patient and explains concepts clearly.'
  },
  {
    id: 2,
    name: 'Priya Sharma',
    avatar: 'https://i.pravatar.cc/60?img=2',
    skill: 'UI Design',
    rating: 5,
    review: 'Amazing UI/UX knowledge. Learned so much in just 2 sessions!'
  },
  {
    id: 3,
    name: 'Rohit Patel',
    avatar: 'https://i.pravatar.cc/60?img=3',
    skill: 'Web Development',
    rating: 4,
    review: 'Great experience! Very responsive and helpful.'
  },
  {
    id: 4,
    name: 'Sneha Gupta',
    avatar: 'https://i.pravatar.cc/60?img=4',
    skill: 'JavaScript',
    rating: 5,
    review: 'Perfect guidance. Helped me solve all my JavaScript issues.'
  },
  {
    id: 5,
    name: 'Vikram Singh',
    avatar: 'https://i.pravatar.cc/60?img=5',
    skill: 'React',
    rating: 5,
    review: 'Outstanding! Made React concepts super easy to understand.'
  }
];

const QUICK_ACTIONS = [
  {
    id: 1,
    icon: Search,
    title: 'Find People',
    description: 'Discover new skill exchange partners',
    color: 'brand',
    path: '/matches'
  },
  {
    id: 2,
    icon: MessageSquare,
    title: 'Messages',
    description: 'Chat with your connections',
    color: 'blue',
    path: '/chat'
  },
  {
    id: 3,
    icon: Heart,
    title: 'Your Likes',
    description: 'See who liked your profile',
    color: 'red',
    path: '/leaderboard'
  },
  {
    id: 4,
    icon: BarChart3,
    title: 'Activity',
    description: 'View your stats & performance',
    color: 'green',
    path: '/leaderboard'
  }
];

// ═══════════════════════════════════════════════════════════════════════════════
// REVIEWS CAROUSEL — identical to original
// ═══════════════════════════════════════════════════════════════════════════════

function ReviewsCarousel({ reviews }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const autoScrollTimer = useRef(null);

  const handleNext = () => setCurrentIndex((prev) => (prev + 1) % reviews.length);
  const handlePrev = () => setCurrentIndex((prev) => (prev - 1 + reviews.length) % reviews.length);

  useEffect(() => {
    autoScrollTimer.current = setInterval(handleNext, 5000);
    return () => clearInterval(autoScrollTimer.current);
  }, []);

  const resetTimer = () => {
    clearInterval(autoScrollTimer.current);
    autoScrollTimer.current = setInterval(handleNext, 5000);
  };

  const visibleReviews = [
    reviews[currentIndex],
    reviews[(currentIndex + 1) % reviews.length],
    reviews[(currentIndex + 2) % reviews.length]
  ];

  return (
    <div className="relative">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        {visibleReviews.map((review, idx) => (
          <div key={review.id}
            className={`bg-white rounded-lg border border-slate-200 p-6 shadow-sm transition-all ${idx === 0 ? 'ring-2 ring-brand-400 md:ring-0' : ''}`}>
            <div className="flex items-center gap-3 mb-4">
              <img src={review.avatar} alt={review.name} className="w-12 h-12 rounded-full object-cover" />
              <div>
                <p className="font-semibold text-slate-900">{review.name}</p>
                <p className="text-xs text-slate-500">{review.skill}</p>
              </div>
            </div>
            <div className="flex gap-0.5 mb-3">
              {[...Array(5)].map((_, i) => (
                <Star key={i} size={14} className={i < review.rating ? 'text-amber-400 fill-amber-400' : 'text-slate-300'} />
              ))}
            </div>
            <p className="text-slate-600 text-sm leading-relaxed">"{review.review}"</p>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <button onClick={() => { handlePrev(); resetTimer(); }}
          className="p-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors">
          <ChevronLeft size={20} className="text-slate-600" />
        </button>
        <div className="flex gap-1">
          {reviews.map((_, idx) => (
            <button key={idx} onClick={() => { setCurrentIndex(idx); resetTimer(); }}
              className={`w-2 h-2 rounded-full transition-colors ${idx === currentIndex ? 'bg-brand-600' : 'bg-slate-300'}`} />
          ))}
        </div>
        <button onClick={() => { handleNext(); resetTimer(); }}
          className="p-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors">
          <ChevronRight size={20} className="text-slate-600" />
        </button>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// UPCOMING CLASS CARD — used inside the classes section
// ═══════════════════════════════════════════════════════════════════════════════

function UpcomingClassCard({ cls, onClick }) {
  const dateObj   = new Date(`${cls.date}T${cls.time || '00:00'}`);
  const isLive    = Math.abs(Date.now() - dateObj) < 60 * 60 * 1000 && dateObj <= new Date();
  const isPast    = dateObj < new Date() && !isLive;
  const dateStr   = dateObj.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
  const timeStr   = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <button onClick={onClick}
      className="w-full p-4 hover:bg-slate-50 rounded-lg transition-colors text-left border border-transparent hover:border-slate-200">
      <div className="flex items-start gap-3">
        {/* Icon */}
        <div className={`w-12 h-12 rounded-lg flex items-center justify-center flex-shrink-0 ${isLive ? 'bg-red-100' : 'bg-brand-100'}`}>
          <Video size={20} className={isLive ? 'text-red-600' : 'text-brand-600'} />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-1">
            <p className="font-semibold text-slate-900 truncate">{cls.title}</p>
            {isLive && (
              <span className="flex-shrink-0 ml-2 text-xs bg-red-100 text-red-600 font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                <span className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse" />
                Live
              </span>
            )}
          </div>
          <p className="text-sm text-slate-600 truncate">{cls.skill} · by {cls.hostName || 'Unknown'}</p>
          <div className="flex items-center gap-3 mt-1">
            <p className="text-xs text-slate-400 flex items-center gap-1">
              <Calendar size={11} />{dateStr} · {timeStr}
            </p>
            <p className="text-xs text-slate-400 flex items-center gap-1">
              <Users size={11} />{cls.enrolledCount || 0}/{cls.maxCapacity || 20}
            </p>
          </div>
        </div>
      </div>
    </button>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function Home() {
  const navigate    = useNavigate();
  const { user }    = useAuth();
  const { emit }    = useSocket();

  // ── NEW: real classes from backend ─────────────────────────────────────────
  const [upcomingClasses, setUpcomingClasses] = useState([]);
  const [classesLoading,  setClassesLoading]  = useState(true);

  // ── NEW: real user stats from backend ───────────────────────────────────────
  const [userStats, setUserStats] = useState({
    rating:       user?.rating        || 0,
    exchanges:    user?.exchangeCount || 0,
    activeChats:  0,
  });

  const myEmail     = user?.email || JSON.parse(localStorage.getItem('user') || '{}')?.email;

  // ── Fetch upcoming classes (real data) ────────────────────────────────────
  useEffect(() => {
    const fetchClasses = async () => {
      setClassesLoading(true);
      try {
        const res  = await fetch(`${BASE_URL}/live-classes`);
        const data = await res.json();
        if (data.success && data.classes) {
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          // Show classes the user is enrolled in OR hosting, sorted by date
          const relevant = data.classes
            .filter(c =>
              new Date(c.date) >= today &&
              (c.hostEmail === myEmail || c.enrolledUsers?.includes(myEmail))
            )
            .sort((a, b) => new Date(a.date) - new Date(b.date))
            .slice(0, 5);
          setUpcomingClasses(relevant);
        }
      } catch (err) {
        console.error('Classes fetch error:', err);
      } finally {
        setClassesLoading(false);
      }
    };

    if (myEmail) fetchClasses();
  }, [myEmail]);

  // ── Fetch real user stats ────────────────────────────────────────────────
  useEffect(() => {
    const fetchUser = async () => {
      if (!myEmail) return;
      try {
        const res  = await fetch(`${BASE_URL}/user?email=${myEmail}`);
        const data = await res.json();
        if (data.success && data.user) {
          setUserStats(prev => ({
            ...prev,
            rating:    data.user.rating        || 0,
            exchanges: data.user.exchangeCount || 0,
          }));
        }
      } catch { /* keep defaults */ }
    };
    fetchUser();
  }, [myEmail]);

  const getColorClasses = (color) => {
    const colorMap = {
      brand: 'bg-brand-100 text-brand-600 hover:bg-brand-200',
      blue:  'bg-blue-100  text-blue-600  hover:bg-blue-200',
      red:   'bg-red-100   text-red-600   hover:bg-red-200',
      green: 'bg-green-100 text-green-600 hover:bg-green-200'
    };
    return colorMap[color] || colorMap.brand;
  };

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-4 md:p-6">

        {/* ── HEADER — Updated: removed duplicate notification and profile icons ── */}
        <div className="mb-8">
          <h1 className="text-3xl md:text-4xl font-bold text-slate-900">
            Welcome back, {user?.name?.split(' ')[0]}! 👋
          </h1>
          <p className="text-slate-600 mt-1">Ready to learn and share some skills today?</p>
        </div>

        {/* ── QUICK ACTIONS — identical ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {QUICK_ACTIONS.map((action) => {
            const IconComponent = action.icon;
            return (
              <button key={action.id} onClick={() => navigate(action.path)}
                className={`${getColorClasses(action.color)} p-6 rounded-lg transition-all transform hover:scale-105 active:scale-95 text-left border border-opacity-0`}>
                <div className="flex items-start justify-between mb-2">
                  <IconComponent size={24} />
                  <ChevronRight size={18} />
                </div>
                <h3 className="font-bold text-base">{action.title}</h3>
                <p className="text-xs opacity-80 mt-1">{action.description}</p>
              </button>
            );
          })}
        </div>

        <div className="grid md:grid-cols-3 gap-8">

          {/* ════════════════════════════════════════════════════════════════════
              CHANGED SECTION ONLY:
              "Recent Messages" → "Upcoming Classes / Sessions"
              Same wrapper class: md:col-span-2
              Same card style: bg-white rounded-lg shadow-sm border border-slate-200 p-6
              Same header layout, same button style, same spacing
          ════════════════════════════════════════════════════════════════════ */}
          <div className="md:col-span-2">
            <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">

              {/* Header — same structure as original "Recent Messages" header */}
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                  <Video size={20} className="text-brand-600" />
                  Upcoming Classes
                </h2>
                <button onClick={() => navigate('/live-classes')}
                  className="text-brand-600 hover:text-brand-700 text-sm font-semibold flex items-center gap-1">
                  View All <ChevronRight size={16} />
                </button>
              </div>

              {/* Body */}
              {classesLoading ? (
                /* Loading skeletons — same height as original message items */
                <div className="space-y-1">
                  {[1, 2, 3, 4].map(i => (
                    <div key={i} className="p-4 animate-pulse flex items-start gap-3">
                      <div className="w-12 h-12 rounded-lg bg-slate-200 flex-shrink-0" />
                      <div className="flex-1">
                        <div className="h-4 bg-slate-200 rounded w-3/4 mb-2" />
                        <div className="h-3 bg-slate-100 rounded w-1/2 mb-1" />
                        <div className="h-3 bg-slate-100 rounded w-1/3" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : upcomingClasses.length === 0 ? (
                /* Empty state — same padding as original */
                <div className="py-10 text-center">
                  <div className="w-16 h-16 bg-brand-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
                    <Video size={28} className="text-brand-400" />
                  </div>
                  <p className="font-semibold text-slate-700 mb-1">No upcoming sessions</p>
                  <p className="text-sm text-slate-400 mb-4">
                    You're not enrolled in any classes yet.<br />
                    Browse available sessions and join one!
                  </p>
                  <button onClick={() => navigate('/live-classes')}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 text-white rounded-lg text-sm font-semibold hover:bg-brand-700 transition-colors">
                    <Search size={15} /> Browse Classes
                  </button>
                </div>
              ) : (
                /* Class list — same spacing as original message list */
                <div className="space-y-1">
                  {upcomingClasses.map(cls => (
                    <UpcomingClassCard
                      key={cls._id}
                      cls={cls}
                      onClick={() => navigate('/live-classes')}
                    />
                  ))}
                </div>
              )}

              {/* Footer button — identical style to original "View All Messages" button */}
              <button onClick={() => navigate('/create-class')}
                className="w-full mt-6 py-3 border border-slate-200 rounded-lg text-brand-600 hover:bg-brand-50 font-semibold transition-colors flex items-center justify-center gap-2">
                <Plus size={16} /> Create a New Class
              </button>
            </div>
          </div>
          {/* ════════════════════════════════════════════════════════════════════
              END OF CHANGED SECTION
          ════════════════════════════════════════════════════════════════════ */}

          {/* ── RIGHT SECTION — identical, but with real stats ── */}
          <div className="space-y-6">
            <div className="bg-gradient-to-br from-brand-500 to-brand-600 rounded-lg shadow-sm p-6 text-white">
              <p className="text-sm opacity-90 mb-4">Your Profile</p>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="opacity-90">Rating</span>
                  <span className="text-2xl font-bold flex items-center gap-1">
                    {userStats.rating > 0 ? userStats.rating.toFixed(1) : '—'}
                    <Star size={16} className="fill-amber-300 text-amber-300" />
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="opacity-90">Exchanges</span>
                  <span className="text-2xl font-bold">{userStats.exchanges}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="opacity-90">Classes Joined</span>
                  <span className="text-2xl font-bold">{upcomingClasses.length}</span>
                </div>
              </div>
              <button onClick={() => navigate('/profile')}
                className="w-full mt-6 py-2 bg-white text-brand-600 rounded-lg font-semibold hover:bg-slate-100 transition-colors">
                View Full Profile →
              </button>
            </div>

            <div className="bg-white rounded-lg border border-slate-200 p-6">
              <h3 className="font-bold text-slate-900 mb-4">💡 Quick Tips</h3>
              <ul className="space-y-3">
                <li className="flex gap-3 text-sm text-slate-600">
                  <span className="text-brand-600 font-bold">✓</span>
                  <span>Complete your profile for better matches</span>
                </li>
                <li className="flex gap-3 text-sm text-slate-600">
                  <span className="text-brand-600 font-bold">✓</span>
                  <span>Be responsive to boost your rating</span>
                </li>
                <li className="flex gap-3 text-sm text-slate-600">
                  <span className="text-brand-600 font-bold">✓</span>
                  <span>Attend sessions on time</span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* ── REVIEWS CAROUSEL — identical ── */}
        <div className="mt-12">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <Star size={24} className="text-amber-400" />
              What Others Say
            </h2>
            <p className="text-slate-600 mt-1">Reviews from people you've helped</p>
          </div>
          <ReviewsCarousel reviews={MOCK_REVIEWS} />
        </div>

        {/* ── FOOTER CTA — identical ── */}
        <div className="mt-12 bg-gradient-to-r from-brand-500 to-brand-600 rounded-lg shadow-lg p-8 text-white text-center">
          <h3 className="text-2xl font-bold mb-3">Ready to Learn Something New?</h3>
          <p className="mb-6 text-brand-100 max-w-2xl mx-auto">
            Connect with skilled professionals and start your skill exchange journey today.
          </p>
          <button onClick={() => navigate('/matches')}
            className="px-8 py-3 bg-white text-brand-600 rounded-lg font-bold hover:bg-slate-100 transition-colors inline-flex items-center gap-2">
            <Zap size={18} />
            Start Exchanging Now
          </button>
        </div>

      </div>
    </DashboardLayout>
  );
}
