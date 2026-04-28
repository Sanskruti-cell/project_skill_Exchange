// FIXED FILE: src/components/Sidebar.jsx
//
// Fixes:
// 1. Settings nav item now navigates to /settings (was calling navigate('/settings') in a button
//    but wasn't in navItems — so active state never applied). Now it's a proper NavLink.
// 2. Skill count now reads user.skillsHave (real field from backend) not user.skillsKnow

import { NavLink, useNavigate } from 'react-router-dom';
import { Home, User, MessageSquare, Video, LogOut, Star, Settings, Users, Trophy } from 'lucide-react';
import { useAuth } from '../services/AuthContext';
import Logo from './Logo';

const navItems = [
  { to: '/home',        icon: Home,         label: 'Dashboard' },
  { to: '/matches',     icon: Users,        label: 'Find Matches' },
  { to: '/profile',     icon: User,         label: 'My Profile' },
  { to: '/chat',        icon: MessageSquare, label: 'Messages' },
  { to: '/live-classes', icon: Video,       label: 'Live Classes' },
  { to: '/leaderboard', icon: Trophy,       label: 'Leaderboard' },
  { to: '/settings',    icon: Settings,     label: 'Settings' }, // FIX: was a plain button, now a NavLink
];

export default function Sidebar({ mobile = false, onClose }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className={`flex flex-col h-full ${mobile ? '' : 'w-64'}`}>
      {/* Logo */}
      <div className="px-5 py-4 border-b border-slate-100">
        <Logo size="sm" />
      </div>

      {/* User card */}
      <div className="px-4 py-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="relative">
            {user?.avatar ? (
              <img src={user.avatar} alt={user?.name} className="w-10 h-10 rounded-full object-cover bg-brand-100" />
            ) : (
              <div className="w-10 h-10 rounded-full bg-brand-400 flex items-center justify-center text-white font-bold">
                {user?.name?.charAt(0) || '?'}
              </div>
            )}
            <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-400 rounded-full border-2 border-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-slate-800 text-sm truncate">{user?.name || 'User'}</p>
            <p className="text-xs text-slate-400 truncate capitalize">{user?.experience || 'Beginner'}</p>
          </div>
          <div className="flex items-center gap-1 text-amber-500">
            <Star size={12} fill="currentColor" />
            <span className="text-xs font-semibold text-slate-600">{user?.rating || '—'}</span>
          </div>
        </div>
      </div>

      {/* Navigation — all items including Settings are NavLinks */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <p className="px-3 py-1 text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Menu</p>
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onClose}
            className={({ isActive }) =>
              isActive
                ? 'sidebar-item-active relative flex items-center gap-3 px-4 py-3 rounded-xl font-semibold text-sm'
                : 'sidebar-item relative'
            }
          >
            <Icon size={18} />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Progress Stats */}
      <div className="px-4 py-4 border-t border-slate-100">
        <div className="bg-brand-50 rounded-xl p-4 mb-3">
          <p className="text-xs text-brand-600 font-semibold mb-2">Your Progress</p>
          <div className="grid grid-cols-2 gap-3">
            <div className="text-center">
              <p className="font-display font-bold text-xl text-brand-700">
                {user?.exchangeCount || 0}
              </p>
              <p className="text-xs text-brand-500">Exchanges</p>
            </div>
            <div className="text-center">
              {/* FIX: was reading user.skillsKnow — correct field is skillsHave */}
              <p className="font-display font-bold text-xl text-brand-700">
                {user?.skillsHave?.length || 0}
              </p>
              <p className="text-xs text-brand-500">Skills</p>
            </div>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-red-500 hover:bg-red-50 transition-colors text-sm font-medium"
        >
          <LogOut size={16} /> Sign Out
        </button>
      </div>
    </div>
  );
}
