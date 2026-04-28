import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Video, Clock, Users, Search, ExternalLink, Trash2 } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { BASE_URL } from '../services/api';

const categoryColors = {
  React: 'bg-blue-50 text-blue-700 border-blue-100',
  JavaScript: 'bg-yellow-50 text-yellow-700 border-yellow-100',
  Python: 'bg-yellow-50 text-yellow-700 border-yellow-100',
  Figma: 'bg-pink-50 text-pink-700 border-pink-100',
  'UI/UX Design': 'bg-purple-50 text-purple-700 border-purple-100',
  'Machine Learning': 'bg-green-50 text-green-700 border-green-100',
  DevOps: 'bg-orange-50 text-orange-700 border-orange-100',
  Docker: 'bg-sky-50 text-sky-700 border-sky-100',
};

function ClassCard({ cls, myEmail, onCancel, onJoin, onEnterRoom }) {
  const date = new Date(cls.date);
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const fillPercent = (cls.enrolledCount / cls.maxCapacity) * 100;
  const isHostedByMe = cls.hostEmail === myEmail;
  const isEnrolled = cls.enrolledUsers?.includes(myEmail);

  return (
    <div className={`card p-5 card-hover ${isHostedByMe ? 'border-brand-200 bg-brand-50/30' : ''}`}>
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="bg-brand-600 text-white rounded-xl p-2.5 text-center min-w-12">
            <p className="text-xs font-semibold opacity-80">{months[date.getMonth()]}</p>
            <p className="font-display font-bold text-xl leading-none">{date.getDate()}</p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">{days[date.getDay()]}</p>
            <p className="text-xs text-slate-400 flex items-center gap-1">
              <Clock size={10} /> {cls.time} · {cls.duration} min
            </p>
          </div>
        </div>
        {isHostedByMe && (
          <span className="px-2.5 py-1 bg-brand-100 text-brand-700 text-xs font-semibold rounded-full border border-brand-200">
            📍 You're hosting
          </span>
        )}
        {isEnrolled && !isHostedByMe && (
          <span className="px-2.5 py-1 bg-green-100 text-green-700 text-xs font-semibold rounded-full">
            ✅ Enrolled
          </span>
        )}
      </div>

      <h3 className="font-display font-bold text-slate-800 text-lg mb-1">{cls.title}</h3>
      <p className="text-sm text-slate-500 mb-3 line-clamp-2">{cls.description}</p>

      <div className="flex items-center gap-2 mb-4">
        <div className="w-6 h-6 rounded-full bg-brand-400 flex items-center justify-center text-white text-xs font-bold">
          {cls.hostName?.charAt(0) || '?'}
        </div>
        <span className="text-xs text-slate-600 font-medium">{cls.hostName || cls.hostEmail}</span>
        <span className="text-slate-300">·</span>
        <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${categoryColors[cls.skill] || 'bg-slate-100 text-slate-600 border-slate-200'}`}>
          {cls.skill}
        </span>
      </div>

      <div className="mb-4">
        <div className="flex justify-between text-xs text-slate-500 mb-1.5">
          <span className="flex items-center gap-1"><Users size={11} /> {cls.enrolledCount} enrolled</span>
          <span>{cls.maxCapacity - cls.enrolledCount} spots left</span>
        </div>
        <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
          <div className={`h-full rounded-full transition-all duration-500 ${fillPercent > 80 ? 'bg-red-400' : 'bg-brand-400'}`}
            style={{ width: `${fillPercent}%` }} />
        </div>
      </div>

      <div className="flex gap-2">
        {isEnrolled || isHostedByMe ? (
          <button
            onClick={() => onEnterRoom(cls._id)}
            className="flex-1 flex items-center justify-center gap-2 btn-primary text-sm py-2">
            <Video size={15} /> Join Class
          </button>
        ) : (
          <button onClick={() => onJoin(cls._id)}
            className="flex-1 flex items-center justify-center gap-2 btn-primary text-sm py-2">
            <Users size={15} /> Enroll
          </button>
        )}
        {isHostedByMe && (
          <button onClick={() => onCancel(cls._id)}
            className="flex items-center gap-1.5 btn-secondary text-sm py-2 text-red-500 hover:border-red-200 hover:bg-red-50">
            <Trash2 size={14} /> Cancel
          </button>
        )}
      </div>
    </div>
  );
}

export default function LiveClasses() {
  const navigate = useNavigate();
  const [classes, setClasses] = useState([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const myEmail = JSON.parse(localStorage.getItem("user"))?.email;

  const fetchClasses = async () => {
    try {
      const res = await fetch(`${BASE_URL}/live-classes`);
      const data = await res.json();
      if (data.classes) setClasses(data.classes);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchClasses(); }, []);

  const handleCancel = async (id) => {
    if (!confirm('Cancel this class?')) return;
    try {
      await fetch(`${BASE_URL}/live-classes/${id}`, { method: 'DELETE' });
      setClasses(prev => prev.filter(c => c._id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const handleJoin = async (classId) => {
    try {
      const res = await fetch(`${BASE_URL}/live-classes/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ classId, userEmail: myEmail })
      });
      const data = await res.json();
      if (data.class) {
        setClasses(prev => prev.map(c => c._id === classId ? data.class : c));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const filtered = classes.filter(c => {
    const matchSearch = c.title.toLowerCase().includes(search.toLowerCase()) ||
      c.skill.toLowerCase().includes(search.toLowerCase()) ||
      (c.hostName || '').toLowerCase().includes(search.toLowerCase());
    if (filter === 'mine') return matchSearch && c.hostEmail === myEmail;
    if (filter === 'upcoming') return matchSearch;
    return matchSearch;
  });

  return (
    <DashboardLayout title="Live Classes">
      <div className="p-4 md:p-6 space-y-5 animate-fade-in">
        <div className="flex flex-col md:flex-row gap-4 md:items-center justify-between">
          <div>
            <h1 className="font-display font-bold text-2xl text-slate-900">Live Classes</h1>
            <p className="text-slate-500 text-sm mt-0.5">Join or host skill exchange sessions</p>
          </div>
          <button onClick={() => navigate('/create-class')}
            className="btn-primary flex items-center gap-2 self-start md:self-auto">
            <Plus size={18} /> Create Live Class
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-4 py-2.5 shadow-sm">
            <Search size={16} className="text-slate-400" />
            <input value={search} onChange={e => setSearch(e.target.value)}
              className="flex-1 outline-none text-sm text-slate-700 placeholder-slate-400 bg-transparent"
              placeholder="Search classes, skills, or hosts..." />
          </div>
          <div className="flex gap-2">
            {[
              { key: 'all', label: 'All Classes' },
              { key: 'upcoming', label: 'Upcoming' },
              { key: 'mine', label: 'My Classes' },
            ].map(tab => (
              <button key={tab.key} onClick={() => setFilter(tab.key)}
                className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${filter === tab.key ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 border border-slate-200 hover:border-brand-200'}`}>
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          {[
            { label: 'Total Classes', value: classes.length, color: 'text-brand-700 bg-brand-50' },
            { label: 'Your Classes', value: classes.filter(c => c.hostEmail === myEmail).length, color: 'text-violet-700 bg-violet-50' },
            { label: 'Total Enrolled', value: classes.reduce((a, c) => a + c.enrolledCount, 0), color: 'text-amber-700 bg-amber-50' },
          ].map(stat => (
            <div key={stat.label} className={`card p-4 text-center ${stat.color}`}>
              <p className="font-display font-bold text-2xl">{stat.value}</p>
              <p className="text-xs font-medium mt-0.5 opacity-80">{stat.label}</p>
            </div>
          ))}
        </div>

        {loading ? (
          <div className="text-center py-16">
            <div className="w-8 h-8 border-2 border-brand-600 border-t-transparent rounded-full animate-spin mx-auto" />
          </div>
        ) : filtered.length > 0 ? (
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
            {filtered.map(cls => (
              <ClassCard key={cls._id} cls={cls} myEmail={myEmail} onCancel={handleCancel} onJoin={handleJoin} onEnterRoom={(id) => navigate(`/class/${id}`)} />
            ))}
          </div>
        ) : (
          <div className="text-center py-16 card">
            <Video size={40} className="text-slate-300 mx-auto mb-3" />
            <h3 className="font-display font-bold text-slate-600 mb-1">No classes yet</h3>
            <p className="text-slate-400 text-sm mb-4">Be the first to create a live class!</p>
            <button onClick={() => navigate('/create-class')} className="btn-primary inline-flex items-center gap-2">
              <Plus size={16} /> Create Class
            </button>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}