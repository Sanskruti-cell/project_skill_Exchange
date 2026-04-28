import React, { useEffect, useState } from "react";
import { useNavigate } from 'react-router-dom';
import { Star, Edit3, MapPin, Calendar, BookOpen, Zap, Award, Camera, X, Check, Trophy, Plus } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { useAuth } from '../services/AuthContext';
import { allSkills } from '../data/dummyData';
import { BASE_URL } from "../services/api";
import { useToast } from '../components/Toast';
import { SkeletonProfile } from '../components/Skeleton';

const presetAvatars = [
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Felix',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Aneka',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Priya',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Rahul',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Sara',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=John',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Mia',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Alex',
];


function Confetti({ show }) {
  if (!show) return null;
  return (
    <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
      {[...Array(50)].map((_, i) => (
        <div key={i} style={{
          position: 'absolute',
          left: `${Math.random() * 100}%`,
          top: '-10px',
          width: `${6 + Math.random() * 8}px`,
          height: `${6 + Math.random() * 8}px`,
          backgroundColor: ['#0d9488','#f59e0b','#8b5cf6','#ef4444','#3b82f6'][i % 5],
          borderRadius: Math.random() > 0.5 ? '50%' : '2px',
          animation: `confettiFall ${0.8 + Math.random() * 0.8}s ${Math.random() * 0.5}s ease-in forwards`,
        }} />
      ))}
      <style>{`@keyframes confettiFall { to { transform: translateY(100vh) rotate(720deg); opacity: 0; } }`}</style>
    </div>
  );
}

