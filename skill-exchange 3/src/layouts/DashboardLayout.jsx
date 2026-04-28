// frontend/src/layouts/DashboardLayout.jsx
// Added: unlock_request_notification in bell with Accept / Decline buttons

import { useState, useEffect, useRef } from 'react';
import { Menu, X, Bell, Search, Check, Zap, BookOpen, Eye, Unlock } from 'lucide-react';
import Sidebar from '../components/Sidebar';
import { useAuth } from '../services/AuthContext';
import { useSocket } from '../services/SocketContext';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../components/Toast';
import { BASE_URL } from '../services/api';

// ── Priority sort: action-required always on top ──────────────────────────────
function sortedNotifications(notifs) {
  const priority = (n) => {
    if (n.type === 'exchange_request'    && n.status === 'pending') return 0;
    if (n.type === 'unlock_request'      && n.status === 'pending') return 0; // same top priority
    if (n.type === 'free_learning_request' && n.status === 'pending') return 1;
    if (n.type === 'exchange_accepted')   return 2;
    if (n.type === 'free_learning_accepted') return 2;
    if (n.type === 'free_learning_rejected') return 2;
    if (n.type === 'visit')               return 3;
    return 4;
  };
  return [...notifs].sort((a, b) => {
    const pd = priority(a) - priority(b);
    return pd !== 0 ? pd : b.id - a.id;
  });
}

