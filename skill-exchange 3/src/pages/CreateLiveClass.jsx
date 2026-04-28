import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Video, Calendar, Clock, Link, FileText, Tag, Check, AlertCircle } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { BASE_URL } from '../services/api';

const allSkills = [
  "Python", "JavaScript", "React", "Node.js", "Figma", "UI/UX Design",
  "Machine Learning", "Data Science", "Java", "C++", "DevOps", "Docker",
  "MongoDB", "SQL", "GraphQL", "Flutter", "Swift", "Kotlin", "Photography",
  "Video Editing", "Content Writing", "Public Speaking", "Excel", "Photoshop"
];

export default function CreateLiveClass() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: '', skill: '', date: '', time: '',
    duration: '60', meetLink: '', description: '', maxCapacity: '20',
  });
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errors, setErrors] = useState({});

  const validate = () => {
    const e = {};
    if (!form.title.trim()) e.title = 'Class title is required';
    if (!form.skill) e.skill = 'Please select a skill topic';
    if (!form.date) e.date = 'Please pick a date';
    if (!form.time) e.time = 'Please pick a time';
    if (!form.meetLink.trim()) e.meetLink = 'Meeting link is required';
    else if (!form.meetLink.startsWith('http')) e.meetLink = 'Please enter a valid URL';
    if (!form.description.trim()) e.description = 'Description is required';
    return e;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }

    setSubmitting(true);
    try {
      const userData = JSON.parse(localStorage.getItem("user"));

      const res = await fetch(`${BASE_URL}/live-classes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          hostEmail: userData?.email,
          hostName: userData?.name,
          hostAvatar: userData?.avatar,
        })
      });

      const data = await res.json();
      setSubmitting(false);

      if (!res.ok) {
        alert(data.message || "Error creating class");
        return;
      }

      setSuccess(true);
      setTimeout(() => navigate('/live-classes'), 1800);

    } catch (err) {
      setSubmitting(false);
      alert("Server error. Please try again.");
    }
  };

  const update = (field, value) => {
    setForm(prev => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors(prev => { const n = {...prev}; delete n[field]; return n; });
  };

  if (success) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-full p-6">
          <div className="text-center">
            <div className="w-24 h-24 bg-brand-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <Check size={40} className="text-brand-600" />
            </div>
            <h2 className="font-display font-bold text-3xl text-slate-900 mb-2">Class Created! 🎉</h2>
            <p className="text-slate-500 mb-4">Your live class has been saved to MongoDB!</p>
            <p className="text-brand-600 text-sm font-medium">Redirecting to Live Classes...</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Create Live Class">
      <div className="p-4 md:p-6 max-w-2xl mx-auto animate-fade-in">
        <button onClick={() => navigate('/live-classes')}
          className="flex items-center gap-2 text-slate-500 hover:text-brand-600 mb-6 transition-colors text-sm font-medium">
          <ArrowLeft size={18} /> Back to Classes
        </button>

        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-brand-100 rounded-xl flex items-center justify-center">
              <Video size={20} className="text-brand-600" />
            </div>
            <div>
              <h1 className="font-display font-bold text-2xl text-slate-900">Create a Live Class</h1>
              <p className="text-slate-500 text-sm">Host a skill session and teach others</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="card p-5">
            <h3 className="font-display font-semibold text-slate-700 mb-4 flex items-center gap-2 text-sm">
              <FileText size={16} className="text-brand-500" /> Class Information
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Class Title *</label>
                <input value={form.title} onChange={e => update('title', e.target.value)}
                  className={`input-field ${errors.title ? 'border-red-300' : ''}`}
                  placeholder="e.g. React Hooks Deep Dive for Beginners" />
                {errors.title && <p className="text-red-500 text-xs mt-1 flex items-center gap-1"><AlertCircle size={12} />{errors.title}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Skill Topic *</label>
                <select value={form.skill} onChange={e => update('skill', e.target.value)}
                  className={`input-field ${errors.skill ? 'border-red-300' : ''}`}>
                  <option value="">Select a skill topic...</option>
                  {allSkills.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                {errors.skill && <p className="text-red-500 text-xs mt-1 flex items-center gap-1"><AlertCircle size={12} />{errors.skill}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Description *</label>
                <textarea value={form.description} onChange={e => update('description', e.target.value)} rows={4}
                  className={`input-field resize-none ${errors.description ? 'border-red-300' : ''}`}
                  placeholder="What will students learn? What prerequisites are needed?" />
                {errors.description && <p className="text-red-500 text-xs mt-1 flex items-center gap-1"><AlertCircle size={12} />{errors.description}</p>}
              </div>
            </div>
          </div>

          <div className="card p-5">
            <h3 className="font-display font-semibold text-slate-700 mb-4 flex items-center gap-2 text-sm">
              <Calendar size={16} className="text-brand-500" /> Schedule
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Date *</label>
                <input type="date" value={form.date} onChange={e => update('date', e.target.value)}
                  min={new Date().toISOString().split('T')[0]}
                  className={`input-field ${errors.date ? 'border-red-300' : ''}`} />
                {errors.date && <p className="text-red-500 text-xs mt-1"><AlertCircle size={12} className="inline" />{errors.date}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Time *</label>
                <input type="time" value={form.time} onChange={e => update('time', e.target.value)}
                  className={`input-field ${errors.time ? 'border-red-300' : ''}`} />
                {errors.time && <p className="text-red-500 text-xs mt-1"><AlertCircle size={12} className="inline" />{errors.time}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Duration</label>
                <select value={form.duration} onChange={e => update('duration', e.target.value)} className="input-field">
                  <option value="30">30 minutes</option>
                  <option value="45">45 minutes</option>
                  <option value="60">1 hour</option>
                  <option value="90">1.5 hours</option>
                  <option value="120">2 hours</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Max Capacity</label>
                <select value={form.maxCapacity} onChange={e => update('maxCapacity', e.target.value)} className="input-field">
                  <option value="10">10 students</option>
                  <option value="15">15 students</option>
                  <option value="20">20 students</option>
                  <option value="30">30 students</option>
                  <option value="50">50 students</option>
                </select>
              </div>
            </div>
          </div>

          <div className="card p-5">
            <h3 className="font-display font-semibold text-slate-700 mb-4 flex items-center gap-2 text-sm">
              <Link size={16} className="text-brand-500" /> Meeting Link
            </h3>
            <input value={form.meetLink} onChange={e => update('meetLink', e.target.value)}
              className={`input-field ${errors.meetLink ? 'border-red-300' : ''}`}
              placeholder="https://meet.google.com/xxx-xxx-xxx" />
            {errors.meetLink && <p className="text-red-500 text-xs mt-1 flex items-center gap-1"><AlertCircle size={12} />{errors.meetLink}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              {[
                { name: 'Google Meet', prefix: 'https://meet.google.com/' },
                { name: 'Zoom', prefix: 'https://zoom.us/j/' },
                { name: 'MS Teams', prefix: 'https://teams.microsoft.com/' },
              ].map(p => (
                <button key={p.name} type="button" onClick={() => update('meetLink', p.prefix)}
                  className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg text-slate-600 hover:border-brand-300 hover:text-brand-600 transition-colors">
                  Use {p.name}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-3 pt-2 pb-6">
            <button type="button" onClick={() => navigate('/live-classes')} className="btn-secondary flex-1 py-3">
              Cancel
            </button>
            <button type="submit" disabled={submitting}
              className="btn-primary flex-1 py-3 flex items-center justify-center gap-2 text-base">
              {submitting
                ? <><div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Publishing...</>
                : <><Video size={18} /> Publish Class</>}
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}