// ─── Profile Completion Bar ──────────────────────────────
function ProfileCompletionBar({ user, skillsKnow, skillsLearn, reviews }) {
  const checks = [
    { label: 'Name added', done: !!user?.name },
    { label: 'Bio written', done: !!user?.bio && user.bio.length > 10 },
    { label: 'Avatar set', done: !!user?.avatar },
    { label: 'Skills to teach', done: skillsKnow.length > 0 },
    { label: 'Skills to learn', done: skillsLearn.length > 0 },
    { label: 'First review', done: reviews.length > 0 },
  ];
  const done = checks.filter(c => c.done).length;
  const pct = Math.round((done / checks.length) * 100);
  const color = pct < 40 ? 'bg-red-400' : pct < 70 ? 'bg-amber-400' : pct < 100 ? 'bg-brand-500' : 'bg-green-500';

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between mb-2">
        <h3 className="font-display font-bold text-slate-800 text-sm flex items-center gap-2">
          <Trophy size={15} className="text-amber-500" /> Profile Strength
        </h3>
        <span className={`text-sm font-bold ${pct === 100 ? 'text-green-600' : 'text-brand-600'}`}>{pct}%</span>
      </div>
      <div className="w-full bg-slate-100 rounded-full h-2.5 mb-3 overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-700 ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <div className="space-y-1.5">
        {checks.map(c => (
          <div key={c.label} className="flex items-center gap-2 text-xs">
            <div className={`w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 ${c.done ? 'bg-green-100' : 'bg-slate-100'}`}>
              {c.done ? <Check size={10} className="text-green-600" /> : <div className="w-1.5 h-1.5 rounded-full bg-slate-300" />}
            </div>
            <span className={c.done ? 'text-slate-400 line-through' : 'text-slate-600'}>{c.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Achievements Tab (Manual) ──────────────────────────
function AchievementsTab({ userId, userEmail }) {
  const [achievements, setAchievements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ title: '', description: '', date: '', emoji: '🏆' });
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  const emojiOptions = ['🏆','🎓','⭐','🚀','💡','🎯','🔥','💪','🌟','🎖️','🥇','📚','✅','🤝','⚡'];

  useEffect(() => {
    if (!userId) return;
    const fetch_ = async () => {
      try {
        const res = await fetch(`${BASE_URL}/achievements/${userId}`);
        const data = await res.json();
        setAchievements(data.achievements || []);
      } catch { /* silent */ }
      finally { setLoading(false); }
    };
    fetch_();
  }, [userId]);

  const handleSave = async () => {
    if (!form.title.trim()) { toast.error('Title is required'); return; }
    setSaving(true);
    try {
      const res = await fetch(`${BASE_URL}/achievements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userEmail, ...form }),
      });
      const data = await res.json();
      setAchievements(data.achievements || []);
      setShowForm(false);
      setForm({ title: '', description: '', date: '', emoji: '🏆' });
      toast.success('Achievement added! 🏆');
    } catch { toast.error('Failed to save'); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this achievement?')) return;
    try {
      const res = await fetch(`${BASE_URL}/achievements/${id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userEmail }),
      });
      const data = await res.json();
      setAchievements(data.achievements || []);
      toast.success('Achievement deleted');
    } catch { toast.error('Failed to delete'); }
  };

  if (loading) return <div className="py-10 text-center"><div className="w-6 h-6 border-2 border-brand-600 border-t-transparent rounded-full animate-spin mx-auto" /></div>;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display font-bold text-slate-800 text-lg">My Achievements</h2>
          <p className="text-slate-400 text-sm mt-0.5">Showcase your certifications, awards, and milestones</p>
        </div>
        <button onClick={() => { setShowForm(true); setForm({ title: '', description: '', date: '', emoji: '🏆' }); }}
          className="btn-primary flex items-center gap-2 text-sm py-2">
          <Plus size={16} /> Add Achievement
        </button>
      </div>

      {/* Add form */}
      {showForm && (
        <div className="card p-5 border-brand-200 bg-brand-50/30" style={{ animation: 'slideUp 0.2s ease-out' }}>
          <h3 className="font-display font-bold text-slate-800 text-sm mb-4">New Achievement</h3>

          {/* Emoji picker */}
          <div className="mb-4">
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 block">Icon</label>
            <div className="flex flex-wrap gap-2">
              {emojiOptions.map(e => (
                <button key={e} onClick={() => setForm(p => ({...p, emoji: e}))}
                  className={`w-9 h-9 rounded-xl text-lg flex items-center justify-center transition-all ${
                    form.emoji === e ? 'bg-brand-600 shadow-md scale-110' : 'bg-white border border-slate-200 hover:border-brand-300'
                  }`}>
                  {e}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1 block">Title *</label>
              <input value={form.title} onChange={e => setForm(p => ({...p, title: e.target.value}))}
                className="input-field" placeholder="e.g. AWS Certified Developer, React Expert..." />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1 block">Description</label>
              <textarea value={form.description} onChange={e => setForm(p => ({...p, description: e.target.value}))}
                rows={2} className="input-field resize-none"
                placeholder="Brief description of what you achieved..." />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1 block">Date / Period</label>
              <input value={form.date} onChange={e => setForm(p => ({...p, date: e.target.value}))}
                className="input-field" placeholder="e.g. March 2024, 2023–2024..." />
            </div>
          </div>

          <div className="flex gap-2 mt-4">
            <button onClick={() => setShowForm(false)} className="btn-secondary flex-1 py-2 text-sm">Cancel</button>
            <button onClick={handleSave} disabled={saving}
              className="btn-primary flex-1 py-2 text-sm flex items-center justify-center gap-2">
              {saving ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <><Check size={14} /> Save</>}
            </button>
          </div>
        </div>
      )}

      {/* Achievements list */}
      {achievements.length === 0 && !showForm ? (
        <div className="card p-10 text-center">
          <div className="text-5xl mb-3">🏆</div>
          <h3 className="font-display font-bold text-slate-700 mb-1">No achievements yet</h3>
          <p className="text-slate-400 text-sm mb-4">Add your certifications, awards, courses completed, and milestones!</p>
          <button onClick={() => setShowForm(true)} className="btn-primary inline-flex items-center gap-2 text-sm">
            <Plus size={16} /> Add Your First Achievement
          </button>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {achievements.map((a, i) => (
            <div key={a._id} className="card p-5 flex items-start gap-4 group hover:border-brand-200 transition-all"
              style={{ animation: `fadeIn 0.3s ease-out ${i * 0.07}s both` }}>
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-brand-100 to-brand-200 flex items-center justify-center text-2xl flex-shrink-0">
                {a.emoji || '🏆'}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-display font-bold text-slate-800 text-sm">{a.title}</p>
                  <button onClick={() => handleDelete(a._id)}
                    className="opacity-0 group-hover:opacity-100 transition-opacity text-slate-300 hover:text-red-500 flex-shrink-0">
                    <X size={14} />
                  </button>
                </div>
                {a.description && <p className="text-xs text-slate-500 mt-0.5 leading-snug">{a.description}</p>}
                {a.date && (
                  <span className="inline-flex items-center mt-2 px-2 py-0.5 bg-slate-100 text-slate-500 text-xs rounded-full">
                    📅 {a.date}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Skill Tag ───────────────────────────────────────────
function SkillTag({ skill, onRemove, color = 'teal', delay = 0 }) {
  return (
    <span className={`${color === 'teal' ? 'tag-teal' : 'tag-amber'} group relative`}
      style={{ animation: `fadeIn 0.3s ease-out ${delay}s both` }}>
      {skill}
      {onRemove && (
        <button onClick={() => onRemove(skill)} className="ml-1 opacity-0 group-hover:opacity-100 transition-opacity hover:text-red-500">
          <X size={11} />
        </button>
      )}
    </span>
  );
}

// ─── Main Profile ────────────────────────────────────────
export default function Profile() {
  const { user, updateUser } = useAuth();
  const [backendUser, setBackendUser] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loadingUser, setLoadingUser] = useState(true);
  const [activeTab, setActiveTab] = useState('profile'); // profile | achievements
  const navigate = useNavigate();
  const toast = useToast();

  const [editing, setEditing] = useState(false);
  const [showAvatarMenu, setShowAvatarMenu] = useState(false);
  const [avatar, setAvatar] = useState(user?.avatar || null);
  const [showConfetti, setShowConfetti] = useState(false);
  const [form, setForm] = useState({
    name: user?.name || '', bio: user?.bio || '',
    level: user?.level || 'Intermediate',
    availability: user?.availability || 'Flexible',
    learningMethod: user?.learningMethod || 'Online',
  });
  const [skillsKnow, setSkillsKnow] = useState(user?.skillsHave || []);
  const [skillsLearn, setSkillsLearn] = useState(user?.skillsWant || []);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const userData = JSON.parse(localStorage.getItem("user"));
        const email = userData?.email;
        const res = await fetch(`${BASE_URL}/user?email=${email}`);
        const data = await res.json();
        setBackendUser(data.user);
        if (data.user?.skillsHave) setSkillsKnow(data.user.skillsHave);
        if (data.user?.skillsWant) setSkillsLearn(data.user.skillsWant);
        if (data.user?.avatar) setAvatar(data.user.avatar);
        setForm({
          name: data.user?.name || '',
          bio: data.user?.bio || '',
          level: data.user?.level || 'Intermediate',
          availability: data.user?.availability || 'Flexible',
          learningMethod: data.user?.learningMethod || 'Online',
        });
        if (data.user?._id) {
          const revRes = await fetch(`${BASE_URL}/reviews/${data.user._id}`);
          const revData = await revRes.json();
          if (revData.reviews) setReviews(revData.reviews);
        }
      } catch { toast.error('Failed to load profile'); }
      finally { setLoadingUser(false); }
    };
    fetchUser();
  }, []);

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setAvatar(reader.result);
      updateUser({ avatar: reader.result });
      setShowAvatarMenu(false);
      toast.success('Avatar updated!');
    };
    reader.readAsDataURL(file);
  };

  const handleSelectAvatar = (url) => {
    setAvatar(url);
    updateUser({ avatar: url });
    setShowAvatarMenu(false);
    toast.success('Avatar updated!');
  };

  const handleSave = async () => {
    try {
      const userData = JSON.parse(localStorage.getItem("user"));
      const res = await fetch(`${BASE_URL}/update-profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: userData?.email,
          name: form.name, bio: form.bio,
          level: form.level, availability: form.availability,
          learningMethod: form.learningMethod,
          skillsHave: skillsKnow, skillsWant: skillsLearn,
        }),
      });
      const data = await res.json();
      updateUser(data.user);
      setBackendUser(data.user);
      setSaved(true);
      toast.success('Profile saved! 🎉');
      if (skillsKnow.length >= 2 && form.bio?.length > 10) {
        setShowConfetti(true);
        setTimeout(() => setShowConfetti(false), 2500);
      }
      setTimeout(() => { setSaved(false); setEditing(false); }, 1500);
    } catch { toast.error('Failed to save profile'); }
  };

  const avgRating = reviews.length > 0
    ? (reviews.reduce((a, r) => a + r.rating, 0) / reviews.length).toFixed(1)
    : null;

  if (loadingUser) return (
    <DashboardLayout title="My Profile">
      <div className="p-6 max-w-4xl mx-auto"><SkeletonProfile /></div>
    </DashboardLayout>
  );

  return (
    <DashboardLayout title="My Profile">
      <Confetti show={showConfetti} />
      <div className="p-4 md:p-6 max-w-4xl mx-auto space-y-6 animate-fade-in">

        {/* Cover + Avatar + Name */}
        <div className="card overflow-hidden">
          <div className="h-32 bg-gradient-to-r from-brand-600 to-brand-400 relative">
            <div className="absolute inset-0 opacity-20">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="absolute rounded-full bg-white"
                  style={{ width: `${60 + i*30}px`, height: `${60 + i*30}px`, top: `${i*10-10}%`, right: `${i*8}%`, opacity: 0.3 }} />
              ))}
            </div>
          </div>

          <div className="px-6 pb-6">
            <div className="flex items-end gap-4 -mt-10 mb-4">
              {/* Avatar */}
              <div className="relative group">
                <input type="file" id="avatarUpload" accept="image/*" className="hidden" onChange={handleImageUpload} />
                {avatar
                  ? <img src={avatar} alt={user?.name} className="w-20 h-20 rounded-2xl border-4 border-white bg-brand-100 shadow-md object-cover" />
                  : <div className="w-20 h-20 rounded-2xl border-4 border-white bg-brand-400 shadow-md flex items-center justify-center text-white font-bold text-3xl">{backendUser?.name?.charAt(0) || '?'}</div>
                }
                <button type="button" onClick={() => setShowAvatarMenu(!showAvatarMenu)}
                  className="absolute inset-0 rounded-2xl bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer">
                  <Camera size={18} className="text-white" />
                </button>
                {showAvatarMenu && (
                  <div className="absolute top-24 left-0 z-50 bg-white rounded-2xl shadow-xl border border-slate-100 p-4 w-72">
                    <p className="font-semibold text-slate-700 text-sm mb-3">Choose your avatar</p>
                    <button onClick={() => document.getElementById('avatarUpload').click()}
                      className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-brand-50 transition-colors mb-3 border border-dashed border-brand-300 text-brand-600">
                      <Camera size={18} /><span className="text-sm font-medium">Upload from gallery</span>
                    </button>
                    <p className="text-xs text-slate-400 font-medium mb-2">Or pick a preset</p>
                    <div className="grid grid-cols-4 gap-2">
                      {presetAvatars.map((url, i) => (
                        <button key={i} onClick={() => handleSelectAvatar(url)}
                          className={`rounded-xl overflow-hidden border-2 transition-all hover:scale-105 ${avatar === url ? 'border-brand-500' : 'border-transparent'}`}>
                          <img src={url} alt="" className="w-full h-full" />
                        </button>
                      ))}
                    </div>
                    <button onClick={() => setShowAvatarMenu(false)} className="mt-3 w-full text-xs text-slate-400 hover:text-slate-600">Cancel</button>
                  </div>
                )}
              </div>

              <div className="flex-1 pt-10">
                {!editing ? (
                  <div className="flex items-start justify-between">
                    <div>
                      <h2 className="font-display font-bold text-2xl text-slate-900">{backendUser?.name || user?.name}</h2>
                      <p className="text-slate-500 text-sm">{backendUser?.email || user?.email}</p>
                    </div>
                    <button onClick={() => setEditing(true)} className="flex items-center gap-2 btn-secondary text-sm">
                      <Edit3 size={15} /> Edit Profile
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between">
                    <input value={form.name} onChange={e => setForm({...form, name: e.target.value})}
                      className="input-field text-lg font-bold max-w-xs" />
                    <div className="flex gap-2">
                      <button onClick={() => setEditing(false)} className="btn-secondary text-sm">Cancel</button>
                      <button onClick={handleSave} className="btn-primary text-sm flex items-center gap-1.5">
                        {saved ? <><Check size={14} /> Saved!</> : 'Save Changes'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-sm text-slate-500 mb-4">
              <span className="flex items-center gap-1.5"><Zap size={14} className="text-brand-500" />{backendUser?.level || 'Intermediate'}</span>
              <span className="flex items-center gap-1.5"><Calendar size={14} className="text-brand-500" />{backendUser?.availability || 'Flexible'}</span>
              <span className="flex items-center gap-1.5"><MapPin size={14} className="text-brand-500" />{backendUser?.learningMethod || 'Online'}</span>
              {avgRating
                ? <span className="flex items-center gap-1.5 text-amber-500 font-semibold"><Star size={14} fill="currentColor" />{avgRating} ({reviews.length} reviews)</span>
                : <span className="text-slate-400 text-sm">No reviews yet</span>
              }
              <span className="flex items-center gap-1.5 text-brand-600 font-semibold"><Award size={14} />{backendUser?.exchangeCount || 0} exchanges</span>
            </div>

            {!editing
              ? <p className="text-slate-600 text-sm leading-relaxed max-w-2xl">{backendUser?.bio || 'No bio yet. Click Edit Profile to add one!'}</p>
              : <textarea value={form.bio} onChange={e => setForm({...form, bio: e.target.value})} rows={2}
                  className="input-field text-sm resize-none max-w-2xl" placeholder="Write a short bio..." />
            }
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 border-b border-slate-200">
          {[
            { key: 'profile', label: '👤 Profile' },
            { key: 'achievements', label: '🏆 Achievements' },
          ].map(tab => (
            <button key={tab.key} onClick={() => setActiveTab(tab.key)}
              className={`px-5 py-2.5 text-sm font-semibold border-b-2 transition-all -mb-px ${
                activeTab === tab.key
                  ? 'border-brand-600 text-brand-700'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}>
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        {activeTab === 'achievements' ? (
          <AchievementsTab
            userId={backendUser?._id}
            userEmail={backendUser?.email || user?.email}
          />
        ) : (
          <div className="grid md:grid-cols-3 gap-6">
            <div className="md:col-span-2 space-y-4">
              {/* Skills I Teach */}
              <div className="card p-5">
                <h3 className="font-display font-bold text-slate-800 flex items-center gap-2 mb-4">
                  <BookOpen size={16} className="text-brand-500" /> Skills I Teach
                </h3>
                <div className="flex flex-wrap gap-2">
                  {skillsKnow.map((s, i) => (
                    <SkillTag key={s} skill={s} delay={i * 0.05} color="teal"
                      onRemove={editing ? (sk) => setSkillsKnow(p => p.filter(x => x !== sk)) : null} />
                  ))}
                  {skillsKnow.length === 0 && <span className="text-slate-400 text-sm">No skills added yet</span>}
                  {editing && (
                    <select onChange={e => { if (e.target.value && !skillsKnow.includes(e.target.value)) { setSkillsKnow(p => [...p, e.target.value]); toast.info(`Added ${e.target.value}`); } e.target.value = ''; }}
                      className="text-xs px-2 py-1.5 rounded-full border border-dashed border-brand-300 text-brand-600 bg-brand-50 cursor-pointer">
                      <option value="">+ Add skill</option>
                      {allSkills.filter(s => !skillsKnow.includes(s)).map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  )}
                </div>
              </div>

              {/* Skills I'm Learning */}
              <div className="card p-5">
                <h3 className="font-display font-bold text-slate-800 flex items-center gap-2 mb-4">
                  <Zap size={16} className="text-amber-500" /> Skills I'm Learning
                </h3>
                <div className="flex flex-wrap gap-2">
                  {skillsLearn.map((s, i) => (
                    <SkillTag key={s} skill={s} delay={i * 0.05} color="amber"
                      onRemove={editing ? (sk) => setSkillsLearn(p => p.filter(x => x !== sk)) : null} />
                  ))}
                  {skillsLearn.length === 0 && <span className="text-slate-400 text-sm">No skills added yet</span>}
                  {editing && (
                    <select onChange={e => { if (e.target.value && !skillsLearn.includes(e.target.value)) { setSkillsLearn(p => [...p, e.target.value]); toast.info(`Added ${e.target.value}`); } e.target.value = ''; }}
                      className="text-xs px-2 py-1.5 rounded-full border border-dashed border-amber-300 text-amber-600 bg-amber-50 cursor-pointer">
                      <option value="">+ Add skill</option>
                      {allSkills.filter(s => !skillsLearn.includes(s)).map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  )}
                </div>
              </div>

              {/* Reviews */}
              <div className="card p-5">
                <h3 className="font-display font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <Star size={16} className="text-amber-500" fill="currentColor" /> Reviews
                  {reviews.length > 0 && <span className="text-slate-400 font-normal text-sm">({reviews.length})</span>}
                </h3>
                {reviews.length === 0 ? (
                  <div className="text-center py-6 text-slate-400">
                    <Star size={28} className="mx-auto mb-2 opacity-30" />
                    <p className="text-sm">No reviews yet</p>
                    <p className="text-xs mt-1">Complete skill exchanges to get reviews!</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {reviews.map((r, i) => (
                      <div key={i} className="flex gap-3 pb-4 border-b border-slate-100 last:border-0 last:pb-0"
                        style={{ animation: `fadeIn 0.3s ease-out ${i * 0.08}s both` }}>
                        {r.reviewerAvatar
                          ? <img src={r.reviewerAvatar} alt={r.reviewerName} className="w-9 h-9 rounded-full flex-shrink-0" />
                          : <div className="w-9 h-9 rounded-full bg-brand-400 flex items-center justify-center text-white text-sm font-bold flex-shrink-0">{r.reviewerName?.charAt(0) || '?'}</div>
                        }
                        <div className="flex-1">
                          <div className="flex items-center justify-between mb-1">
                            <div>
                              <span className="font-semibold text-sm text-slate-800">{r.reviewerName || 'Anonymous'}</span>
                              {r.skill && <span className="text-xs text-slate-400 ml-2">· taught {r.skill}</span>}
                            </div>
                            <div className="flex items-center gap-0.5">
                              {[...Array(5)].map((_, j) => <Star key={j} size={11} fill={j < r.rating ? 'currentColor' : 'none'} className="text-amber-400" />)}
                            </div>
                          </div>
                          <p className="text-sm text-slate-600">{r.comment}</p>
                          <p className="text-xs text-slate-400 mt-1">{new Date(r.createdAt).toLocaleDateString()}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Sidebar */}
            <div className="space-y-4">
              <ProfileCompletionBar user={backendUser} skillsKnow={skillsKnow} skillsLearn={skillsLearn} reviews={reviews} />

              {editing ? (
                <div className="card p-5 space-y-4">
                  <h3 className="font-display font-bold text-slate-800 text-sm">Preferences</h3>
                  {[
                    { label: 'Level', key: 'level', opts: ['Beginner', 'Intermediate', 'Advanced'] },
                    { label: 'Availability', key: 'availability', opts: ['Weekdays', 'Weekends', 'Flexible'] },
                    { label: 'Learning Method', key: 'learningMethod', opts: ['Online', 'Offline', 'Both'] },
                  ].map(({ label, key, opts }) => (
                    <div key={key}>
                      <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{label}</label>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {opts.map(opt => (
                          <button key={opt} onClick={() => setForm({...form, [key]: opt})}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${form[key] === opt ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                            {opt}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="card p-5 space-y-3">
                  <h3 className="font-display font-bold text-slate-800 text-sm">Profile Details</h3>
                  {[
                    { label: 'Level', value: backendUser?.level || 'Intermediate' },
                    { label: 'Availability', value: backendUser?.availability || 'Flexible' },
                    { label: 'Learning', value: backendUser?.learningMethod || 'Online' },
                    { label: 'Experience', value: backendUser?.experience || 'intermediate' },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex justify-between items-center py-2 border-b border-slate-50 last:border-0">
                      <span className="text-xs text-slate-500 font-medium">{label}</span>
                      <span className="text-sm font-semibold text-slate-700 capitalize">{value}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="card p-5">
                <h3 className="font-display font-bold text-slate-800 text-sm mb-3">Activity</h3>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: 'Exchanges', value: backendUser?.exchangeCount || 0 },
                    { label: 'Reviews', value: reviews.length },
                    { label: 'Skills', value: skillsKnow.length + skillsLearn.length },
                    { label: 'Rating', value: avgRating ? `${avgRating}⭐` : 'N/A' },
                  ].map(({ label, value }) => (
                    <div key={label} className="text-center p-3 bg-slate-50 rounded-xl">
                      <p className="font-display font-bold text-xl text-brand-700">{value}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{label}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
