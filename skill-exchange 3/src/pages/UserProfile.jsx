// frontend/src/pages/UserProfile.jsx
// FIX: requestAccepted (which shows "Chat →" button) now correctly checks:
//   - For NON-premium profiles: connection accepted = can chat ✅
//   - For PREMIUM profiles: must ALSO be unlocked (unlockedWith) OR be premium yourself
//   This prevents free users from bypassing the premium gate just by having
//   an accepted exchange connection.

import { useParams, useNavigate } from 'react-router-dom';
import { Star, MessageSquare, ArrowLeft, Zap, Calendar, BookOpen, TrendingUp, Check, Send, ThumbsUp } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { useAuth } from '../services/AuthContext';
import { useSocket } from '../services/SocketContext';
import { useState, useEffect } from 'react';
import { BASE_URL } from '../services/api';
import { useToast } from '../components/Toast';
import PremiumBadge from '../components/PremiumBadge';

export default function UserProfile() {
  const { userId } = useParams();
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const { emit, on } = useSocket();
  const toast = useToast();

  const [profileUser, setProfileUser]     = useState(null);
  const [loading, setLoading]             = useState(true);
  const [requestSent, setRequestSent]     = useState(false);
  const [requestAccepted, setRequestAccepted] = useState(false);
  const [isUnlocked, setIsUnlocked]       = useState(false); // ✅ NEW: tracks actual unlock status
  const [reviews, setReviews]             = useState([]);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewForm, setReviewForm]       = useState({ rating: 5, comment: '', skill: '' });
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError]     = useState('');
  const [endorsements, setEndorsements]   = useState({});
  const [myEndorsements, setMyEndorsements] = useState([]);

  const dbRating      = profileUser?.rating;
  const avgRating     = reviews.length > 0
    ? (reviews.reduce((a, r) => a + r.rating, 0) / reviews.length).toFixed(1)
    : null;
  const displayRating  = dbRating || avgRating;
  const profileIsPremium = (profileUser?.rating || 0) > 3 || profileUser?.isPremiumUser === true;

  // ✅ Derived: can the current user actually open the chat?
  //    - If profile is NOT premium → connection accepted is enough
  //    - If profile IS premium → must be unlocked OR current user is premium
  const canChat = requestAccepted && (
    !profileIsPremium ||
    isUnlocked ||
    currentUser?.isPremium ||
    currentUser?.isPremiumUser
  );

  // Listen for acceptance from the other user
  useEffect(() => {
    const cleanup = on('exchange_request_accepted_notification', (data) => {
      console.log('🎉 Exchange accepted on UserProfile:', data);
      setRequestAccepted(true);
      // For non-premium profiles, accepted = can chat immediately
      if (!profileIsPremium) {
        toast.success(`${data.accepterName || 'They'} accepted your request! 🎉 You can now chat.`);
      } else {
        toast.success(`${data.accepterName || 'They'} accepted your request! To chat, unlock their premium profile.`);
      }
    });
    return cleanup;
  }, [on, profileIsPremium]);

  useEffect(() => {
    const myEmail = currentUser?.email || (() => {
      try { return JSON.parse(localStorage.getItem('user') || '{}')?.email; } catch { return null; }
    })();

    if (!userId || !myEmail) return;

    const fetchUser = async () => {
      try {
        const res  = await fetch(`${BASE_URL}/user-by-id?id=${userId}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'User not found');

        if (data.user) {
          setProfileUser(data.user);

          if (data.user.email === myEmail) {
            setLoading(false);
            return;
          }

          const thisProfileIsPremium = (data.user.rating || 0) > 3 || data.user.isPremiumUser === true;

          // 1️⃣ Check connection status
          const connRes  = await fetch(
            `${BASE_URL}/connections/check?emailA=${encodeURIComponent(myEmail)}&emailB=${encodeURIComponent(data.user.email)}`
          );
          const connData = await connRes.json();
          const connected = connData.connected; // true when status === 'accepted'

          if (connected) setRequestSent(true);

          // 2️⃣ Check unlock status (always, regardless of premium)
          let unlocked = false;
          try {
            const unlockRes  = await fetch(
              `${BASE_URL}/unlock/check?email1=${encodeURIComponent(myEmail)}&email2=${encodeURIComponent(data.user.email)}`
            );
            const unlockData = await unlockRes.json();
            unlocked = unlockData.isUnlocked === true;
            setIsUnlocked(unlocked);
          } catch { /* ignore unlock check error */ }

          // 3️⃣ Also check if current user is premium (they get free access everywhere)
          const iAmPremium = currentUser?.isPremium || currentUser?.isPremiumUser;

          // 4️⃣ Decide if "Chat →" button should show
          if (connected) {
            if (!thisProfileIsPremium) {
              // Non-premium profile: connection accepted = can chat
              setRequestAccepted(true);
            } else if (unlocked || iAmPremium) {
              // Premium profile: only if unlocked OR I am premium
              setRequestAccepted(true);
            }
            // else: connected but premium and not unlocked → show upgrade options
          } else {
            // Not connected yet — check localStorage for sent requests
            const sent = JSON.parse(localStorage.getItem('sentRequests') || '[]');
            if (sent.includes(data.user.email)) setRequestSent(true);
          }

          // Emit profile visit
          const myData = JSON.parse(localStorage.getItem('user') || '{}');
          emit('profile_visited', {
            visitorName:      myData?.name || currentUser?.name || 'Someone',
            visitorAvatar:    myData?.avatar || currentUser?.avatar || null,
            visitedUserEmail: data.user.email,
          });
        }
      } catch (err) {
        console.error('UserProfile fetch error:', err);
        toast.error('Could not load profile');
      } finally {
        setLoading(false);
      }
    };

    const fetchReviews = async () => {
      try {
        const res  = await fetch(`${BASE_URL}/reviews/${userId}`);
        const data = await res.json();
        setReviews(data.success && data.reviews ? data.reviews : []);
      } catch { setReviews([]); }
    };

    const fetchEndorsements = async () => {
      try {
        const res  = await fetch(`${BASE_URL}/endorsements/${userId}`);
        const data = await res.json();
        if (data.endorsements) {
          const grouped = {};
          data.endorsements.forEach(e => {
            if (!grouped[e.skill]) grouped[e.skill] = [];
            grouped[e.skill].push(e.endorserId);
          });
          setEndorsements(grouped);
          setMyEndorsements(
            data.endorsements.filter(e => e.endorserId === myEmail).map(e => e.skill)
          );
        }
      } catch { }
    };

    fetchUser();
    fetchReviews();
    fetchEndorsements();
  }, [userId, currentUser?.email]);

  const skillsTheyTeachYouWant =
    profileUser?.skillsHave?.filter(s => currentUser?.skillsWant?.includes(s)) || [];
  const skillsYouTeachTheyWant =
    currentUser?.skillsHave?.filter(s => profileUser?.skillsWant?.includes(s)) || [];

  const handleRequestExchange = () => {
    const myEmail  = currentUser?.email;
    const myName   = currentUser?.name;
    const myAvatar = currentUser?.avatar || null;

    if (!myEmail) { toast.error('Please log in again'); return; }
    if (!profileUser?.email) { toast.error('Could not load profile data. Please refresh.'); return; }

    setRequestSent(true);

    const sent = JSON.parse(localStorage.getItem('sentRequests') || '[]');
    if (!sent.includes(profileUser.email)) {
      sent.push(profileUser.email);
      localStorage.setItem('sentRequests', JSON.stringify(sent));
    }

    emit('exchange_request', {
      fromName:   myName   || 'Someone',
      fromAvatar: myAvatar,
      fromEmail:  myEmail,
      toEmail:    profileUser.email,
    });

    toast.success(`Request sent to ${profileUser?.name?.split(' ')[0]}! ⚡`);
  };

  // ✅ Navigate to upgrade page when non-premium user tries to chat with premium user
  const handleUpgradeClick = () => {
    navigate(`/upgrade?userId=${profileUser._id}`);
  };

  const handleEndorseSkill = async (skill) => {
    const myEmail = currentUser?.email;
    if (!myEmail || myEndorsements.includes(skill)) return;
    try {
      const res = await fetch(`${BASE_URL}/endorsements`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endorserId: myEmail, endorseeId: userId, skill }),
      });
      if (res.ok) {
        setMyEndorsements(prev => [...prev, skill]);
        setEndorsements(prev => ({ ...prev, [skill]: [...(prev[skill] || []), myEmail] }));
        toast.success(`Endorsed ${skill}! 👍`);
      }
    } catch { toast.error('Failed to endorse'); }
  };

  const handleSubmitReview = async () => {
    if (!reviewForm.comment.trim()) { setReviewError('Please write a comment'); return; }
    setSubmittingReview(true);
    setReviewError('');
    try {
      const res = await fetch(`${BASE_URL}/reviews`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          reviewerName:   currentUser?.name,
          reviewerEmail:  currentUser?.email,
          reviewerAvatar: currentUser?.avatar,
          rating:  reviewForm.rating,
          comment: reviewForm.comment,
          skill:   reviewForm.skill || profileUser?.skillsHave?.[0] || '',
        }),
      });
      const data = await res.json();
      if (!res.ok) { setReviewError(data.message); return; }
      setReviews(prev => [data.review, ...prev]);
      setShowReviewForm(false);
      setReviewForm({ rating: 5, comment: '', skill: '' });
      toast.success('Review submitted! ⭐');
    } catch { setReviewError('Error submitting review'); }
    finally { setSubmittingReview(false); }
  };

  if (loading) return (
    <DashboardLayout>
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-brand-600 border-t-transparent rounded-full animate-spin" />
      </div>
    </DashboardLayout>
  );

  if (!profileUser) return (
    <DashboardLayout>
      <div className="flex items-center justify-center h-64 p-6 text-center">
        <div>
          <p className="text-slate-500 font-medium mb-3">User not found</p>
          <button onClick={() => navigate(-1)} className="btn-primary">Go Back</button>
        </div>
      </div>
    </DashboardLayout>
  );

  // ── Render action buttons based on state ──────────────────────────────────
  const renderActionButton = () => {
    if (canChat) {
      // Connected AND (not premium OR unlocked OR I'm premium) → show Chat button
      return (
        <button
          onClick={() => navigate(`/chat/${profileUser._id}`)}
          className="flex items-center gap-2 text-sm px-4 py-2 rounded-xl font-semibold bg-green-500 text-white hover:bg-green-600 transition-colors"
        >
          <Check size={15} /> Chat →
        </button>
      );
    }

    if (requestAccepted && profileIsPremium && !isUnlocked) {
      // Connected but premium profile not unlocked → show Upgrade button
      return (
        <button
          onClick={handleUpgradeClick}
          className="flex items-center gap-2 text-sm px-4 py-2 rounded-xl font-semibold bg-amber-500 text-white hover:bg-amber-600 transition-colors"
        >
          ⭐ Unlock to Chat (₹99)
        </button>
      );
    }

    // Not connected yet → show Request Exchange / Waiting
    return (
      <>
        <button disabled className="flex items-center gap-2 btn-secondary text-sm opacity-40 cursor-not-allowed">
          <MessageSquare size={15} /> Message
        </button>
        {requestSent ? (
          <span className="flex items-center gap-2 text-sm px-4 py-2 rounded-xl font-semibold bg-amber-100 text-amber-700 border border-amber-300">
            <Zap size={15} /> Waiting...
          </span>
        ) : (
          <button
            onClick={handleRequestExchange}
            className="flex items-center gap-2 text-sm px-4 py-2 rounded-xl font-semibold transition-all btn-primary"
          >
            <Zap size={15} /> Request Exchange
          </button>
        )}
      </>
    );
  };

  const renderSidebarButton = () => {
    if (canChat) {
      return (
        <button
          onClick={() => navigate(`/chat/${profileUser._id}`)}
          className="w-full py-2.5 rounded-xl font-semibold text-sm bg-green-400 text-white flex items-center justify-center gap-2 hover:bg-green-500 transition-colors"
        >
          <Check size={16} /> Go to Chat →
        </button>
      );
    }

    if (requestAccepted && profileIsPremium && !isUnlocked) {
      return (
        <button
          onClick={handleUpgradeClick}
          className="w-full py-2.5 rounded-xl font-semibold text-sm bg-amber-500 text-white flex items-center justify-center gap-2 hover:bg-amber-600 transition-colors"
        >
          ⭐ Unlock Profile (₹99)
        </button>
      );
    }

    return (
      <button
        onClick={requestSent ? undefined : handleRequestExchange}
        disabled={requestSent}
        className={`w-full py-2.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all ${
          requestSent ? 'bg-amber-200 text-amber-800 cursor-default' : 'bg-white text-brand-700 hover:bg-brand-50'
        }`}
      >
        {requestSent ? <><Zap size={16} /> Waiting...</> : <><Send size={16} /> Send Exchange Request</>}
      </button>
    );
  };

  return (
    <DashboardLayout>
      <div className="p-4 md:p-6 max-w-4xl mx-auto animate-fade-in">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-slate-500 hover:text-brand-600 mb-5 transition-colors text-sm font-medium"
        >
          <ArrowLeft size={18} /> Back
        </button>

        {/* Header Card */}
        <div className={`card overflow-hidden mb-6 transition-all ${profileIsPremium ? 'ring-2 ring-amber-400 shadow-amber-100 shadow-lg' : ''}`}>
          <div className="relative bg-gradient-to-r from-brand-700 to-teal-500" style={{ height: '64px' }}>
            {skillsTheyTeachYouWant.length > 0 && (
              <div className="absolute top-3 right-4 bg-white/20 backdrop-blur text-white px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5">
                <TrendingUp size={12} /> Great match!
              </div>
            )}
            {profileIsPremium && <PremiumBadge variant="banner" />}
          </div>

          <div className="px-6 pb-6" style={{ marginTop: '-2rem', position: 'relative', zIndex: 2 }}>
            <div className="flex items-end justify-between mb-4">
              <div className="relative">
                {profileUser.avatar ? (
                  <img
                    src={profileUser.avatar} alt={profileUser.name}
                    className={`w-16 h-16 rounded-xl border-4 border-white bg-brand-100 shadow-md object-cover ${profileIsPremium ? 'ring-2 ring-amber-400' : ''}`}
                  />
                ) : (
                  <div className={`w-16 h-16 rounded-xl border-4 border-white shadow-md flex items-center justify-center text-white font-bold text-2xl ${profileIsPremium ? 'bg-amber-400' : 'bg-brand-400'}`}>
                    {profileUser.name?.charAt(0) || '?'}
                  </div>
                )}
                {profileIsPremium && (
                  <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-amber-400 rounded-full flex items-center justify-center border-2 border-white">
                    <Star size={9} className="text-white" fill="currentColor" />
                  </div>
                )}
              </div>

              <div className="flex gap-2">
                {renderActionButton()}
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap mb-1">
              <h1 className="font-display font-bold text-2xl text-slate-900">{profileUser.name || profileUser.email}</h1>
              {profileIsPremium && <PremiumBadge variant="badge" />}
            </div>
            <p className="text-slate-400 text-sm">{profileUser.email}</p>

            {displayRating && (
              <div className="flex items-center gap-1.5 mt-2">
                <div className="flex items-center gap-0.5">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} size={14}
                      fill={i < Math.round(Number(displayRating)) ? 'currentColor' : 'none'}
                      className={i < Math.round(Number(displayRating)) ? 'text-amber-400' : 'text-slate-200'}
                    />
                  ))}
                </div>
                <span className="text-sm font-bold text-slate-700">{Number(displayRating).toFixed(1)}</span>
                {reviews.length > 0 && <span className="text-xs text-slate-400">({reviews.length} reviews)</span>}
                {profileIsPremium && <span className="text-xs text-amber-600 font-semibold ml-1">⭐ Top Rated</span>}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 mt-3 mb-3">
              <span className="flex items-center gap-1.5 bg-slate-100 px-3 py-1 rounded-full text-slate-600 text-xs capitalize">
                <Zap size={13} className="text-brand-500" /> {profileUser.level || 'Intermediate'}
              </span>
              <span className="flex items-center gap-1.5 bg-slate-100 px-3 py-1 rounded-full text-slate-600 text-xs capitalize">
                <Calendar size={13} className="text-brand-500" /> {profileUser.availability || 'Flexible'}
              </span>
              {profileIsPremium && <PremiumBadge variant="tag" />}
            </div>

            <p className="text-slate-600 leading-relaxed max-w-2xl">{profileUser.bio || 'No bio added yet.'}</p>

            {/* Premium lock notice for non-unlocked users */}
            {profileIsPremium && !isUnlocked && !canChat && requestSent && (
              <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-2">
                <div className="w-2 h-2 bg-amber-400 rounded-full animate-pulse flex-shrink-0" />
                <p className="text-sm text-amber-700 font-medium">
                  {requestAccepted
                    ? `Request accepted! Unlock ${profileUser.name?.split(' ')[0]}'s profile to start chatting.`
                    : `Request sent! Waiting for ${profileUser.name?.split(' ')[0]} to accept.`
                  }
                </p>
              </div>
            )}

            {requestSent && !requestAccepted && !profileIsPremium && (
              <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-2">
                <div className="w-2 h-2 bg-amber-400 rounded-full animate-pulse flex-shrink-0" />
                <p className="text-sm text-amber-700 font-medium">
                  Request sent! Waiting for {profileUser.name?.split(' ')[0]} to accept.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          <div className="md:col-span-2 space-y-5">

            <div className="card p-5">
              <h3 className="font-display font-bold text-slate-800 mb-3 flex items-center gap-2">
                <BookOpen size={16} className="text-brand-500" /> Skills They Teach
              </h3>
              <div className="flex flex-wrap gap-2">
                {profileUser.skillsHave?.length > 0 ? profileUser.skillsHave.map(s => (
                  <div key={s} className="flex items-center gap-1">
                    <span className={`tag-teal ${skillsTheyTeachYouWant.includes(s) ? 'ring-2 ring-brand-400 font-semibold' : ''}`}>
                      {s} {skillsTheyTeachYouWant.includes(s) && '⭐'}
                    </span>
                    <button onClick={() => handleEndorseSkill(s)}
                      className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium transition-all border ${
                        myEndorsements.includes(s)
                          ? 'bg-brand-100 text-brand-700 border-brand-200'
                          : 'bg-slate-50 text-slate-400 border-slate-200 hover:bg-brand-50 hover:text-brand-600'
                      }`}>
                      <ThumbsUp size={10} /> {endorsements[s]?.length || 0}
                    </button>
                  </div>
                )) : <span className="text-slate-400 text-sm">No skills listed</span>}
              </div>
            </div>

            <div className="card p-5">
              <h3 className="font-display font-bold text-slate-800 mb-3 flex items-center gap-2">
                <Zap size={16} className="text-amber-500" /> Skills They Want to Learn
              </h3>
              <div className="flex flex-wrap gap-2">
                {profileUser.skillsWant?.length > 0 ? profileUser.skillsWant.map(s => (
                  <span key={s} className={`tag-amber ${skillsYouTeachTheyWant.includes(s) ? 'ring-2 ring-amber-400 font-semibold' : ''}`}>
                    {s} {skillsYouTeachTheyWant.includes(s) && '⭐'}
                  </span>
                )) : <span className="text-slate-400 text-sm">No skills listed</span>}
              </div>
            </div>

            <div className="card p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display font-bold text-slate-800 flex items-center gap-2">
                  <Star size={16} className="text-amber-500" fill="currentColor" /> Reviews
                  {reviews.length > 0 && <span className="text-slate-400 font-normal text-sm">({reviews.length})</span>}
                </h3>
                {!showReviewForm && (
                  <button onClick={() => setShowReviewForm(true)} className="text-sm btn-secondary py-1.5 px-3">
                    + Write Review
                  </button>
                )}
              </div>

              {showReviewForm && (
                <div className="bg-slate-50 rounded-xl p-4 mb-4 border border-slate-200">
                  <div className="flex items-center gap-1 mb-3">
                    {[1,2,3,4,5].map(star => (
                      <button key={star} onClick={() => setReviewForm(p => ({ ...p, rating: star }))}>
                        <Star size={24} fill={star <= reviewForm.rating ? 'currentColor' : 'none'}
                          className={star <= reviewForm.rating ? 'text-amber-400' : 'text-slate-300'} />
                      </button>
                    ))}
                  </div>
                  <select value={reviewForm.skill} onChange={e => setReviewForm(p => ({ ...p, skill: e.target.value }))} className="input-field text-sm mb-3">
                    <option value="">Select skill (optional)...</option>
                    {profileUser.skillsHave?.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <textarea value={reviewForm.comment} onChange={e => setReviewForm(p => ({ ...p, comment: e.target.value }))}
                    rows={3} className="input-field text-sm resize-none mb-3" placeholder="Share your experience..." />
                  {reviewError && <p className="text-red-500 text-xs mb-2">{reviewError}</p>}
                  <div className="flex gap-2">
                    <button onClick={() => setShowReviewForm(false)} className="btn-secondary text-sm flex-1 py-2">Cancel</button>
                    <button onClick={handleSubmitReview} disabled={submittingReview}
                      className="btn-primary text-sm flex-1 py-2 flex items-center justify-center gap-2">
                      {submittingReview
                        ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        : <><Send size={14} /> Submit</>}
                    </button>
                  </div>
                </div>
              )}

              {reviews.length === 0 ? (
                <div className="text-center py-8 text-slate-400">
                  <Star size={32} className="mx-auto mb-2 opacity-30" />
                  <p className="text-sm font-medium">No reviews yet</p>
                  <p className="text-xs mt-1">Be the first to review this user!</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {reviews.map((r, i) => (
                    <div key={i} className="flex gap-3 pb-4 border-b border-slate-100 last:border-0 last:pb-0">
                      {r.reviewerAvatar
                        ? <img src={r.reviewerAvatar} alt={r.reviewerName} className="w-10 h-10 rounded-full flex-shrink-0 object-cover" />
                        : <div className="w-10 h-10 rounded-full bg-brand-400 flex items-center justify-center text-white text-sm font-bold flex-shrink-0">{r.reviewerName?.charAt(0) || '?'}</div>
                      }
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-semibold text-sm text-slate-800">{r.reviewerName}</span>
                          <div className="flex items-center gap-0.5">
                            {[...Array(5)].map((_, j) => (
                              <Star key={j} size={12} fill={j < r.rating ? 'currentColor' : 'none'}
                                className={j < r.rating ? 'text-amber-400' : 'text-slate-200'} />
                            ))}
                          </div>
                        </div>
                        <p className="text-sm text-slate-600">{r.comment}</p>
                        {r.skill && (
                          <p className="text-xs text-slate-400 mt-1.5 inline-block bg-slate-100 px-2 py-1 rounded">
                            Skill: <span className="font-semibold">{r.skill}</span>
                          </p>
                        )}
                        <p className="text-xs text-slate-400 mt-2">
                          {new Date(r.createdAt).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' })}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div className="card p-5 bg-brand-600 border-brand-600">
              <p className="font-display font-bold text-white text-sm mb-1">💬 Ready to Chat?</p>
              <p className="text-white/80 text-xs mb-4">
                {profileIsPremium && !isUnlocked && !canChat
                  ? 'Unlock this premium profile to chat!'
                  : 'Start exchanging skills now!'}
              </p>
              {renderSidebarButton()}
            </div>

            {displayRating && (
              <div className={`card p-5 ${profileIsPremium ? 'border-amber-200 bg-amber-50/40' : ''}`}>
                <h3 className="font-display font-bold text-slate-800 text-sm mb-3">Rating</h3>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-3xl font-bold text-slate-800">{Number(displayRating).toFixed(1)}</span>
                  <div className="flex gap-0.5">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} size={14}
                        fill={i < Math.round(Number(displayRating)) ? 'currentColor' : 'none'}
                        className={i < Math.round(Number(displayRating)) ? 'text-amber-400' : 'text-slate-200'} />
                    ))}
                  </div>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2">
                  <div className="h-2 rounded-full bg-brand-400" style={{ width: `${(Number(displayRating) / 5) * 100}%` }} />
                </div>
              </div>
            )}

            <div className="card p-5">
              <h3 className="font-display font-bold text-slate-800 text-sm mb-3">Skill Match</h3>
              <div className="space-y-2.5">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-500">They can teach you</span>
                  <span className="text-xs font-bold text-brand-600">{skillsTheyTeachYouWant.length} skills</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-500">You can teach them</span>
                  <span className="text-xs font-bold text-amber-600">{skillsYouTeachTheyWant.length} skills</span>
                </div>
                {skillsTheyTeachYouWant.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {skillsTheyTeachYouWant.map(s => (
                      <span key={s} className="text-xs bg-brand-50 text-brand-600 px-2 py-0.5 rounded-full">{s}</span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="card p-5">
              <h3 className="font-display font-bold text-slate-800 text-sm mb-3">Details</h3>
              <div className="space-y-2">
                {[
                  { label: 'Experience', value: profileUser.experience || 'Beginner' },
                  { label: 'Level',      value: profileUser.level      || 'Intermediate' },
                  { label: 'Availability', value: profileUser.availability || 'Flexible' },
                ].map(({ label, value }) => (
                  <div key={label} className="flex justify-between py-1.5 border-b border-slate-50 last:border-0">
                    <span className="text-xs text-slate-400">{label}</span>
                    <span className="text-xs font-semibold text-slate-700 capitalize">{value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