export default function DashboardLayout({ children, title }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showNotifs,  setShowNotifs]  = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const { user } = useAuth();
  const { emit, notifications, setNotifications } = useSocket();
  const bellRef  = useRef(null);
  const navigate = useNavigate();
  const toast    = useToast();

  useEffect(() => {
    const handleClick = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) setShowNotifs(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const handleSearch = (e) => {
    if (e.key === 'Enter' && searchQuery.trim()) {
      navigate(`/home?search=${encodeURIComponent(searchQuery.trim())}`);
      setSearchQuery('');
    }
  };

  // ── Exchange request ───────────────────────────────────────────────────────
  const handleAcceptExchange = (notif) => {
    setNotifications(prev => prev.map(n => n.id === notif.id ? { ...n, status: 'accepted' } : n));
    const myUser  = JSON.parse(localStorage.getItem('user') || '{}');
    const myEmail = myUser.email || user?.email;
    if (!myEmail) { toast.error('Error: Could not identify user'); return; }
    emit('exchange_request_accepted', {
      toEmail:       notif.fromEmail,
      accepterName:  myUser.name || user?.name || 'User',
      accepterAvatar:myUser.avatar || user?.avatar || null,
      accepterEmail: myEmail,
    });
    toast.success(`You accepted ${notif.fromName}'s request! 🎉`);
  };

  const handleDeclineExchange = (notif) => {
    setNotifications(prev => prev.map(n => n.id === notif.id ? { ...n, status: 'declined' } : n));
    toast.info(`You declined ${notif.fromName}'s request.`);
  };

  // ── Unlock request (from bell) ─────────────────────────────────────────────
  const handleAcceptUnlock = async (notif) => {
    setNotifications(prev => prev.map(n => n.id === notif.id ? { ...n, status: 'accepted' } : n));
    try {
      const res  = await fetch(`${BASE_URL}/unlock/accept`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId: notif.requestId, recipientEmail: user?.email }),
      });
      const data = await res.json();
      if (data.success) {
        // Notify the requester that unlock was accepted
        emit('chat_unlocked', { toEmail: notif.requesterEmail, unlockedBy: user?.email });
        toast.success(`You unlocked chat with ${notif.requesterName}! 🔓`);
      }
    } catch {
      toast.error('Failed to accept unlock request');
    }
  };

  const handleDeclineUnlock = async (notif) => {
    setNotifications(prev => prev.map(n => n.id === notif.id ? { ...n, status: 'declined' } : n));
    try {
      await fetch(`${BASE_URL}/unlock/reject`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId: notif.requestId }),
      });
      toast.info(`You declined ${notif.requesterName}'s unlock request.`);
    } catch {
      toast.error('Failed to decline unlock request');
    }
  };

  // ── Free learning ──────────────────────────────────────────────────────────
  const handleAcceptFreeLearning = (notif) => {
    setNotifications(prev => prev.map(n => n.id === notif.id ? { ...n, status: 'accepted' } : n));
    const myUser  = JSON.parse(localStorage.getItem('user') || '{}');
    const myEmail = myUser.email || user?.email;
    if (!myEmail) { toast.error('Error: Could not identify user'); return; }
    emit('free_learning_accepted', {
      fromEmail:     notif.fromEmail,
      toEmail:       myEmail,
      accepterName:  myUser.name || user?.name || 'User',
      accepterAvatar:myUser.avatar || user?.avatar || null,
    });
    toast.success(`You approved ${notif.fromName}'s request! ✨`);
  };

  const handleDeclineFreeLearning = (notif) => {
    setNotifications(prev => prev.map(n => n.id === notif.id ? { ...n, status: 'declined' } : n));
    const myUser  = JSON.parse(localStorage.getItem('user') || '{}');
    const myEmail = myUser.email || user?.email;
    if (!myEmail) return;
    emit('free_learning_rejected', {
      fromEmail:    notif.fromEmail,
      toEmail:      myEmail,
      rejectorName: myUser.name || user?.name || 'User',
    });
    toast.info(`You declined ${notif.fromName}'s request.`);
  };

  const handleDismiss    = (id)  => setNotifications(prev => prev.filter(n => n.id !== id));
  const handleMarkAllRead = ()   => setNotifications(prev => prev.map(n => ({ ...n, read: true })));

  // ── Unread count (all action-required types) ──────────────────────────────
  const unreadCount = notifications.filter(n =>
    (n.type === 'exchange_request'      && n.status === 'pending') ||
    (n.type === 'unlock_request'        && n.status === 'pending') ||
    (n.type === 'free_learning_request' && n.status === 'pending') ||
    (n.type === 'exchange_accepted'     && !n.read) ||
    (n.type === 'free_learning_accepted'&& !n.read) ||
    (n.type === 'free_learning_rejected'&& !n.read) ||
    (n.type === 'visit'                 && !n.read)
  ).length;

  const displayNotifications = sortedNotifications(notifications);

  // ── Per-type metadata (icon + color) ──────────────────────────────────────
  const notifMeta = (type) => {
    switch (type) {
      case 'exchange_request':
        return { icon: <Zap size={14} className="text-blue-500" />,    badge: 'bg-blue-100 text-blue-600',    label: 'Exchange Request',      accent: 'bg-blue-50' };
      case 'exchange_accepted':
        return { icon: <Check size={14} className="text-green-500" />, badge: 'bg-green-100 text-green-600',  label: 'Request Accepted',      accent: 'bg-green-50' };
      case 'unlock_request':
        return { icon: <Unlock size={14} className="text-amber-500" />,badge: 'bg-amber-100 text-amber-600',  label: 'Unlock Request',        accent: 'bg-amber-50' };
      case 'free_learning_request':
        return { icon: <BookOpen size={14} className="text-purple-500" />, badge: 'bg-purple-100 text-purple-600', label: 'Free Access Request', accent: 'bg-purple-50' };
      case 'free_learning_accepted':
        return { icon: <Check size={14} className="text-green-500" />, badge: 'bg-green-100 text-green-600',  label: 'Access Granted',        accent: 'bg-green-50' };
      case 'free_learning_rejected':
        return { icon: <X size={14} className="text-red-400" />,       badge: 'bg-slate-100 text-slate-500',  label: 'Access Declined',       accent: '' };
      case 'visit':
        return { icon: <Eye size={14} className="text-slate-400" />,   badge: 'bg-slate-100 text-slate-500',  label: 'Profile Visit',         accent: '' };
      default:
        return { icon: <Bell size={14} className="text-slate-400" />,  badge: 'bg-slate-100 text-slate-500',  label: 'Notification',          accent: '' };
    }
  };

  const isUnread = (n) =>
    (n.type === 'exchange_request'      && n.status === 'pending') ||
    (n.type === 'unlock_request'        && n.status === 'pending') ||
    (n.type === 'free_learning_request' && n.status === 'pending') ||
    !n.read;

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      <aside className="hidden md:flex bg-white border-r border-slate-100 flex-col shadow-sm flex-shrink-0 w-64">
        <Sidebar />
      </aside>

      {sidebarOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-black/40" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-72 bg-white flex flex-col h-full shadow-2xl">
            <button onClick={() => setSidebarOpen(false)} className="absolute top-4 right-4 p-2 rounded-lg hover:bg-slate-100 text-slate-500">
              <X size={20} />
            </button>
            <Sidebar mobile onClose={() => setSidebarOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white border-b border-slate-100 px-4 md:px-6 py-3.5 flex items-center gap-4 flex-shrink-0 shadow-sm">
          <button onClick={() => setSidebarOpen(true)} className="md:hidden p-2 rounded-lg hover:bg-slate-100 text-slate-500">
            <Menu size={20} />
          </button>
          <div className="flex-1">
            {title && <h1 className="font-display font-bold text-slate-900 text-lg hidden md:block">{title}</h1>}
          </div>

          <div className="hidden md:flex items-center bg-slate-100 rounded-xl px-3 py-2 gap-2 w-64">
            <Search size={16} className="text-slate-400" />
            <input
              className="bg-transparent text-sm text-slate-600 placeholder-slate-400 outline-none flex-1"
              placeholder="Search skills, users..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onKeyDown={handleSearch}
            />
          </div>

          {/* Bell */}
          <div className="relative" ref={bellRef}>
            <button
              onClick={() => { setShowNotifs(!showNotifs); }}
              className="relative p-2.5 rounded-xl hover:bg-slate-100 text-slate-500 transition-colors"
            >
              <Bell size={20} />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 rounded-full text-white text-[10px] flex items-center justify-center font-bold">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {showNotifs && (
              <div className="absolute right-0 top-12 w-96 bg-white rounded-2xl shadow-xl border border-slate-100 z-50 overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50">
                  <p className="font-display font-bold text-slate-800">
                    Notifications
                    {unreadCount > 0 && (
                      <span className="ml-2 px-2 py-0.5 bg-red-100 text-red-600 text-xs rounded-full font-semibold">
                        {unreadCount} new
                      </span>
                    )}
                  </p>
                  <div className="flex items-center gap-2">
                    {unreadCount > 0 && (
                      <button onClick={handleMarkAllRead} className="text-xs text-blue-600 hover:underline font-medium">
                        Mark all read
                      </button>
                    )}
                    {notifications.length > 0 && (
                      <button onClick={() => setNotifications([])} className="text-xs text-slate-400 hover:text-red-500 font-medium">
                        Clear all
                      </button>
                    )}
                  </div>
                </div>

                <div className="max-h-[480px] overflow-y-auto divide-y divide-slate-50">
                  {displayNotifications.length === 0 ? (
                    <div className="py-12 text-center">
                      <Bell size={28} className="mx-auto mb-2 text-slate-200" />
                      <p className="text-sm text-slate-400 font-medium">No notifications yet</p>
                      <p className="text-xs text-slate-300 mt-1">Exchange requests will appear here</p>
                    </div>
                  ) : (
                    displayNotifications.map(notif => {
                      const meta       = notifMeta(notif.type);
                      const unread     = isUnread(notif);
                      const senderName = notif.fromName || notif.visitorName || notif.requesterName || notif.accepterName || '?';
                      const senderAvatar = notif.fromAvatar || notif.visitorAvatar || notif.requesterAvatar || notif.accepterAvatar || null;

                      return (
                        <div key={notif.id}
                          className={`px-4 py-3 hover:bg-slate-50 transition-colors ${unread ? (meta.accent || 'bg-blue-50') : ''}`}>
                          <div className="flex items-start gap-3">
                            {senderAvatar ? (
                              <img src={senderAvatar} alt={senderName} className="w-9 h-9 rounded-full object-cover flex-shrink-0 mt-0.5" />
                            ) : (
                              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white font-bold text-sm flex-shrink-0 mt-0.5">
                                {senderName.charAt(0).toUpperCase()}
                              </div>
                            )}

                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5 mb-1">
                                {meta.icon}
                                <span className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${meta.badge}`}>
                                  {meta.label}
                                </span>
                              </div>

                              <p className="text-sm text-slate-700 font-medium leading-snug">{notif.message}</p>
                              <p className="text-xs text-slate-400 mt-0.5">
                                {new Date(notif.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </p>

                              {/* Exchange Request */}
                              {notif.type === 'exchange_request' && notif.status === 'pending' && (
                                <div className="flex gap-2 mt-2">
                                  <button onClick={() => handleAcceptExchange(notif)}
                                    className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:bg-blue-700 transition">
                                    <Check size={12} /> Accept
                                  </button>
                                  <button onClick={() => handleDeclineExchange(notif)}
                                    className="flex items-center gap-1 px-3 py-1.5 bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg hover:bg-red-100 hover:text-red-600 transition">
                                    <X size={12} /> Decline
                                  </button>
                                </div>
                              )}

                              {/* ✅ Unlock Request — Accept / Decline from bell */}
                              {notif.type === 'unlock_request' && notif.status === 'pending' && (
                                <div className="flex gap-2 mt-2">
                                  <button onClick={() => handleAcceptUnlock(notif)}
                                    className="flex items-center gap-1 px-3 py-1.5 bg-amber-500 text-white text-xs font-semibold rounded-lg hover:bg-amber-600 transition">
                                    <Unlock size={12} /> Unlock
                                  </button>
                                  <button onClick={() => handleDeclineUnlock(notif)}
                                    className="flex items-center gap-1 px-3 py-1.5 bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg hover:bg-red-100 hover:text-red-600 transition">
                                    <X size={12} /> Decline
                                  </button>
                                </div>
                              )}

                              {/* Free Learning Request */}
                              {notif.type === 'free_learning_request' && notif.status === 'pending' && (
                                <div className="flex gap-2 mt-2">
                                  <button onClick={() => handleAcceptFreeLearning(notif)}
                                    className="flex items-center gap-1 px-3 py-1.5 bg-purple-600 text-white text-xs font-semibold rounded-lg hover:bg-purple-700 transition">
                                    <Check size={12} /> Allow
                                  </button>
                                  <button onClick={() => handleDeclineFreeLearning(notif)}
                                    className="flex items-center gap-1 px-3 py-1.5 bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg hover:bg-red-100 hover:text-red-600 transition">
                                    <X size={12} /> Decline
                                  </button>
                                </div>
                              )}

                              {notif.status === 'accepted' && (
                                <span className="inline-flex items-center gap-1 mt-2 px-2 py-1 bg-green-100 text-green-700 text-xs font-semibold rounded">
                                  <Check size={11} /> Accepted
                                </span>
                              )}
                              {notif.status === 'declined' && (
                                <span className="inline-flex items-center gap-1 mt-2 px-2 py-1 bg-slate-100 text-slate-500 text-xs rounded">
                                  Declined
                                </span>
                              )}
                            </div>

                            <button onClick={() => handleDismiss(notif.id)}
                              className="text-slate-300 hover:text-slate-500 transition p-0.5 flex-shrink-0" title="Dismiss">
                              <X size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {user?.avatar ? (
            <img src={user.avatar} alt={user?.name}
              className="w-9 h-9 rounded-full bg-blue-100 cursor-pointer border-2 border-slate-100 object-cover"
              onClick={() => navigate('/profile')} />
          ) : (
            <div onClick={() => navigate('/profile')}
              className="w-9 h-9 rounded-full bg-blue-400 flex items-center justify-center text-white font-bold cursor-pointer text-sm">
              {user?.name?.charAt(0) || '?'}
            </div>
          )}
        </header>

        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
