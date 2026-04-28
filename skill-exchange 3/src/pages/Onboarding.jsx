import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Zap, Sparkles, Check } from 'lucide-react';
import { useAuth } from '../services/AuthContext';
import { BASE_URL } from '../services/api';

const allSkills = [
  "Python", "JavaScript", "React", "Node.js", "Figma", "UI/UX Design",
  "Machine Learning", "Data Science", "Java", "C++", "DevOps", "Docker",
  "MongoDB", "SQL", "GraphQL", "Flutter", "Swift", "Kotlin", "Photography",
  "Video Editing", "Content Writing", "Public Speaking", "Excel", "Photoshop"
];

export default function Onboarding() {
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [step, setStep] = useState(1);

  const [skillsHave, setSkillsHave] = useState([]);
  const [skillsWant, setSkillsWant] = useState([]);
  const [level, setLevel] = useState('');

  const toggleSkill = (skill, list, setList) => {
    if (list.includes(skill)) {
      setList(list.filter(s => s !== skill));
    } else {
      setList([...list, skill]);
    }
  };

  const handleComplete = async () => {
    if (!level) {
      alert("Please select your experience level");
      return;
    }
    if (skillsHave.length === 0) {
      alert("Please select at least one skill you can teach");
      return;
    }
    if (skillsWant.length === 0) {
      alert("Please select at least one skill you want to learn");
      return;
    }

    setSaving(true);

    try {
      const savedUser = localStorage.getItem("user");
      if (!savedUser) {
        alert("User not found. Please login again.");
        setSaving(false);
        navigate('/login');
        return;
      }

      const userData = JSON.parse(savedUser);
      const email = userData?.email;

      if (!email) {
        alert("Email not found. Please login again.");
        setSaving(false);
        navigate('/login');
        return;
      }

      const res = await fetch(`${BASE_URL}/onboarding`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          email, 
          skillsHave, 
          skillsWant, 
          level,
          bio: ''
        })
      });

      const data = await res.json();

      if (!res.ok) {
        alert("Error: " + (data.message || 'Failed to save'));
        setSaving(false);
        return;
      }

      if (!data.success) {
        alert("Error: " + (data.message || 'Failed to save onboarding'));
        setSaving(false);
        return;
      }

      const updatedUser = {
        ...userData,
        skillsHave,
        skillsWant,
        level,
        onboardingCompleted: true,
        isNewUser: false
      };
      localStorage.setItem('user', JSON.stringify(updatedUser));

      if (updateUser) {
        updateUser(updatedUser);
      }

      setSaving(false);
      setDone(true);
      setTimeout(() => {
        navigate('/home');
      }, 1600);

    } catch (err) {
      console.error("Onboarding error:", err);
      setSaving(false);
      alert("Server error: " + err.message);
    }
  };

  if (done) {
    return (
      <div className="min-h-screen mesh-bg flex items-center justify-center p-6">
        <div className="text-center animate-slide-up">
          <div className="w-24 h-24 bg-white/10 rounded-full flex items-center justify-center mx-auto mb-6 ring-4 ring-white/20">
            <Sparkles size={40} className="text-brand-300" />
          </div>
          <h2 className="font-display text-3xl font-bold text-white mb-2">You're all set! 🎉</h2>
          <p className="text-brand-200/80 text-base mb-2">Finding your best skill matches...</p>
          <div className="flex justify-center gap-1.5 mt-4">
            {[0, 150, 300].map((delay) => (
              <div key={delay} className="w-2.5 h-2.5 bg-brand-400 rounded-full animate-bounce"
                style={{ animationDelay: `${delay}ms` }} />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <div className="hidden lg:flex lg:w-5/12 mesh-bg flex-col justify-between p-12 relative overflow-hidden">
        <div className="relative z-10 flex items-center gap-2.5">
          <div className="w-9 h-9 bg-brand-400 rounded-xl flex items-center justify-center">
            <Zap size={20} className="text-white" />
          </div>
          <span className="font-display font-bold text-xl text-white tracking-tight">Train The Buddy</span>
        </div>
        <div className="relative z-10 space-y-6">
          <div>
            <h1 className="font-display text-3xl font-bold text-white leading-snug mb-3">
              Let's personalise<br />
              <span className="text-brand-300">your experience</span>
            </h1>
            <p className="text-brand-100/70 text-base leading-relaxed">
              Answer 3 quick questions so we can find perfect skill swap matches for you.
            </p>
          </div>
          <div className="space-y-3">
            {[
              { emoji: '🎯', text: 'Matches ranked by skill overlap' },
              { emoji: '📅', text: 'Sessions scheduled around your availability' },
              { emoji: '🤖', text: 'AI recommends your next learning path' },
              { emoji: '💬', text: 'Connect instantly with matched learners' },
            ].map(item => (
              <div key={item.text} className="flex items-center gap-3">
                <span className="text-xl">{item.emoji}</span>
                <span className="text-brand-100/80 text-sm">{item.text}</span>
              </div>
            ))}
          </div>
          {user?.name && (
            <div className="glass rounded-xl p-4">
              <p className="text-white/90 text-sm">
                👋 Welcome, <span className="font-semibold">{user.name.split(' ')[0]}</span>! This takes less than 2 minutes.
              </p>
            </div>
          )}
        </div>
        <p className="text-brand-200/40 text-sm relative z-10">You can update these anytime in your profile.</p>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-lg">

          <div className="flex items-center gap-2 mb-6">
            {[1, 2, 3].map(s => (
              <div key={s} className={`h-2 flex-1 rounded-full transition-all ${s <= step ? 'bg-brand-600' : 'bg-slate-200'}`} />
            ))}
          </div>

          <div className="card p-6 md:p-8 shadow-card">
            {saving ? (
              <div className="flex flex-col items-center justify-center py-12 gap-4">
                <div className="w-12 h-12 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin" />
                <p className="text-slate-500 font-medium">Saving your profile...</p>
              </div>
            ) : (
              <>
                {step === 1 && (
                  <div>
                    <h2 className="font-display text-2xl font-bold text-slate-900 mb-1">What can you teach? 🎓</h2>
                    <p className="text-slate-500 text-sm mb-5">Select all skills you're comfortable teaching others.</p>
                    <div className="flex flex-wrap gap-2 mb-6">
                      {allSkills.map(skill => (
                        <button key={skill} onClick={() => toggleSkill(skill, skillsHave, setSkillsHave)}
                          className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-all ${
                            skillsHave.includes(skill)
                              ? 'bg-brand-600 text-white border-brand-600'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-brand-300'
                          }`}>
                          {skillsHave.includes(skill) && <Check size={12} className="inline mr-1" />}
                          {skill}
                        </button>
                      ))}
                    </div>
                    <button onClick={() => skillsHave.length > 0 ? setStep(2) : alert("Select at least one skill")}
                      className="btn-primary w-full py-3">
                      Next →
                    </button>
                  </div>
                )}

                {step === 2 && (
                  <div>
                    <h2 className="font-display text-2xl font-bold text-slate-900 mb-1">What do you want to learn? 🚀</h2>
                    <p className="text-slate-500 text-sm mb-5">Select skills you're eager to learn from others.</p>
                    <div className="flex flex-wrap gap-2 mb-6">
                      {allSkills.filter(s => !skillsHave.includes(s)).map(skill => (
                        <button key={skill} onClick={() => toggleSkill(skill, skillsWant, setSkillsWant)}
                          className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-all ${
                            skillsWant.includes(skill)
                              ? 'bg-amber-500 text-white border-amber-500'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-amber-300'
                          }`}>
                          {skillsWant.includes(skill) && <Check size={12} className="inline mr-1" />}
                          {skill}
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-3">
                      <button onClick={() => setStep(1)} className="btn-secondary flex-1 py-3">← Back</button>
                      <button onClick={() => skillsWant.length > 0 ? setStep(3) : alert("Select at least one skill")}
                        className="btn-primary flex-1 py-3">Next →</button>
                    </div>
                  </div>
                )}

                {step === 3 && (
                  <div>
                    <h2 className="font-display text-2xl font-bold text-slate-900 mb-1">Your experience level? ⚡</h2>
                    <p className="text-slate-500 text-sm mb-5">This helps us find the right matches for you.</p>
                    <div className="space-y-3 mb-6">
                      {[
                        { value: 'Beginner', label: 'Beginner', desc: 'Just starting out, less than 1 year' },
                        { value: 'Intermediate', label: 'Intermediate', desc: '1-3 years of experience' },
                        { value: 'Advanced', label: 'Advanced', desc: '3+ years, comfortable with complex topics' },
                      ].map(opt => (
                        <button key={opt.value} onClick={() => setLevel(opt.value)}
                          className={`w-full text-left p-4 rounded-xl border-2 transition-all ${
                            level === opt.value
                              ? 'border-brand-600 bg-brand-50'
                              : 'border-slate-200 hover:border-brand-300 bg-white'
                          }`}>
                          <div className="font-semibold text-slate-800">{opt.label}</div>
                          <div className="text-sm text-slate-500">{opt.desc}</div>
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-3">
                      <button onClick={() => setStep(2)} className="btn-secondary flex-1 py-3">← Back</button>
                      <button onClick={handleComplete} disabled={saving} className="btn-primary flex-1 py-3">Finish Setup 🎉</button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          <p className="text-center text-slate-400 text-xs mt-4">
            <button onClick={() => { localStorage.setItem('onboardingComplete', 'true'); navigate('/home'); }}
              className="text-brand-500 hover:underline font-medium">
              Skip for now
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
