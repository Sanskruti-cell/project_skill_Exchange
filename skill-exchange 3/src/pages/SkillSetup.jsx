import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Zap, X, Plus, Check, ArrowRight, ChevronLeft } from 'lucide-react';
import { useAuth } from '../services/AuthContext';
import { allSkills } from '../data/dummyData';

const steps = ['Skills You Know', 'Skills to Learn', 'About You'];

function SkillPicker({ label, selected, onToggle, placeholder }) {
  const [query, setQuery] = useState('');
  const filtered = query.length > 1
    ? allSkills.filter(s => s.toLowerCase().includes(query.toLowerCase()) && !selected.includes(s)).slice(0, 8)
    : [];

  return (
    <div className="space-y-3">
      <div className="relative">
        <input value={query} onChange={e => setQuery(e.target.value)}
          className="input-field" placeholder={placeholder} />
        {filtered.length > 0 && (
          <div className="absolute top-full mt-1 left-0 right-0 bg-white border border-slate-200 rounded-xl shadow-lg z-20 overflow-hidden">
            {filtered.map(skill => (
              <button key={skill} type="button" onClick={() => { onToggle(skill); setQuery(''); }}
                className="w-full text-left px-4 py-2.5 text-sm hover:bg-brand-50 text-slate-700 hover:text-brand-700 transition-colors flex items-center justify-between">
                {skill}
                <Plus size={14} className="text-brand-400" />
              </button>
            ))}
          </div>
        )}
      </div>
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {selected.map(skill => (
            <span key={skill} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-brand-600 text-white rounded-full text-sm font-medium">
              {skill}
              <button onClick={() => onToggle(skill)} className="hover:bg-white/20 rounded-full p-0.5 transition-colors">
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
      {selected.length === 0 && (
        <p className="text-slate-400 text-sm">Type above to search and add skills</p>
      )}
    </div>
  );
}

export default function SkillSetup() {
  const [step, setStep] = useState(0);
  const [skillsKnow, setSkillsKnow] = useState([]);
  const [skillsLearn, setSkillsLearn] = useState([]);
  const [level, setLevel] = useState('');
  const [method, setMethod] = useState('');
  const [availability, setAvailability] = useState('');
  const [bio, setBio] = useState('');
  const [saving, setSaving] = useState(false);
  const { completeOnboarding } = useAuth();
  const navigate = useNavigate();

  const toggleKnow = (s) => setSkillsKnow(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]);
  const toggleLearn = (s) => setSkillsLearn(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]);

  const canNext = () => {
    if (step === 0) return skillsKnow.length > 0;
    if (step === 1) return skillsLearn.length > 0;
    return level && method && availability;
  };

  const handleSave = () => {
    setSaving(true);
    setTimeout(() => {
      completeOnboarding({ skillsKnow, skillsLearn, level, learningMethod: method, availability, bio });
      setSaving(false);
      navigate('/home');
    }, 1400);
  };

  const levelOptions = ['Beginner', 'Intermediate', 'Advanced'];
  const methodOptions = ['Online', 'Offline', 'Both'];
  const availOptions = ['Weekdays', 'Weekends', 'Flexible'];

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-950 via-brand-900 to-slate-900 flex items-center justify-center p-6">
      <div className="w-full max-w-2xl animate-slide-up">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-2 mb-4">
            <div className="w-9 h-9 bg-brand-400 rounded-xl flex items-center justify-center">
              <Zap size={20} className="text-white" />
            </div>
            <span className="font-display font-bold text-xl text-white">SkillSwap</span>
          </div>
          <h1 className="font-display text-3xl font-bold text-white mb-2">Set up your profile</h1>
          <p className="text-brand-200/70">Help us find the perfect matches for you</p>
        </div>

        {/* Step Indicators */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {steps.map((s, i) => (
            <div key={s} className="flex items-center gap-2">
              <div className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-medium transition-all duration-300 ${
                i === step ? 'bg-brand-500 text-white' :
                i < step ? 'bg-brand-700/50 text-brand-300' : 'bg-white/10 text-white/40'
              }`}>
                {i < step ? <Check size={14} /> : <span className="w-4 text-center">{i + 1}</span>}
                <span className="hidden sm:inline">{s}</span>
              </div>
              {i < steps.length - 1 && (
                <div className={`w-8 h-px ${i < step ? 'bg-brand-500' : 'bg-white/20'}`} />
              )}
            </div>
          ))}
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl p-8 shadow-2xl">
          {step === 0 && (
            <div className="space-y-5 animate-fade-in">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900 mb-1">Skills you know</h2>
                <p className="text-slate-500 text-sm">What can you teach others? Add all skills you're comfortable with.</p>
              </div>
              <SkillPicker label="Know" selected={skillsKnow} onToggle={toggleKnow} placeholder="Search: Python, React, Figma..." />
              {skillsKnow.length === 0 && (
                <div>
                  <p className="text-xs text-slate-400 mb-2">Popular skills:</p>
                  <div className="flex flex-wrap gap-2">
                    {['Python', 'JavaScript', 'React', 'Figma', 'Machine Learning', 'Java', 'UI/UX Design', 'Flutter'].map(s => (
                      <button key={s} onClick={() => toggleKnow(s)}
                        className="px-3 py-1.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 hover:bg-brand-50 hover:text-brand-700 transition-colors border border-slate-200">
                        + {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5 animate-fade-in">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900 mb-1">Skills you want to learn</h2>
                <p className="text-slate-500 text-sm">What do you want to learn? We'll find users who can teach these!</p>
              </div>
              <SkillPicker label="Learn" selected={skillsLearn} onToggle={toggleLearn} placeholder="Search: Flutter, DevOps, Figma..." />
              {skillsLearn.length === 0 && (
                <div>
                  <p className="text-xs text-slate-400 mb-2">Popular learning goals:</p>
                  <div className="flex flex-wrap gap-2">
                    {['UI/UX Design', 'Flutter', 'DevOps', 'Blockchain', 'Data Science', 'AWS', 'Docker', 'TypeScript'].map(s => (
                      <button key={s} onClick={() => toggleLearn(s)}
                        className="px-3 py-1.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 hover:bg-brand-50 hover:text-brand-700 transition-colors border border-slate-200">
                        + {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6 animate-fade-in">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900 mb-1">Tell us about yourself</h2>
                <p className="text-slate-500 text-sm">Help matches understand who you are.</p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Experience Level</label>
                <div className="grid grid-cols-3 gap-3">
                  {levelOptions.map(opt => (
                    <button key={opt} type="button" onClick={() => setLevel(opt)}
                      className={`py-3 px-4 rounded-xl border-2 text-sm font-medium transition-all duration-200 ${
                        level === opt ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-600 hover:border-brand-200'
                      }`}>
                      {level === opt && <Check size={12} className="inline mr-1.5 text-brand-500" />}
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Preferred Learning Method</label>
                <div className="grid grid-cols-3 gap-3">
                  {methodOptions.map(opt => (
                    <button key={opt} type="button" onClick={() => setMethod(opt)}
                      className={`py-3 px-4 rounded-xl border-2 text-sm font-medium transition-all duration-200 ${
                        method === opt ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-600 hover:border-brand-200'
                      }`}>
                      {method === opt && <Check size={12} className="inline mr-1.5 text-brand-500" />}
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Availability</label>
                <div className="grid grid-cols-3 gap-3">
                  {availOptions.map(opt => (
                    <button key={opt} type="button" onClick={() => setAvailability(opt)}
                      className={`py-3 px-4 rounded-xl border-2 text-sm font-medium transition-all duration-200 ${
                        availability === opt ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-600 hover:border-brand-200'
                      }`}>
                      {availability === opt && <Check size={12} className="inline mr-1.5 text-brand-500" />}
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Short Bio <span className="text-slate-400 font-normal">(optional)</span></label>
                <textarea value={bio} onChange={e => setBio(e.target.value)} rows={3}
                  className="input-field resize-none"
                  placeholder="Tell others about yourself, your goals, and what you're excited to learn or teach..." />
                <p className="text-right text-xs text-slate-400 mt-1">{bio.length}/200</p>
              </div>
            </div>
          )}

          {/* Navigation */}
          <div className="flex justify-between mt-8 pt-6 border-t border-slate-100">
            <button onClick={() => setStep(s => s - 1)} disabled={step === 0}
              className="flex items-center gap-2 btn-secondary disabled:opacity-40 disabled:cursor-not-allowed">
              <ChevronLeft size={16} /> Back
            </button>
            {step < 2 ? (
              <button onClick={() => setStep(s => s + 1)} disabled={!canNext()}
                className="flex items-center gap-2 btn-primary disabled:opacity-40 disabled:cursor-not-allowed">
                Continue <ArrowRight size={16} />
              </button>
            ) : (
              <button onClick={handleSave} disabled={!canNext() || saving}
                className="flex items-center gap-2 btn-primary disabled:opacity-40">
                {saving
                  ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Saving...</>
                  : <>Save & Continue <ArrowRight size={16} /></>}
              </button>
            )}
          </div>
        </div>

        <p className="text-center text-brand-200/40 text-sm mt-4">You can update these anytime from your profile</p>
      </div>
    </div>
  );
}
