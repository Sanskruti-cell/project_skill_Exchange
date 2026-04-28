// frontend/src/services/SocketContext.jsx
import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext(null);
const NOTIF_KEY = 'skillswap_notifications';

function loadSavedNotifications() {
    try { const raw = localStorage.getItem(NOTIF_KEY); return raw ? JSON.parse(raw) : []; }
    catch { return []; }
}
function persistNotifications(notifs) {
    try { localStorage.setItem(NOTIF_KEY, JSON.stringify(notifs.slice(0, 50))); } catch { }
}

export function SocketProvider({ children }) {
    const { user }    = useAuth();
    const socketRef   = useRef(null);
    const [socketReady,     setSocketReady]     = useState(false);
    const [onlineUsers,     setOnlineUsers]     = useState([]);
    const [notifications,   setNotificationsRaw] = useState(loadSavedNotifications);
    const pendingListeners  = useRef([]);

    const setNotifications = useCallback((updaterOrValue) => {
        setNotificationsRaw(prev => {
            const next = typeof updaterOrValue === 'function' ? updaterOrValue(prev) : updaterOrValue;
            persistNotifications(next);
            return next;
        });
    }, []);

    useEffect(() => {
        const email = user?.email || (() => {
            try { return JSON.parse(localStorage.getItem('user') || '{}')?.email; } catch { return null; }
        })();

        if (!email) {
            if (socketRef.current) { socketRef.current.disconnect(); socketRef.current = null; setSocketReady(false); }
            return;
        }
        if (socketRef.current) { socketRef.current.disconnect(); socketRef.current = null; setSocketReady(false); }

        const socket = io('http://localhost:8000', {
            transports: ['websocket', 'polling'],
            reconnection: true, reconnectionDelay: 1000, reconnectionDelayMax: 5000,
            reconnectionAttempts: 10, forceNew: true, autoConnect: true, path: '/socket.io/',
        });
        socketRef.current = socket;

        const handleConnect = () => {
            socket.emit('user_online', email);
            setSocketReady(true);
            if (pendingListeners.current.length > 0) {
                pendingListeners.current.forEach(({ event, handler }) => socket.on(event, handler));
                pendingListeners.current = [];
            }
        };
        const handleDisconnect = (reason) => { setSocketReady(false); };
        const handleOnlineUsers = (users) => setOnlineUsers(users);

        const handleExchangeRequest = (data) => {
            setNotifications(prev => {
                const fiveSecondsAgo = Date.now() - 5000;
                const recentDup = prev.some(n =>
                    n.type === 'exchange_request' && n.fromEmail === data.fromEmail &&
                    n.status === 'pending' && n.id > fiveSecondsAgo
                );
                if (recentDup) return prev;
                return [{ ...data, id: Date.now(), type: 'exchange_request', status: 'pending', read: false }, ...prev.slice(0, 49)];
            });
        };

        const handleExchangeAccepted = (data) => {
            setNotifications(prev => [
                { ...data, id: Date.now(), type: 'exchange_accepted', read: false },
                ...prev.slice(0, 49),
            ]);
        };

        const handleProfileVisit = (data) => {
            setNotifications(prev => [
                { ...data, id: Date.now(), type: 'visit', read: false, priority: 'low' },
                ...prev.slice(0, 49),
            ]);
        };

        const handleUnlockRequest = (data) => {
            setNotifications(prev => {
                const exists = prev.some(n =>
                    n.type === 'unlock_request' && n.requesterEmail === data.requesterEmail && n.status === 'pending'
                );
                if (exists) return prev;
                return [
                    { ...data, id: Date.now(), type: 'unlock_request', status: 'pending', read: false },
                    ...prev.slice(0, 49),
                ];
            });
        };

        // ✅ FIX 3: register chat_unlocked so the chat window unlocks in real-time
        // without a page refresh after payment or unlock acceptance
        const handleChatUnlocked = (data) => {
            setNotifications(prev => [
                { ...data, id: Date.now(), type: 'chat_unlocked', read: false },
                ...prev.slice(0, 49),
            ]);
        };

        const handleUnlockRejected = (data) => {
            setNotifications(prev => [
                { ...data, id: Date.now(), type: 'unlock_rejected', read: false },
                ...prev.slice(0, 49),
            ]);
        };

        const handleFreeLearningRequest  = (data) => {
            setNotifications(prev => [{ ...data, id: Date.now(), type: 'free_learning_request',  status: 'pending', read: false }, ...prev.slice(0, 49)]);
        };
        const handleFreeLearningAccepted = (data) => {
            setNotifications(prev => [{ ...data, id: Date.now(), type: 'free_learning_accepted', read: false }, ...prev.slice(0, 49)]);
        };
        const handleFreeLearningRejected = (data) => {
            setNotifications(prev => [{ ...data, id: Date.now(), type: 'free_learning_rejected', read: false }, ...prev.slice(0, 49)]);
        };

        socket.on('connect',                               handleConnect);
        socket.on('disconnect',                            handleDisconnect);
        socket.on('connect_error', (e) =>                 console.error('❌ Connect error:', e.message));
        socket.on('online_users',                          handleOnlineUsers);
        socket.on('exchange_request_notification',         handleExchangeRequest);
        socket.on('exchange_request_accepted_notification',handleExchangeAccepted);
        socket.on('profile_visit_notification',            handleProfileVisit);
        socket.on('unlock_request_notification',           handleUnlockRequest);
        socket.on('chat_unlocked',                         handleChatUnlocked);        // ✅ FIX 3
        socket.on('unlock_request_rejected',               handleUnlockRejected);      // ✅ FIX 3
        socket.on('free_learning_request_notification',    handleFreeLearningRequest);
        socket.on('free_learning_accepted_notification',   handleFreeLearningAccepted);
        socket.on('free_learning_rejected_notification',   handleFreeLearningRejected);

        return () => {
            socket.off('connect',                               handleConnect);
            socket.off('disconnect',                            handleDisconnect);
            socket.off('online_users',                          handleOnlineUsers);
            socket.off('exchange_request_notification',         handleExchangeRequest);
            socket.off('exchange_request_accepted_notification',handleExchangeAccepted);
            socket.off('profile_visit_notification',            handleProfileVisit);
            socket.off('unlock_request_notification',           handleUnlockRequest);
            socket.off('chat_unlocked',                         handleChatUnlocked);
            socket.off('unlock_request_rejected',               handleUnlockRejected);
            socket.off('free_learning_request_notification',    handleFreeLearningRequest);
            socket.off('free_learning_accepted_notification',   handleFreeLearningAccepted);
            socket.off('free_learning_rejected_notification',   handleFreeLearningRejected);
            socket.disconnect();
            socketRef.current = null;
            setSocketReady(false);
            pendingListeners.current = [];
        };
    }, [user?.email, setNotifications]);

    const emit = useCallback((event, data) => {
        const socket = socketRef.current;
        if (!socket) { console.error('❌ Socket not initialized'); return; }
        if (socket.connected) { socket.emit(event, data); return; }
        const timer = setInterval(() => {
            if (socketRef.current?.connected) { socketRef.current.emit(event, data); clearInterval(timer); }
        }, 300);
        setTimeout(() => clearInterval(timer), 6000);
    }, []);

    const on = useCallback((event, handler) => {
        const socket = socketRef.current;
        if (socket) { socket.on(event, handler); return () => socket.off(event, handler); }
        const entry = { event, handler };
        pendingListeners.current.push(entry);
        return () => {
            pendingListeners.current = pendingListeners.current.filter(e => e !== entry);
            socketRef.current?.off(event, handler);
        };
    }, []);

    return (
        <SocketContext.Provider value={{ socket: socketRef.current, socketReady, emit, on, onlineUsers, notifications, setNotifications }}>
            {children}
        </SocketContext.Provider>
    );
}

export const useSocket = () => {
    const ctx = useContext(SocketContext);
    if (!ctx) throw new Error('useSocket must be inside SocketProvider');
    return ctx;
};