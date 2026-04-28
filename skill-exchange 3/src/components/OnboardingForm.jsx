// NEW FILE: src/components/OnboardingForm.jsx
// A self-contained 4-step onboarding form component.
// Receives onComplete(data) callback when user finishes.

import { useState } from 'react';
import { X, Plus, ChevronRight, ChevronLeft, Check } from 'lucide-react';
import { allSkills } from '../data/dummyData';

// ─── Step config ──────────────────────────────────────────────────────────────
const STEPS = [
  { number: 1, title: 'Skills I Can Teach',    subtitle: 'What skills can you share with others?' },
  { number: 2, title: 'Skills I Want to Learn', subtitle: 'What do you want to learn from others?' },
  { number: 3, title: 'Experience Level',        subtitle: 'How would you describe your overall level?' },
  { number: 4, title: 'Availability',            subtitle: 'When are you usually free for sessions?' },
];

// ─── Small reusable: tag pill with optional remove ────────────────────────────
function TagPill({ label, onRemove, color = 'teal' }) {
  const base =
    color === 'teal'
      ? 'bg-brand-600 text-white'
      : 'bg-amber-500 text-white';
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium ${base}`}>
      {label}
      {onRemove && (
        <button
          type="button"
          onClick={() => onRemove(label)}
          className="hover:bg-white/25 rounded-full p-0.5 transition-colors"
        >
          <X size={11} />
        </button>
      )}
    </span>
  );
}

// ─── Step 1 & 2: skill picker ─────────────────────────────────────────────────
function SkillPicker({ selected, onToggle, placeholder, color }) {
  const [query, setQuery] = useState('');

  // Filter suggestions: match query, exclude already selected, limit to 8
  const suggestions =
    query.length > 1
      ? allSkills
          .filter(
            (s) =>
              s.toLowerCase().includes(query.toLowerCase()) &&
              !selected.includes(s)
          )
          .slice(0, 8)
      : [];

  const handleAdd = (skill) => {
    onToggle(skill);
    setQuery('');
  };

  return (
    <div className="space-y-4">
      {/* Search input */}
      <div className="relative">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="input-field"
          placeholder={placeholder}
        />
        {/* Dropdown suggestions */}
        {suggestions.length > 0 && (
          <div className="absolute top-full mt-1 left-0 right-0 bg-white border border-slate-200 rounded-xl shadow-lg z-20 overflow-hidden">
            {suggestions.map((skill) => (
              <button
                key={skill}
                type="button"
                onClick={() => handleAdd(skill)}
                className="w-full text-left px-4 py-2.5 text-sm text-slate-700 hover:bg-brand-50 hover:text-brand-700 transition-colors flex items-center justify-between"
              >
                {skill}
                <Plus size={14} className="text-brand-400" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Popular quick-add chips */}
      {selected.length === 0 && (
        <div>
          <p className="text-xs text-slate-400 mb-2">Popular choices — click to add:</p>
          <div className="flex flex-wrap gap-2">
            {['Python', 'React', 'Figma', 'Machine Learning', 'Flutter', 'DevOps', 'Java', 'UI/UX Design'].map(
              (s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onToggle(s)}
                  className="px-3 py-1.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 hover:bg-brand-50 hover:text-brand-700 border border-slate-200 hover:border-brand-200 transition-colors"
                >
                  + {s}
                </button>
              )
            )}
          </div>
        </div>
      )}

      {/* Selected tags */}
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {selected.map((skill) => (
            <TagPill
              key={skill}
              label={skill}
              color={color}
              onRemove={(s) => onToggle(s)}
            />
          ))}
        </div>
      )}

      {selected.length === 0 && query.length === 0 && (
        <p className="text-slate-400 text-sm">Type above to search more skills.</p>
      )}
    </div>
  );
}

// ─── Step 3: experience level selector ───────────────────────────────────────
function LevelSelector({ value, onChange }) {
  const options = [
    {
      key: 'Beginner',
      emoji: '🌱',
      desc: 'Just starting out, learning the basics',
    },
    {
      key: 'Intermediate',
      emoji: '⚡',
      desc: 'Comfortable with core concepts, building projects',
    },
    {
      key: 'Advanced',
      emoji: '🚀',
      desc: 'Deep expertise, can mentor others',
    },
  ];

  return (
    <div className="space-y-3">
      {options.map((opt) => (
        <button
          key={opt.key}
          type="button"
          onClick={() => onChange(opt.key)}
          className={`w-full flex items-center gap-4 px-5 py-4 rounded-xl border-2 text-left transition-all duration-200 ${
            value === opt.key
              ? 'border-brand-500 bg-brand-50'
              : 'border-slate-200 hover:border-brand-200 bg-white'
          }`}
        >
          <span className="text-2xl">{opt.emoji}</span>
          <div className="flex-1">
            <p
              className={`font-semibold text-sm ${
                value === opt.key ? 'text-brand-700' : 'text-slate-800'
              }`}
            >
              {opt.key}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">{opt.desc}</p>
          </div>
          {value === opt.key && (
            <div className="w-5 h-5 rounded-full bg-brand-500 flex items-center justify-center flex-shrink-0">
              <Check size={11} className="text-white" />
            </div>
          )}
        </button>
      ))}
    </div>
  );
}

// ─── Step 4: availability selector ───────────────────────────────────────────
function AvailabilitySelector({ value, onChange }) {
  const options = [
    {
      key: 'Weekdays',
      emoji: '💼',
      desc: 'Monday – Friday, daytime or evenings',
    },
    {
      key: 'Weekends',
      emoji: '🗓️',
      desc: 'Saturday & Sunday sessions',
    },
    {
      key: 'Flexible',
      emoji: '🌀',
      desc: 'Anytime works — I adapt to my partner',
    },
  ];

  return (
    <div className="space-y-3">
      {options.map((opt) => (
        <button
          key={opt.key}
          type="button"
          onClick={() => onChange(opt.key)}
          className={`w-full flex items-center gap-4 px-5 py-4 rounded-xl border-2 text-left transition-all duration-200 ${
            value === opt.key
              ? 'border-brand-500 bg-brand-50'
              : 'border-slate-200 hover:border-brand-200 bg-white'
          }`}
        >
          <span className="text-2xl">{opt.emoji}</span>
          <div className="flex-1">
            <p
              className={`font-semibold text-sm ${
                value === opt.key ? 'text-brand-700' : 'text-slate-800'
              }`}
            >
              {opt.key}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">{opt.desc}</p>
          </div>
          {value === opt.key && (
            <div className="w-5 h-5 rounded-full bg-brand-500 flex items-center justify-center flex-shrink-0">
              <Check size={11} className="text-white" />
            </div>
          )}
        </button>
      ))}
    </div>
  );
}

// ─── Main export ──────────────────────────────────────────────────────────────
export default function OnboardingForm({ onComplete }) {
  const [step, setStep] = useState(1); // 1-indexed to match STEPS array

  // Form data — all collected across steps
  const [skillsKnow, setSkillsKnow] = useState([]);
  const [skillsLearn, setSkillsLearn] = useState([]);
  const [level, setLevel] = useState('');
  const [availability, setAvailability] = useState('');

  // Toggle a skill in/out of a list
  const toggleSkill = (list, setList) => (skill) => {
    setList((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  };

  // Can the user advance from the current step?
  const canAdvance = () => {
    if (step === 1) return skillsKnow.length > 0;
    if (step === 2) return skillsLearn.length > 0;
    if (step === 3) return level !== '';
    if (step === 4) return availability !== '';
    return false;
  };

  const handleNext = () => {
    if (step < 4) {
      setStep((s) => s + 1);
    } else {
      // Final submit — pass collected data up
      onComplete({ skillsKnow, skillsLearn, level, availability });
    }
  };

  const handleBack = () => setStep((s) => s - 1);

  const currentStep = STEPS[step - 1];

  return (
    <div className="space-y-6">
      {/* ── Progress bar ── */}
      <div className="space-y-2">
        <div className="flex justify-between text-xs text-slate-500 font-medium">
          <span>Step {step} of {STEPS.length}</span>
          <span>{Math.round((step / STEPS.length) * 100)}% complete</span>
        </div>
        <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
          <div
            className="h-full bg-brand-500 rounded-full transition-all duration-500 ease-out"
            style={{ width: `${(step / STEPS.length) * 100}%` }}
          />
        </div>
        {/* Step dots */}
        <div className="flex justify-between pt-1">
          {STEPS.map((s) => (
            <div key={s.number} className="flex flex-col items-center gap-1">
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 ${
                  s.number < step
                    ? 'bg-brand-500 text-white'
                    : s.number === step
                    ? 'bg-brand-600 text-white ring-4 ring-brand-100'
                    : 'bg-slate-200 text-slate-400'
                }`}
              >
                {s.number < step ? <Check size={12} /> : s.number}
              </div>
              <span className={`text-xs hidden sm:block ${s.number === step ? 'text-brand-600 font-medium' : 'text-slate-400'}`}>
                {s.title.split(' ')[0]}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Step header ── */}
      <div className="animate-fade-in">
        <h2 className="font-display text-xl font-bold text-slate-900">
          {currentStep.title}
        </h2>
        <p className="text-slate-500 text-sm mt-1">{currentStep.subtitle}</p>
      </div>

      {/* ── Step content ── */}
      <div className="min-h-48 animate-fade-in" key={step}>
        {step === 1 && (
          <SkillPicker
            selected={skillsKnow}
            onToggle={toggleSkill(skillsKnow, setSkillsKnow)}
            placeholder="Search: Python, React, Figma..."
            color="teal"
          />
        )}
        {step === 2 && (
          <SkillPicker
            selected={skillsLearn}
            onToggle={toggleSkill(skillsLearn, setSkillsLearn)}
            placeholder="Search: Flutter, DevOps, Design..."
            color="amber"
          />
        )}
        {step === 3 && (
          <LevelSelector value={level} onChange={setLevel} />
        )}
        {step === 4 && (
          <AvailabilitySelector value={availability} onChange={setAvailability} />
        )}
      </div>

      {/* ── Navigation buttons ── */}
      <div className="flex justify-between pt-2 border-t border-slate-100">
        <button
          type="button"
          onClick={handleBack}
          disabled={step === 1}
          className="flex items-center gap-2 btn-secondary disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <ChevronLeft size={16} /> Back
        </button>

        <button
          type="button"
          onClick={handleNext}
          disabled={!canAdvance()}
          className="flex items-center gap-2 btn-primary disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {step === 4 ? (
            <>
              <Check size={16} /> Finish Setup
            </>
          ) : (
            <>
              Next <ChevronRight size={16} />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
