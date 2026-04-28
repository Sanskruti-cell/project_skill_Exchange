import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Bell, Lock, Shield, Moon, Trash2, LogOut, Check, ChevronRight, Eye, EyeOff } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { useAuth } from '../services/AuthContext';
import { BASE_URL } from '../services/api';
import { useToast } from '../components/Toast';

export default function Settings() {
  const { user, logout, updateUser } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [notifications, setNotifications] = useState({
    newMatch: true,
    messages: true,
    classReminders: true,
    reviews: true,
    exchangeRequests: true,
    emailUpdates: false,
  });

  const [privacy, setPrivacy] = useState({
    showEmail: false,
    showOnlineStatus: true,
    allowMessages: true,
    profileVisible: true,
  });

  const [darkMode, setDarkMode] = useState(false);

  const [passwordForm, setPasswordForm] = useState({ current: '', newPass: '', confirm: '' });
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const [savedSection, setSavedSection] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  const handleSaveNotifications = () => {
    setSavedSection('notifications');
    toast.success('Notification preferences saved!');
    setTimeout(() => setSavedSection(''), 2000);
  };

  const handleSavePrivacy = () => {
    setSavedSection('privacy');
    toast.success('Privacy settings saved!');
    setTimeout(() => setSavedSection(''), 2000);
  };

  const handleChangePassword = async () => {
    if (!passwordForm.current || !passwordForm.newPass || !passwordForm.confirm) {
      toast.error('Please fill all password fields'); return;
    }
    if (passwordForm.newPass !== passwordForm.confirm) {
      toast.error('New passwords do not match'); return;
    }
    if (passwordForm.newPass.length < 6) {
      toast.error('Password must be at least 6 characters'); return;
    }
    setSavingPassword(true);
    try {
      const userData = JSON.parse(localStorage.getItem('user'));
      const res = await fetch(`${BASE_URL}/change-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: userData?.email,
          currentPassword: passwordForm.current,
          newPassword: passwordForm.newPass,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to change password');
      toast.success('Password changed successfully! ✅');
      setPasswordForm({ current: '', newPass: '', confirm: '' });
    } catch (err) {
      toast.error(err.message || 'Failed to change password');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDeleteAccount = async () => {
    const confirmed1 = window.confirm('Are you sure you want to delete your account? This cannot be undone.');
    if (!confirmed1) return;
    const confirmed2 = window.confirm('This will permanently delete all your data including connections and messages. Continue?');
    if (!confirmed2) return;

    setDeletingAccount(true);
    try {
      const userData = JSON.parse(localStorage.getItem('user'));
      const res = await fetch(`${BASE_URL}/delete-account`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userData?.email }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || 'Failed to delete account');
      }
      logout();
      navigate('/signup');
    } catch (err) {
      toast.error(err.message || 'Failed to delete account');
      setDeletingAccount(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const Toggle = ({ checked, onChange }) => (
    <button
      onClick={() => onChange(!checked)}
      className={`relative w-11 h-6 rounded-full transition-colors duration-200 ${checked ? 'bg-brand-600' : 'bg-slate-200'}`}
    >
      <div className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform duration-200 ${checked ? 'translate-x-6' : 'translate-x-1'}`} />
    </button>
  );

  return (
    <DashboardLayout title="Settings">
      <div className="p-4 md:p-6 max-w-3xl mx-auto space-y-6 animate-fade-in">
        <div>
          <h1 className="font-display font-bold text-2xl text-slate-900">Settings</h1>
          <p className="text-slate-500 text-sm mt-0.5">Manage your account and preferences</p>
        </div>

        {/* Account Info */}
        <div className="card p-5">
          <h2 className="font-display font-bold text-slate-800 mb-4 flex items-center gap-2">
            <User size={18} className="text-brand-500" /> Account
          </h2>
          <div className="flex items-center gap-4 p-4 bg-slate-50 rounded-xl mb-4">
            {user?.avatar ? (
              <img src={user.avatar} alt={user.name} className="w-14 h-14 rounded-xl object-cover" />
            ) : (
              <div className="w-14 h-14 rounded-xl bg-brand-400 flex items-center justify-center text-white font-bold text-2xl">
                {user?.name?.charAt(0) || '?'}
              </div>
            )}
            <div>
              <p className="font-semibold text-slate-800">{user?.name || 'Your Name'}</p>
              <p className="text-sm text-slate-500">{user?.email}</p>
              <p className="text-xs text-brand-600 mt-0.5 capitalize">
                {user?.experience || 'beginner'} · {user?.level || 'Intermediate'}
              </p>
            </div>
            <button
              onClick={() => navigate('/profile')}
              className="ml-auto btn-secondary text-sm py-1.5 px-3 flex items-center gap-1.5"
            >
              Edit Profile <ChevronRight size={14} />
            </button>
          </div>
        </div>

        {/* Notifications */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-bold text-slate-800 flex items-center gap-2">
              <Bell size={18} className="text-brand-500" /> Notifications
            </h2>
            <button
              onClick={handleSaveNotifications}
              className={`text-sm px-3 py-1.5 rounded-lg font-medium transition-all ${
                savedSection === 'notifications' ? 'bg-green-100 text-green-700' : 'btn-secondary'
              }`}
            >
              {savedSection === 'notifications' ? <><Check size={14} className="inline mr-1" />Saved!</> : 'Save'}
            </button>
          </div>
          <div className="space-y-4">
            {[
              { key: 'newMatch', label: 'New skill matches', desc: 'When someone matches your skills' },
              { key: 'messages', label: 'Messages', desc: 'When you receive a new message' },
              { key: 'classReminders', label: 'Class reminders', desc: 'Before your scheduled classes' },
              { key: 'reviews', label: 'New reviews', desc: 'When someone reviews your session' },
              { key: 'exchangeRequests', label: 'Exchange requests', desc: 'When someone requests a skill exchange' },
              { key: 'emailUpdates', label: 'Email updates', desc: 'Weekly digest and product updates' },
            ].map(item => (
              <div key={item.key} className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0">
                <div>
                  <p className="text-sm font-medium text-slate-700">{item.label}</p>
                  <p className="text-xs text-slate-400">{item.desc}</p>
                </div>
                <Toggle
                  checked={notifications[item.key]}
                  onChange={val => setNotifications(p => ({ ...p, [item.key]: val }))}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Privacy */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-bold text-slate-800 flex items-center gap-2">
              <Shield size={18} className="text-brand-500" /> Privacy
            </h2>
            <button
              onClick={handleSavePrivacy}
              className={`text-sm px-3 py-1.5 rounded-lg font-medium transition-all ${
                savedSection === 'privacy' ? 'bg-green-100 text-green-700' : 'btn-secondary'
              }`}
            >
              {savedSection === 'privacy' ? <><Check size={14} className="inline mr-1" />Saved!</> : 'Save'}
            </button>
          </div>
          <div className="space-y-4">
            {[
              { key: 'showEmail', label: 'Show email on profile', desc: 'Others can see your email address' },
              { key: 'showOnlineStatus', label: 'Show online status', desc: 'Others can see when you\'re active' },
              { key: 'allowMessages', label: 'Allow messages', desc: 'Anyone can send you messages' },
              { key: 'profileVisible', label: 'Profile visible', desc: 'Your profile appears in matches' },
            ].map(item => (
              <div key={item.key} className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0">
                <div>
                  <p className="text-sm font-medium text-slate-700">{item.label}</p>
                  <p className="text-xs text-slate-400">{item.desc}</p>
                </div>
                <Toggle
                  checked={privacy[item.key]}
                  onChange={val => setPrivacy(p => ({ ...p, [item.key]: val }))}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Appearance */}
        <div className="card p-5">
          <h2 className="font-display font-bold text-slate-800 mb-4 flex items-center gap-2">
            <Moon size={18} className="text-brand-500" /> Appearance
          </h2>
          <div className="flex items-center justify-between py-2">
            <div>
              <p className="text-sm font-medium text-slate-700">Dark Mode</p>
              <p className="text-xs text-slate-400">Switch to dark theme</p>
            </div>
            <Toggle checked={darkMode} onChange={setDarkMode} />
          </div>
          <div className="grid grid-cols-3 gap-3 mt-4">
            {['System', 'Light', 'Dark'].map(theme => (
              <button
                key={theme}
                className={`p-3 rounded-xl border-2 text-sm font-medium transition-all ${
                  theme === 'Light'
                    ? 'border-brand-500 bg-brand-50 text-brand-700'
                    : 'border-slate-200 text-slate-600 hover:border-brand-200'
                }`}
              >
                {theme === 'System' ? '💻' : theme === 'Light' ? '☀️' : '🌙'} {theme}
              </button>
            ))}
          </div>
        </div>

        {/* Change Password */}
        <div className="card p-5">
          <h2 className="font-display font-bold text-slate-800 mb-4 flex items-center gap-2">
            <Lock size={18} className="text-brand-500" /> Change Password
          </h2>
          <div className="space-y-3">
            {[
              { key: 'current', placeholder: 'Current password' },
              { key: 'newPass', placeholder: 'New password (min 6 chars)' },
              { key: 'confirm', placeholder: 'Confirm new password' },
            ].map(field => (
              <div key={field.key} className="relative">
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={passwordForm[field.key]}
                  onChange={e => setPasswordForm(p => ({ ...p, [field.key]: e.target.value }))}
                  className="input-field pr-10"
                  placeholder={field.placeholder}
                />
                <button
                  type="button"
                  onClick={() => setShowPasswords(!showPasswords)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPasswords ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            ))}
            <button
              onClick={handleChangePassword}
              disabled={savingPassword}
              className="btn-primary w-full py-2.5 flex items-center justify-center gap-2"
            >
              {savingPassword
                ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                : 'Update Password'}
            </button>
          </div>
        </div>

        {/* Danger Zone */}
        <div className="card p-5 border-red-100">
          <h2 className="font-display font-bold text-red-700 mb-4 flex items-center gap-2">
            <Trash2 size={18} /> Danger Zone
          </h2>
          <div className="space-y-3">
            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl">
              <div>
                <p className="text-sm font-medium text-slate-700">Sign out</p>
                <p className="text-xs text-slate-400">Sign out of your account on this device</p>
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 text-sm font-medium transition-colors"
              >
                <LogOut size={15} /> Sign Out
              </button>
            </div>
            <div className="flex items-center justify-between p-4 bg-red-50 rounded-xl">
              <div>
                <p className="text-sm font-medium text-red-700">Delete account</p>
                <p className="text-xs text-red-400">Permanently delete your account and all data</p>
              </div>
              <button
                onClick={handleDeleteAccount}
                disabled={deletingAccount}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500 text-white text-sm font-medium hover:bg-red-600 transition-colors disabled:opacity-60"
              >
                {deletingAccount
                  ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  : <><Trash2 size={15} /> Delete</>}
              </button>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
