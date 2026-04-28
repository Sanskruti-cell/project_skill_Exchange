// frontend/src/pages/Chat.jsx
import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    Send, Search, Phone, ArrowLeft, Lock,
    PhoneOff, MicOff, Mic, MessageSquare,
    Users, Zap, CheckCheck, Check, Star, Unlock
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { useAuth }   from '../services/AuthContext';
import { useSocket } from '../services/SocketContext';
import { BASE_URL }  from '../services/api';

const FREE_LIMIT = 3;

function chatId(a, b) { return [a, b].sort().join('_'); }
function msgFingerprint(msg) {
    const text = msg.text || msg.message || '';
    return `${msg.chatId}|${msg.senderId}|${text}`;
}

function Avatar({ src, name, size = 10, online = false }) {
    return (
        <div className={`relative flex-shrink-0 w-${size} h-${size}`}>
            {src
                ? <img src={src} alt={name} className={`w-${size} h-${size} rounded-full object-cover`} />
                : <div
                    className={`w-${size} h-${size} rounded-full bg-brand-400 flex items-center justify-center text-white font-bold`}
                    style={{ fontSize: size < 10 ? 12 : 16 }}>
                    {name?.charAt(0)?.toUpperCase() || '?'}
                  </div>
            }
            {online && <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-400 rounded-full border-2 border-white" />}
        </div>
    );
}

function ContactItem({ contact, active, unread = 0, lastMsg, lastTime, isOnline, onClick }) {
    return (
        <button
            onClick={onClick}
            className={`w-full flex items-center gap-3 px-4 py-3.5 text-left transition-all ${
                active ? 'bg-brand-50 border-r-2 border-brand-500' : 'hover:bg-slate-50 border-r-2 border-transparent'
            }`}>
            <Avatar src={contact.avatar} name={contact.name} size={11} online={isOnline} />
            <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                    <p className={`font-semibold text-sm truncate ${active ? 'text-brand-700' : 'text-slate-800'}`}>
                        {contact.name || contact.email}
                    </p>
                    {lastTime && <p className="text-xs text-slate-400 flex-shrink-0 ml-1">{lastTime}</p>}
                </div>
                {lastMsg
                    ? <p className="text-xs text-slate-500 truncate mt-0.5">{lastMsg}</p>
                    : contact.bio && <p className="text-xs text-slate-400 truncate">{contact.bio}</p>
                }
            </div>
            {unread > 0 && (
                <span className="w-5 h-5 bg-brand-600 text-white text-xs font-bold rounded-full flex items-center justify-center flex-shrink-0">
                    {unread > 9 ? '9+' : unread}
                </span>
            )}
        </button>
    );
}

function normalizeMsg(msg) {
    return {
        ...msg,
        text:      msg.text || msg.message || '',
        timestamp: msg.timestamp || msg.createdAt || new Date().toISOString(),
    };
}

function Bubble({ msg: rawMsg, isSelf, avatar, name }) {
    const msg  = normalizeMsg(rawMsg);
    const text = msg.text;
    if (!text) return null;
    const rawDate = new Date(msg.timestamp);
    const time    = isNaN(rawDate.getTime()) ? '' : rawDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return (
        <div className={`flex items-end gap-2 mb-3 ${isSelf ? 'flex-row-reverse' : 'flex-row'}`}>
            {!isSelf && <Avatar src={avatar} name={name} size={7} />}
            <div className={`flex flex-col ${isSelf ? 'items-end' : 'items-start'} max-w-xs md:max-w-md`}>
                <div className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed shadow-sm ${
                    isSelf
                        ? 'bg-brand-600 text-white rounded-br-sm'
                        : 'bg-white text-slate-800 border border-slate-100 rounded-bl-sm'
                }`}>
                    {text}
                </div>
                <div className={`flex items-center gap-1 mt-1 ${isSelf ? 'flex-row-reverse' : ''}`}>
                    {time && <p className="text-xs text-slate-400 px-1">{time}</p>}
                    {isSelf && (msg.read
                        ? <CheckCheck size={12} className="text-brand-400" />
                        : <Check size={12} className="text-slate-400" />
                    )}
                </div>
            </div>
        </div>
    );
}

function LockBanner({ contact, myEmail, myName, myAvatar, status, onUnlocked }) {
    const navigate        = useNavigate();
    const [loading, setLoading] = useState(false);
    const [done,    setDone]    = useState(false);

    const requestUnlock = async () => {
        setLoading(true);
        try {
            const res  = await fetch(`${BASE_URL}/unlock/request`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    requesterEmail: myEmail, requesterName: myName, requesterAvatar: myAvatar,
                    recipientEmail: contact.email, recipientName: contact.name,
                }),
            });
            const data = await res.json();
            if (data.success) setDone(true);
        } catch { }
        finally { setLoading(false); }
    };

    if (status?.hasPendingRequest || done) {
        return (
            <div className="border-t bg-amber-50 px-4 py-3 flex items-center gap-2">
                <Send size={14} className="text-amber-600" />
                <p className="text-sm text-amber-700">
                    Unlock request sent — waiting for <strong>{contact.name?.split(' ')[0]}</strong> to respond.
                </p>
            </div>
        );
    }

    return (
        <div className="border-t bg-slate-50 px-4 py-4">
            <div className="flex items-center gap-2 mb-2">
                <Lock size={15} className="text-slate-500" />
                <p className="text-sm font-semibold text-slate-700">You've used your {FREE_LIMIT} free messages</p>
            </div>
            <p className="text-xs text-slate-400 mb-3">
                Request unlock from {contact.name?.split(' ')[0]}, or pay to continue.
            </p>
            <div className="flex gap-2">
                <button onClick={requestUnlock} disabled={loading}
                    className="flex-1 py-2 bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold rounded-xl disabled:opacity-50 transition-all">
                    {loading ? '…' : '🔓 Request Unlock'}
                </button>
                <button
                    onClick={() => navigate(`/upgrade?userId=${contact._id || contact.email}`)}
                    className="flex-1 py-2 border border-brand-300 text-brand-700 text-xs font-bold rounded-xl hover:bg-brand-50 transition-all">
                    💳 Pay to Unlock
                </button>
            </div>
        </div>
    );
}

function IncomingUnlockRequest({ request, onAccept, onReject }) {
    const [loading, setLoading] = useState(false);
    const handle = async (action) => {
        setLoading(true);
        try {
            const url  = `${BASE_URL}/unlock/${action}`;
            const body = action === 'accept'
                ? { requestId: request._id, recipientEmail: request.recipientEmail }
                : { requestId: request._id };
            const res  = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
            const data = await res.json();
            if (data.success) action === 'accept' ? onAccept?.() : onReject?.();
        } catch { }
        finally { setLoading(false); }
    };
    return (
        <div className="border-t bg-blue-50 px-4 py-3">
            <p className="text-sm font-semibold text-blue-800 mb-2">
                🔔 <strong>{request.requesterName}</strong> wants to unlock chat
            </p>
            <div className="flex gap-2">
                <button onClick={() => handle('accept')} disabled={loading}
                    className="flex-1 py-2 bg-green-600 text-white text-xs font-bold rounded-xl disabled:opacity-50">✅ Accept</button>
                <button onClick={() => handle('reject')} disabled={loading}
                    className="flex-1 py-2 bg-slate-200 text-slate-700 text-xs font-bold rounded-xl disabled:opacity-50">✗ Decline</button>
            </div>
        </div>
    );
}

function UpgradePopup({ contact, onClose, onFreeLearning, freeLearningRejected = false }) {
    const navigate = useNavigate();
    return (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-6">
                <div className="text-center">
                    <div className="w-14 h-14 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Lock size={28} className="text-amber-600" />
                    </div>
                    <h2 className="text-xl font-bold text-slate-900 mb-2">Message Limit Reached</h2>
                    <p className="text-sm text-slate-600 mb-6">
                        {freeLearningRejected
                            ? <>Free learning request was declined by <strong>{contact.name?.split(' ')[0]}</strong>. Upgrade to continue.</>  
                            : <>You've used your 3 free messages with <strong>{contact.name?.split(' ')[0]}</strong>. Choose an option:</>}
                    </p>
                </div>
                <div className="space-y-2 mb-4">
                    {/* ✅ FIX Bug 7: hide "Request Free Learning" if already rejected */}
                    {!freeLearningRejected && (
                        <button onClick={onFreeLearning}
                            className="w-full py-3 border border-brand-300 bg-brand-50 text-brand-700 font-semibold rounded-xl hover:bg-brand-100 transition-colors text-sm">
                            💡 Request Free Learning Access
                        </button>
                    )}
                    <button
                        onClick={() => navigate(`/upgrade?userId=${contact._id || contact.email}`)}
                        className="w-full py-3 bg-brand-600 text-white font-semibold rounded-xl hover:bg-brand-700 transition-colors text-sm">
                        ⭐ Upgrade to Premium
                    </button>
                </div>
                <button onClick={onClose} className="w-full py-2 text-slate-600 hover:text-slate-700 text-sm font-medium">Cancel</button>
            </div>
        </div>
    );
}

function FreeLearningModal({ contact, myEmail, myName, onClose, onRequest }) {
    const [loading, setLoading] = useState(false);
    const handleRequest = async () => {
        setLoading(true);
        try {
            const res  = await fetch(`${BASE_URL}/free-learning/request`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ requesterEmail: myEmail, requesterName: myName, recipientEmail: contact.email, recipientName: contact.name }),
            });
            const data = await res.json();
            if (data.success) { onRequest?.(); onClose(); }
        } catch (err) { console.error('Free learning request error:', err); }
        finally { setLoading(false); }
    };
    return (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-6">
                <div className="text-center">
                    <div className="w-14 h-14 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Star size={28} className="text-blue-600" />
                    </div>
                    <h2 className="text-xl font-bold text-slate-900 mb-2">Request Free Access</h2>
                    <p className="text-sm text-slate-600 mb-6">
                        Ask <strong>{contact.name?.split(' ')[0]}</strong> to let you chat for free.
                    </p>
                </div>
                <div className="flex gap-2">
                    <button onClick={onClose} disabled={loading}
                        className="flex-1 py-2.5 border border-slate-200 text-slate-700 font-semibold rounded-xl hover:bg-slate-50 transition-colors disabled:opacity-50">Cancel</button>
                    <button onClick={handleRequest} disabled={loading}
                        className="flex-1 py-2.5 bg-brand-600 text-white font-semibold rounded-xl hover:bg-brand-700 transition-colors disabled:opacity-50">
                        {loading ? '...' : 'Send Request'}
                    </button>
                </div>
            </div>
        </div>
    );
}

// ✅ FIX Bug 3: New component — renders inside User B's chat window when User A requests free learning.
//    Previously there was NO in-chat UI for User B to accept/reject a free learning request.
function IncomingFreeLearningRequest({ request, onAccept, onReject }) {
    const [loading, setLoading] = useState(false);
    const handle = async (action) => {
        setLoading(true);
        try {
            const url  = `${BASE_URL}/free-learning/${action}`;
            const body = action === 'accept'
                ? { requesterEmail: request.fromEmail, recipientEmail: request.recipientEmail }
                : { requesterEmail: request.fromEmail, recipientEmail: request.recipientEmail };
            const res  = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            });
            const data = await res.json();
            if (data.success) action === 'accept' ? onAccept?.() : onReject?.();
        } catch (err) { console.error('Free learning action error:', err); }
        finally { setLoading(false); }
    };
    return (
        <div className="border-t bg-blue-50 px-4 py-3 flex-shrink-0">
            <p className="text-sm font-semibold text-blue-800 mb-2">
                📚 <strong>{request.fromName}</strong> is requesting free learning access
            </p>
            <div className="flex gap-2">
                <button onClick={() => handle('accept')} disabled={loading}
                    className="flex-1 py-2 bg-green-600 text-white text-xs font-bold rounded-xl disabled:opacity-50">✅ Grant Free Access</button>
                <button onClick={() => handle('reject')} disabled={loading}
                    className="flex-1 py-2 bg-slate-200 text-slate-700 text-xs font-bold rounded-xl disabled:opacity-50">✗ Decline</button>
            </div>
        </div>
    );
}


export default function Chat() {
    const { contactId } = useParams();
    const navigate      = useNavigate();
    const { user }      = useAuth();
    const { emit, on, onlineUsers } = useSocket();

    const myEmail  = user?.email;
    const myName   = user?.name;
    const myAvatar = user?.avatar || null;

    // ✅ Only true DB premium flag — rating does NOT grant premium
    const myPremium = user?.isPremiumUser === true || user?.isPremium === true;

    const [contacts,     setContacts]     = useState([]);
    const [active,       setActive]       = useState(null);
    const [messages,     setMessages]     = useState([]);
    const [input,        setInput]        = useState('');
    const [search,       setSearch]       = useState('');
    const [loading,      setLoading]      = useState(true);
    const [sending,      setSending]      = useState(false);
    const [isTyping,     setIsTyping]     = useState(false);
    const [lastMsgs,     setLastMsgs]     = useState({});
    const [unreadMap,    setUnreadMap]    = useState({});

    const [mySentCount,  setMySentCount]  = useState(0);
    const [unlockedWith, setUnlockedWith] = useState([]);
    const [unlockStatus, setUnlockStatus] = useState(null);
    const [pendingReq,   setPendingReq]   = useState(null);
    const [showUpgradePopup,      setShowUpgradePopup]      = useState(false);
    const [showFreeLearningModal, setShowFreeLearningModal] = useState(false);
    const [freeLearningPending,   setFreeLearningPending]   = useState(false);
    // ✅ FIX Bug 7: track rejection so UpgradePopup hides "Request Free Learning"
    const [freeLearningRejected,  setFreeLearningRejected]  = useState(false);
    // ✅ FIX Bug 3: state for incoming free learning request (User B's side)
    const [incomingFreeLearningReq, setIncomingFreeLearningReq] = useState(null);

    const [inCall,       setInCall]       = useState(false);
    const [muted,        setMuted]        = useState(false);
    const [incomingCall, setIncomingCall] = useState(null);

    const endRef      = useRef(null);
    const typingTimer = useRef(null);
    const localStream = useRef(null);
    const peerConn    = useRef(null);
    const remoteAudio = useRef(null);
    const sentFingerprintsRef = useRef(new Set());

    // ✅ FIX: isUnlocked — no rating check, only real unlock signals
    const isUnlocked =
        myPremium ||
        unlockedWith.includes(active?.email) ||
        unlockStatus?.isUnlocked === true;

    const isLocked = !isUnlocked && mySentCount >= FREE_LIMIT;
    const freeLeft = Math.max(0, FREE_LIMIT - mySentCount);

    // ── Socket listeners ──────────────────────────────────────────────────────
    useEffect(() => {
        const c1 = on('receive_message', (raw) => {
            if (raw.senderId === myEmail) return;
            const msg = normalizeMsg(raw);
            const mid = msg.chatId || chatId(msg.senderId, msg.receiverId);
            const cur = active ? chatId(myEmail, active.email) : null;
            if (mid === cur) {
                setMessages(prev => {
                    const fp     = msgFingerprint(msg);
                    const exists = prev.some(m => m._id === msg._id) ||
                                   prev.some(m => !String(m._id).startsWith('temp_') && msgFingerprint(m) === fp);
                    if (exists) return prev;
                    return [...prev, msg];
                });
                setIsTyping(false);
            }
            const rawDate = new Date(msg.timestamp);
            const other   = msg.senderId === myEmail ? msg.receiverId : msg.senderId;
            setLastMsgs(p => ({
                ...p,
                [other]: {
                    text: msg.text,
                    time: isNaN(rawDate.getTime()) ? '' : rawDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                },
            }));
            if (msg.senderId !== myEmail && msg.senderId !== active?.email) {
                setUnreadMap(p => ({ ...p, [msg.senderId]: (p[msg.senderId] || 0) + 1 }));
            }
        });

        const c2 = on('user_typing', ({ from }) => {
            if (from === active?.email) {
                setIsTyping(true);
                clearTimeout(typingTimer.current);
                typingTimer.current = setTimeout(() => setIsTyping(false), 2500);
            }
        });

        const c3 = on('incoming_call',  ({ from, signal }) => setIncomingCall({ from, signal }));
        const c4 = on('call_accepted',  async (signal) => {
            await peerConn.current?.setRemoteDescription(new RTCSessionDescription(signal));
        });
        const c5 = on('call_ended', () => endCall());

        // ✅ chat_unlocked → update unlock state in real time
        const c6 = on('chat_unlocked', ({ unlockedBy }) => {
            if (active && [active.email, myEmail].includes(unlockedBy)) {
                setUnlockedWith(p => p.includes(active.email) ? p : [...p, active.email]);
                setUnlockStatus(p => ({ ...p, isUnlocked: true }));
            }
        });

        // ✅ unlock_request_rejected → redirect to upgrade
        const c6b = on('unlock_request_rejected', ({ toEmail }) => {
            if (toEmail === myEmail && active) {
                navigate(`/upgrade?userId=${active._id || active.email}`);
            }
        });

        const c7 = on('unlock_request_notification', (data) => {
            if (data.recipientEmail === myEmail && data.requesterEmail === active?.email) {
                setPendingReq({
                    _id:             data.requestId,
                    requesterEmail:  data.requesterEmail,
                    requesterName:   data.requesterName,
                    requesterAvatar: data.requesterAvatar,
                    recipientEmail:  data.recipientEmail,
                });
            }
        });

        const c8 = on('free_learning_accepted_notification', ({ accepterEmail, from, unlockedBy }) => {
            // ✅ handle both field names that backend might send
            const unlocker = accepterEmail || from || unlockedBy;
            if (unlocker === active?.email || active) {
                setUnlockedWith(p => p.includes(active.email) ? p : [...p, active.email]);
                setUnlockStatus(p => ({ ...p, isUnlocked: true }));
                setFreeLearningPending(false);
                setShowUpgradePopup(false);
            }
        });

        const c9 = on('free_learning_rejected_notification', () => {
            // ✅ FIX Bug 7: when free learning is rejected, mark it rejected and reopen
            //    popup with ONLY "Upgrade to Premium" visible
            setFreeLearningPending(false);
            setFreeLearningRejected(true);
            setShowUpgradePopup(true);
        });

        // ✅ FIX Bug 3: listen for free_learning_request_notification so User B
        //    sees an Accept/Reject panel inside the active chat window
        const c11 = on('free_learning_request_notification', (data) => {
            if (data.recipientEmail === myEmail && data.fromEmail === active?.email) {
                setIncomingFreeLearningReq({
                    fromEmail:      data.fromEmail,
                    fromName:       data.fromName,
                    fromAvatar:     data.fromAvatar,
                    recipientEmail: data.recipientEmail,
                });
            }
        });

        // ✅ FIX 3: NEW — listen to chat_blocked from socket
        //    When backend emits chat_blocked (via socket send_message path),
        //    show the upgrade popup so the flow works end-to-end
        const c10 = on('chat_blocked', ({ reason, requesterEmail, recipientEmail }) => {
            // Only act if this block is for our current chat
            if (requesterEmail === myEmail && recipientEmail === active?.email) {
                if (reason === 'message_limit_reached') {
                    setMySentCount(FREE_LIMIT); // sync count so isLocked becomes true
                    setShowUpgradePopup(true);
                }
            }
        });

        return () => { c1?.(); c2?.(); c3?.(); c4?.(); c5?.(); c6?.(); c6b?.(); c7?.(); c8?.(); c9?.(); c10?.(); c11?.(); };
    }, [active, myEmail, on, navigate]);

    // ── Load contacts ─────────────────────────────────────────────────────────
    useEffect(() => {
        if (!myEmail) return;
        const load = async () => {
            setLoading(true);
            try {
                const res  = await fetch(`${BASE_URL}/connections?email=${myEmail}`);
                const data = await res.json();
                if (!data.connections) return;
                if (data.unlockedWith) setUnlockedWith(data.unlockedWith);
                const resolved = await Promise.all(
                    data.connections.map(async (conn) => {
                        const other = conn.requesterEmail === myEmail ? conn.receiverEmail : conn.requesterEmail;
                        try {
                            const u = await (await fetch(`${BASE_URL}/user?email=${other}`)).json();
                            if (u.success && u.user) return u.user;
                        } catch { }
                        return { _id: other, email: other, name: other };
                    })
                );
                setContacts(resolved.filter(Boolean));
            } catch (e) { console.error(e); }
            finally { setLoading(false); }
        };
        load();
    }, [myEmail]);

    useEffect(() => {
        if (!contactId || !contacts.length) return;
        const found = contacts.find(c => c._id === contactId || c.email === contactId);
        if (found) setActive(found);
    }, [contactId, contacts]);

    // ── Load messages + unlock status ─────────────────────────────────────────
    useEffect(() => {
        if (!active?.email) return;
        const resolvedChatId = chatId(myEmail, active.email);
        sentFingerprintsRef.current.clear();

        const loadMessages = async () => {
            try {
                const res  = await fetch(`${BASE_URL}/messages?chatId=${resolvedChatId}&email=${myEmail}`);
                const data = await res.json();
                if (data.messages) setMessages(data.messages.map(m => normalizeMsg(m)));
                if (data.senderMessageCount != null) setMySentCount(data.senderMessageCount);
                setUnreadMap(p => ({ ...p, [active.email]: 0 }));
                emit('mark_read', { myEmail, contactEmail: active.email, chatId: resolvedChatId });
            } catch (e) { console.error(e); }
        };

        const loadUnlock = async () => {
            try {
                const res  = await fetch(`${BASE_URL}/unlock/check?email1=${myEmail}&email2=${active.email}`);
                const data = await res.json();
                if (data.success) {
                    setUnlockStatus(data);
                    if (data.isUnlocked && !unlockedWith.includes(active.email)) {
                        setUnlockedWith(p => [...p, active.email]);
                    }
                }
            } catch { }
        };

        const loadPending = async () => {
            try {
                const res  = await fetch(`${BASE_URL}/unlock/pending?email=${myEmail}`);
                const data = await res.json();
                if (data.success) {
                    setPendingReq(data.requests?.find(r => r.requesterEmail === active.email) || null);
                }
            } catch { }
        };

        setMessages([]);
        setMySentCount(0);
        setUnlockStatus(null);
        setPendingReq(null);
        // ✅ FIX Bug 3: clear incoming free learning request when switching contacts
        setIncomingFreeLearningReq(null);
        loadMessages();
        loadUnlock();
        loadPending();
    }, [active?.email]);

    useEffect(() => {
        endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    // ── Send ──────────────────────────────────────────────────────────────────
    const handleSend = useCallback(async () => {
        if (!input.trim() || !active || sending) return;
        if (isLocked) { setShowUpgradePopup(true); return; }

        const text = input.trim();
        const rid  = chatId(myEmail, active.email);
        setInput('');
        setSending(true);

        const tempId = `temp_${Date.now()}`;
        const optimisticMsg = {
            _id: tempId, chatId: rid, senderId: myEmail,
            receiverId: active.email, text, read: false, timestamp: new Date().toISOString(),
        };
        const fp = msgFingerprint(optimisticMsg);
        sentFingerprintsRef.current.add(fp);
        setMessages(p => [...p, optimisticMsg]);

        try {
            const res  = await fetch(`${BASE_URL}/send-message`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    senderEmail: myEmail, senderName: myName, senderAvatar: myAvatar,
                    receiverEmail: active.email, receiverName: active.name,
                    message: text, chatId: rid,
                }),
            });
            const data = await res.json();

            if (data.success) {
                if (data.message) {
                    const serverMsg = normalizeMsg(data.message);
                    setMessages(p => p.map(m => m._id === tempId ? serverMsg : m));
                } else {
                    setMessages(p => p.map(m => m._id === tempId ? { ...m, _id: `confirmed_${tempId}` } : m));
                }
                const newCount = data.senderMessageCount ?? mySentCount + 1;
                setMySentCount(newCount);
                // ✅ Show upgrade popup exactly when the 3rd message is sent and user is not unlocked
                if (newCount >= FREE_LIMIT && !isUnlocked) {
                    setTimeout(() => setShowUpgradePopup(true), 300);
                }
                setLastMsgs(p => ({
                    ...p,
                    [active.email]: {
                        text,
                        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    },
                }));
            } else {
                // ✅ Remove optimistic message on failure
                setMessages(p => p.filter(m => m._id !== tempId));
                sentFingerprintsRef.current.delete(fp);
                if (data.requiresUnlock) {
                    // ✅ Sync count from backend if available
                    if (data.senderMessageCount != null) setMySentCount(data.senderMessageCount);
                    else setMySentCount(FREE_LIMIT);
                    setShowUpgradePopup(true);
                }
            }
        } catch (e) {
            console.error(e);
            setMessages(p => p.filter(m => m._id !== tempId));
            sentFingerprintsRef.current.delete(fp);
        } finally {
            setSending(false);
        }
    }, [input, active, myEmail, myName, myAvatar, isLocked, isUnlocked, sending, mySentCount]);

    const handleChange = (e) => {
        setInput(e.target.value);
        if (active) emit('typing', { from: myEmail, to: active.email });
    };

    // ── Calls ─────────────────────────────────────────────────────────────────
    const startCall = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            localStream.current = stream;
            const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
            peerConn.current = pc;
            stream.getTracks().forEach(t => pc.addTrack(t, stream));
            pc.ontrack = (e) => { if (remoteAudio.current) remoteAudio.current.srcObject = e.streams[0]; };
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            emit('call_user', { to: active.email, from: myEmail, signal: offer });
            setInCall(true);
        } catch { alert('Could not access microphone.'); }
    };

    const answerCall = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            localStream.current = stream;
            const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
            peerConn.current = pc;
            stream.getTracks().forEach(t => pc.addTrack(t, stream));
            pc.ontrack = (e) => { if (remoteAudio.current) remoteAudio.current.srcObject = e.streams[0]; };
            await pc.setRemoteDescription(new RTCSessionDescription(incomingCall.signal));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            emit('answer_call', { to: incomingCall.from, signal: answer });
            setIncomingCall(null);
            setInCall(true);
        } catch (e) { console.error(e); }
    };

    const endCall = () => {
        localStream.current?.getTracks().forEach(t => t.stop());
        peerConn.current?.close();
        if (active) emit('end_call', { to: active.email });
        setInCall(false);
        setIncomingCall(null);
    };

    const filteredContacts = contacts.filter(c =>
        (c.name || c.email || '').toLowerCase().includes(search.toLowerCase())
    );
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

    return (
        <DashboardLayout title="Messages">
            <div className="flex h-full overflow-hidden bg-slate-50">
                <audio ref={remoteAudio} autoPlay />

                {/* Contact list */}
                <div className={`${active && isMobile ? 'hidden' : 'flex'} md:flex flex-col w-full md:w-80 bg-white border-r border-slate-100 flex-shrink-0`}>
                    <div className="p-4 border-b border-slate-100 bg-white">
                        <div className="flex items-center justify-between mb-3">
                            <h2 className="font-display font-bold text-slate-800 text-lg">Messages</h2>
                            {Object.values(unreadMap).reduce((a, b) => a + b, 0) > 0 && (
                                <span className="text-xs bg-brand-600 text-white font-bold px-2 py-0.5 rounded-full">
                                    {Object.values(unreadMap).reduce((a, b) => a + b, 0)} new
                                </span>
                            )}
                        </div>
                        <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus-within:border-brand-300 transition-colors">
                            <Search size={14} className="text-slate-400" />
                            <input value={search} onChange={e => setSearch(e.target.value)}
                                className="bg-transparent text-sm text-slate-700 placeholder-slate-400 outline-none flex-1"
                                placeholder="Search conversations..." />
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto divide-y divide-slate-50">
                        {loading ? (
                            <div className="p-4 space-y-4">
                                {[1,2,3,4].map(i => (
                                    <div key={i} className="flex items-center gap-3 animate-pulse">
                                        <div className="w-11 h-11 rounded-full bg-slate-200 flex-shrink-0" />
                                        <div className="flex-1">
                                            <div className="h-3.5 bg-slate-200 rounded w-2/3 mb-2" />
                                            <div className="h-3 bg-slate-100 rounded w-1/2" />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : filteredContacts.length === 0 ? (
                            <div className="flex flex-col items-center justify-center h-full py-16 px-6 text-center">
                                <div className="w-16 h-16 bg-brand-50 rounded-2xl flex items-center justify-center mb-4">
                                    <Users size={28} className="text-brand-400" />
                                </div>
                                <p className="font-semibold text-slate-700 mb-1 text-sm">No conversations yet</p>
                                <p className="text-xs text-slate-400 leading-relaxed">Accept an exchange request to start chatting.</p>
                                <button onClick={() => navigate('/matches')}
                                    className="mt-4 text-xs text-brand-600 font-bold hover:underline flex items-center gap-1">
                                    <Zap size={12} /> Find Matches
                                </button>
                            </div>
                        ) : filteredContacts.map(contact => (
                            <ContactItem
                                key={contact._id || contact.email}
                                contact={contact}
                                active={active?.email === contact.email}
                                isOnline={onlineUsers?.includes(contact.email)}
                                unread={unreadMap[contact.email] || 0}
                                lastMsg={lastMsgs[contact.email]?.text}
                                lastTime={lastMsgs[contact.email]?.time}
                                onClick={() => { setActive(contact); setUnreadMap(p => ({ ...p, [contact.email]: 0 })); }}
                            />
                        ))}
                    </div>
                </div>

                {/* Chat window */}
                {active ? (
                    <div className="flex-1 flex flex-col overflow-hidden">

                        {/* Top bar */}
                        <div className="bg-white border-b border-slate-100 px-4 py-3 flex items-center gap-3 shadow-sm flex-shrink-0">
                            <button onClick={() => setActive(null)} className="md:hidden p-1.5 rounded-lg hover:bg-slate-100 text-slate-500">
                                <ArrowLeft size={18} />
                            </button>
                            <Avatar src={active.avatar} name={active.name} size={10} online={onlineUsers?.includes(active.email)} />
                            <div className="flex-1 min-w-0">
                                <p className="font-semibold text-slate-800 text-sm truncate">{active.name || active.email}</p>
                                <p className="text-xs text-slate-400">
                                    {onlineUsers?.includes(active.email) ? '🟢 Online now' : 'Offline'}
                                    {active.bio && <><span className="ml-2 text-slate-300">·</span><span className="ml-1 truncate">{active.bio}</span></>}
                                </p>
                            </div>
                            {/* ✅ Premium badge: display only, does NOT affect unlock logic */}
                            {(active.isPremiumUser || active.isPremium) && (
                                <span className="flex items-center gap-1 px-2 py-1 bg-amber-50 border border-amber-200 text-amber-600 text-xs font-semibold rounded-full">
                                    ⭐ Premium
                                </span>
                            )}
                            {isLocked && !isUnlocked && (
                                <span className="flex items-center gap-1 px-2 py-1 bg-red-50 border border-red-200 text-red-600 text-xs font-semibold rounded-full">
                                    <Lock size={11} /> Locked
                                </span>
                            )}
                            {isUnlocked && (
                                <button onClick={inCall ? endCall : startCall}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-medium transition-all ${
                                        inCall ? 'bg-red-100 text-red-600 hover:bg-red-200' : 'bg-brand-50 text-brand-600 hover:bg-brand-100'
                                    }`}>
                                    {inCall ? <><PhoneOff size={15} /> End</> : <><Phone size={15} /> Call</>}
                                </button>
                            )}
                            {isUnlocked && (
                                <span className="flex items-center gap-1 px-2 py-1 bg-green-50 border border-green-200 text-green-700 text-xs font-semibold rounded-full">
                                    <Unlock size={11} /> Access Granted
                                </span>
                            )}
                        </div>

                        {incomingCall && (
                            <div className="bg-brand-700 text-white px-4 py-3 flex items-center justify-between flex-shrink-0">
                                <p className="text-sm font-medium">📞 Incoming call from {incomingCall.from}</p>
                                <div className="flex gap-2">
                                    <button onClick={answerCall} className="px-3 py-1.5 bg-green-400 text-white rounded-lg text-xs font-bold">Accept</button>
                                    <button onClick={endCall}    className="px-3 py-1.5 bg-red-400   text-white rounded-lg text-xs font-bold">Decline</button>
                                </div>
                            </div>
                        )}

                        {inCall && (
                            <div className="bg-green-50 border-b border-green-100 px-4 py-2 flex items-center justify-between flex-shrink-0">
                                <span className="text-sm font-medium text-green-700 flex items-center gap-2">
                                    <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                                    Call in progress with {active.name?.split(' ')[0]}
                                </span>
                                <button onClick={() => setMuted(!muted)}
                                    className="flex items-center gap-1 px-3 py-1 bg-white border border-green-200 text-green-700 rounded-lg text-xs font-medium">
                                    {muted ? <><MicOff size={13} /> Unmute</> : <><Mic size={13} /> Mute</>}
                                </button>
                            </div>
                        )}

                        {isUnlocked && (
                            <div className="bg-green-50 border-b border-green-200 px-4 py-2 flex items-center gap-2 flex-shrink-0">
                                <Unlock size={14} className="text-green-600" />
                                <p className="text-sm text-green-700 font-medium">Unlimited chat enabled</p>
                            </div>
                        )}

                        {freeLearningPending && (
                            <div className="bg-blue-50 border-b border-blue-200 px-4 py-2 flex-shrink-0">
                                <p className="text-sm text-blue-700 font-medium">
                                    ⏳ Waiting for {active.name?.split(' ')[0]} to respond to your free learning request...
                                </p>
                            </div>
                        )}

                        {pendingReq && (
                            <div className="flex-shrink-0">
                                <IncomingUnlockRequest
                                    request={pendingReq}
                                    onAccept={() => {
                                        setUnlockedWith(p => [...p, active.email]);
                                        setUnlockStatus({ isUnlocked: true });
                                        setPendingReq(null);
                                    }}
                                    onReject={() => setPendingReq(null)}
                                />
                            </div>
                        )}

                        {/* ✅ FIX Bug 3: show in-chat accept/reject for free learning request (User B's view) */}
                        {incomingFreeLearningReq && (
                            <div className="flex-shrink-0">
                                <IncomingFreeLearningRequest
                                    request={incomingFreeLearningReq}
                                    onAccept={() => {
                                        setUnlockedWith(p => [...p, active.email]);
                                        setUnlockStatus({ isUnlocked: true });
                                        setIncomingFreeLearningReq(null);
                                    }}
                                    onReject={() => setIncomingFreeLearningReq(null)}
                                />
                            </div>
                        )}

                        <div className="flex-1 overflow-y-auto px-4 pt-4 pb-2 space-y-1">
                            {messages.length === 0 ? (
                                <div className="flex flex-col items-center justify-center h-full text-center">
                                    <div className="text-5xl mb-3">👋</div>
                                    <p className="font-semibold text-slate-600 mb-1">Say hello to {active.name?.split(' ')[0]}!</p>
                                    <p className="text-xs text-slate-400">
                                        {isUnlocked
                                            ? 'Unlimited chat is enabled. Start your conversation!'
                                            : `You have ${freeLeft} free message${freeLeft !== 1 ? 's' : ''} to get started.`}
                                    </p>
                                </div>
                            ) : (
                                messages.map(msg => (
                                    <Bubble key={msg._id} msg={msg} isSelf={msg.senderId === myEmail} avatar={active.avatar} name={active.name} />
                                ))
                            )}
                            {isTyping && (
                                <div className="flex items-end gap-2 mb-2">
                                    <Avatar src={active.avatar} name={active.name} size={7} />
                                    <div className="bg-white border border-slate-100 rounded-2xl rounded-bl-sm px-4 py-3 shadow-sm">
                                        <div className="flex gap-1 items-center">
                                            {[0,1,2].map(i => (
                                                <div key={i} className="w-1.5 h-1.5 bg-brand-400 rounded-full animate-bounce"
                                                    style={{ animationDelay: `${i * 0.15}s` }} />
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}
                            <div ref={endRef} />
                        </div>

                        {isLocked ? (
                            <div className="flex-shrink-0">
                                <LockBanner
                                    contact={active} myEmail={myEmail} myName={myName} myAvatar={myAvatar}
                                    status={unlockStatus}
                                    onUnlocked={() => { setUnlockedWith(p => [...p, active.email]); setUnlockStatus({ isUnlocked: true }); }}
                                />
                            </div>
                        ) : (
                            <div className="bg-white border-t border-slate-100 px-4 py-3 flex-shrink-0">
                                {!isUnlocked && freeLeft > 0 && (
                                    <p className="text-xs text-center text-slate-400 mb-2">
                                        {freeLeft} free message{freeLeft !== 1 ? 's' : ''} remaining
                                    </p>
                                )}
                                <div className="flex items-center gap-2">
                                    <div className="flex-1 flex items-center gap-2 bg-slate-50 rounded-2xl px-4 py-2.5 border border-slate-200 focus-within:border-brand-300 focus-within:ring-2 focus-within:ring-brand-100 transition-all">
                                        <input
                                            value={input} onChange={handleChange}
                                            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleSend())}
                                            disabled={sending}
                                            className="flex-1 bg-transparent text-sm text-slate-700 placeholder-slate-400 outline-none py-0.5 disabled:opacity-50"
                                            placeholder={`Message ${active.name?.split(' ')[0] || 'them'}…`}
                                        />
                                        <button onClick={handleSend} disabled={!input.trim() || sending}
                                            className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition-all ${
                                                input.trim() && !sending
                                                    ? 'bg-brand-600 text-white hover:bg-brand-700 shadow-sm'
                                                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                                            }`}>
                                            <Send size={15} />
                                        </button>
                                    </div>
                                </div>
                                <p className="text-xs text-center text-slate-300 mt-1.5">Enter to send · Shift+Enter for new line</p>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="hidden md:flex flex-1 items-center justify-center bg-slate-50">
                        <div className="text-center max-w-sm">
                            <div className="w-20 h-20 bg-white rounded-2xl shadow-sm flex items-center justify-center mx-auto mb-4 border border-slate-100">
                                <MessageSquare size={36} className="text-brand-400" />
                            </div>
                            <h3 className="font-display font-bold text-xl text-slate-700 mb-2">Your messages</h3>
                            <p className="text-slate-400 text-sm leading-relaxed">Select a conversation or visit someone's profile to start chatting.</p>
                            <button onClick={() => navigate('/matches')}
                                className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 bg-brand-600 text-white text-sm font-semibold rounded-xl hover:bg-brand-700 transition-all shadow-sm">
                                <Zap size={16} /> Find People to Chat With
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {showUpgradePopup && active && (
                <UpgradePopup
                    contact={active}
                    freeLearningRejected={freeLearningRejected}
                    onClose={() => setShowUpgradePopup(false)}
                    onFreeLearning={() => { setShowUpgradePopup(false); setShowFreeLearningModal(true); }}
                />
            )}

            {showFreeLearningModal && active && (
                <FreeLearningModal
                    contact={active} myEmail={myEmail} myName={myName}
                    onClose={() => setShowFreeLearningModal(false)}
                    onRequest={() => setFreeLearningPending(true)}
                />
            )}
        </DashboardLayout>
    );
}
