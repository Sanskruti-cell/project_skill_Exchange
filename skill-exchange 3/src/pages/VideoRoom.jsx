import { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Mic, MicOff, Video, VideoOff, PhoneOff, Users,
  Monitor, MonitorOff, PenLine, X, Eraser, Minus
} from 'lucide-react';
import { useSocket } from '../services/SocketContext';
import { BASE_URL } from '../services/api';

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

// ─── Remote video tile ───────────────────────────────────────────────────────
function RemoteVideo({ stream, name, isHost, micOn, camOn }) {
  const videoRef = useRef(null);
  useEffect(() => {
    if (videoRef.current && stream) videoRef.current.srcObject = stream;
  }, [stream]);

  return (
    <div className="relative bg-slate-800 rounded-xl overflow-hidden flex items-center justify-center aspect-video">
      {camOn !== false
        ? <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
        : (
          <div className="flex flex-col items-center gap-2">
            <div className="w-16 h-16 rounded-full bg-slate-600 flex items-center justify-center text-2xl font-bold text-white">
              {name.charAt(0).toUpperCase()}
            </div>
            <p className="text-slate-400 text-sm">Camera off</p>
          </div>
        )
      }
      <div className="absolute bottom-2 left-2 flex items-center gap-1.5">
        <span className="bg-black/60 text-white text-xs px-2 py-0.5 rounded-full font-medium">{name}</span>
        {isHost && <span className="bg-brand-600 text-white text-xs px-2 py-0.5 rounded-full font-bold">HOST</span>}
        {micOn === false && (
          <span className="bg-red-500/80 text-white px-1.5 py-0.5 rounded-full flex items-center">
            <MicOff size={10} />
          </span>
        )}
      </div>
    </div>
  );
}

// ─── Whiteboard ──────────────────────────────────────────────────────────────
function Whiteboard({ socket, roomId }) {
  const canvasRef = useRef(null);
  const isDrawing = useRef(false);
  const lastPos = useRef(null);
  const [tool, setTool] = useState('pen');   // pen | eraser
  const [color, setColor] = useState('#ffffff');
  const [size, setSize] = useState(3);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, []);

  // Receive remote drawing events
  useEffect(() => {
    if (!socket) return;
    const handler = ({ from, to, color: c, size: s, tool: t }) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      ctx.strokeStyle = t === 'eraser' ? '#1e293b' : c;
      ctx.lineWidth = t === 'eraser' ? s * 4 : s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(from.x * canvas.width, from.y * canvas.height);
      ctx.lineTo(to.x * canvas.width, to.y * canvas.height);
      ctx.stroke();
    };
    socket.on('whiteboard_draw', handler);
    return () => socket.off('whiteboard_draw', handler);
  }, [socket]);

  const getPos = (e, canvas) => {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: (clientX - rect.left) / canvas.width,
      y: (clientY - rect.top) / canvas.height,
    };
  };

  const draw = (from, to) => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.strokeStyle = tool === 'eraser' ? '#1e293b' : color;
    ctx.lineWidth = tool === 'eraser' ? size * 4 : size;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(from.x * canvas.width, from.y * canvas.height);
    ctx.lineTo(to.x * canvas.width, to.y * canvas.height);
    ctx.stroke();
    socket?.emit('whiteboard_draw', { roomId, from, to, color, size, tool });
  };

  const onStart = (e) => {
    isDrawing.current = true;
    lastPos.current = getPos(e, canvasRef.current);
  };

  const onMove = (e) => {
    if (!isDrawing.current) return;
    e.preventDefault();
    const pos = getPos(e, canvasRef.current);
    draw(lastPos.current, pos);
    lastPos.current = pos;
  };

  const onEnd = () => { isDrawing.current = false; lastPos.current = null; };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    socket?.emit('whiteboard_clear', { roomId });
  };

  const colors = ['#ffffff', '#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ec4899'];
  const sizes = [2, 4, 8, 14];

  return (
    <div className="flex flex-col h-full bg-slate-900">
      {/* Toolbar */}
      <div className="flex items-center gap-3 px-4 py-2 bg-slate-800 border-b border-slate-700 flex-wrap">
        {/* Tools */}
        <div className="flex gap-1">
          <button onClick={() => setTool('pen')}
            className={`p-2 rounded-lg transition-colors ${tool === 'pen' ? 'bg-brand-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}
            title="Pen">
            <PenLine size={16} />
          </button>
          <button onClick={() => setTool('eraser')}
            className={`p-2 rounded-lg transition-colors ${tool === 'eraser' ? 'bg-brand-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}
            title="Eraser">
            <Eraser size={16} />
          </button>
        </div>

        <div className="w-px h-6 bg-slate-600" />

        {/* Colors */}
        <div className="flex gap-1.5 items-center">
          {colors.map(c => (
            <button key={c} onClick={() => { setColor(c); setTool('pen'); }}
              className={`w-6 h-6 rounded-full border-2 transition-transform hover:scale-110 ${color === c && tool === 'pen' ? 'border-white scale-125' : 'border-transparent'}`}
              style={{ backgroundColor: c }} />
          ))}
        </div>

        <div className="w-px h-6 bg-slate-600" />

        {/* Brush sizes */}
        <div className="flex gap-1.5 items-center">
          {sizes.map(s => (
            <button key={s} onClick={() => setSize(s)}
              className={`flex items-center justify-center w-7 h-7 rounded-lg transition-colors ${size === s ? 'bg-brand-600' : 'bg-slate-700 hover:bg-slate-600'}`}>
              <div className="bg-white rounded-full" style={{ width: s + 2, height: s + 2 }} />
            </button>
          ))}
        </div>

        <div className="w-px h-6 bg-slate-600" />

        <button onClick={clearCanvas}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded-lg text-xs font-medium transition-colors">
          <Eraser size={13} /> Clear All
        </button>

        <span className="ml-auto text-xs text-slate-400">Draw together in real-time</span>
      </div>

      {/* Canvas */}
      <div className="flex-1 relative">
        <canvas
          ref={canvasRef}
          className="w-full h-full cursor-crosshair touch-none"
          onMouseDown={onStart}
          onMouseMove={onMove}
          onMouseUp={onEnd}
          onMouseLeave={onEnd}
          onTouchStart={onStart}
          onTouchMove={onMove}
          onTouchEnd={onEnd}
        />
      </div>
    </div>
  );
}

// ─── Main VideoRoom ──────────────────────────────────────────────────────────
export default function VideoRoom() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const { socket } = useSocket();

  const userData = JSON.parse(localStorage.getItem('user') || '{}');
  const myEmail = userData?.email || '';
  const myName = userData?.name || 'You';
  const myAvatar = userData?.avatar || null;

  // Class info + timer
  const [classInfo, setClassInfo] = useState(null);
  const [timeLeft, setTimeLeft] = useState(null);
  const [isHost, setIsHost] = useState(false);

  // Media state
  const [localStream, setLocalStream] = useState(null);
  const [screenStream, setScreenStream] = useState(null);
  const [camOn, setCamOn] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);
  const localVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);

  // Peers: socketId -> { pc, stream, name, email, isHost, camOn, micOn }
  const [peers, setPeers] = useState({});
  const peersRef = useRef({});

  // Active tab: 'video' | 'whiteboard'
  const [activeTab, setActiveTab] = useState('video');
  const [showParticipants, setShowParticipants] = useState(true);

  // ── Fetch class info ────────────────────────────────────────────────────
  useEffect(() => {
    const fetchClass = async () => {
      try {
        const res = await fetch(`${BASE_URL}/live-classes`);
        const data = await res.json();
        const cls = data.classes?.find(c => c._id === roomId);
        if (cls) {
          setClassInfo(cls);
          setIsHost(cls.hostEmail === myEmail);
          const end = new Date(`${cls.date}T${cls.time || '00:00'}`).getTime() + (parseInt(cls.duration) || 60) * 60000;
          setTimeLeft(Math.max(0, Math.floor((end - Date.now()) / 1000)));
        }
      } catch (e) { console.error(e); }
    };
    fetchClass();
  }, [roomId]);

  // ── Timer countdown ─────────────────────────────────────────────────────
  useEffect(() => {
    if (timeLeft === null || timeLeft <= 0) return;
    const t = setInterval(() => setTimeLeft(s => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [timeLeft]);

  const fmt = (s) => {
    if (s === null) return '--:--:--';
    return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60]
      .map(n => String(n).padStart(2, '0')).join(':');
  };

  // ── Get camera + mic ───────────────────────────────────────────────────
  useEffect(() => {
    const getMedia = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        setLocalStream(stream);
        localStreamRef.current = stream;
        if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      } catch {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ video: false, audio: true });
          setLocalStream(stream);
          localStreamRef.current = stream;
          setCamOn(false);
        } catch { console.error('No media access'); }
      }
    };
    getMedia();
    return () => localStreamRef.current?.getTracks().forEach(t => t.stop());
  }, []);

  // ── Create RTCPeerConnection ────────────────────────────────────────────
  const createPeer = useCallback((toSocketId, isInitiator, remoteName, remoteEmail, remoteIsHost) => {
    if (peersRef.current[toSocketId]) return peersRef.current[toSocketId].pc;

    const pc = new RTCPeerConnection(ICE_SERVERS);

    // Add local tracks
    (screenStreamRef.current || localStreamRef.current)?.getTracks().forEach(track => {
      pc.addTrack(track, screenStreamRef.current || localStreamRef.current);
    });

    // ★ Remote video arrives here
    pc.ontrack = ({ streams: [remoteStream] }) => {
      setPeers(prev => ({
        ...prev,
        [toSocketId]: { ...prev[toSocketId], stream: remoteStream, name: remoteName, email: remoteEmail, isHost: remoteIsHost },
      }));
    };

    // ICE candidates
    pc.onicecandidate = ({ candidate }) => {
      if (candidate) socket?.emit('webrtc_ice_candidate', { candidate, toSocketId, roomId });
    };

    peersRef.current[toSocketId] = { pc, name: remoteName, email: remoteEmail, isHost: remoteIsHost };
    setPeers(prev => ({ ...prev, [toSocketId]: { pc, stream: null, name: remoteName, email: remoteEmail, isHost: remoteIsHost, camOn: true, micOn: true } }));

    // Initiator sends offer immediately
    if (isInitiator) {
      pc.createOffer()
        .then(offer => pc.setLocalDescription(offer))
        .then(() => socket?.emit('webrtc_offer', { offer: pc.localDescription, toSocketId, roomId }))
        .catch(console.error);
    }

    return pc;
  }, [socket, roomId]);

  // ── Socket event handlers ──────────────────────────────────────────────
  useEffect(() => {
    if (!socket || !localStream) return;

    socket.emit('join_room', { roomId, userEmail: myEmail, userName: myName, userAvatar: myAvatar });

    // New user joined → we initiate
    socket.on('user_joined', ({ socketId, name, email, isHost: rh }) => {
      if (socketId === socket.id) return;
      createPeer(socketId, true, name, email, rh);
    });

    // Got offer → send answer
    socket.on('webrtc_offer', async ({ offer, fromSocketId }) => {
      const name = peersRef.current[fromSocketId]?.name || 'Participant';
      const pc = createPeer(fromSocketId, false, name, '', false);
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit('webrtc_answer', { answer: pc.localDescription, toSocketId: fromSocketId, roomId });
    });

    // Got answer
    socket.on('webrtc_answer', async ({ answer, fromSocketId }) => {
      const peer = peersRef.current[fromSocketId];
      if (peer?.pc) await peer.pc.setRemoteDescription(new RTCSessionDescription(answer)).catch(console.error);
    });

    // ICE candidate
    socket.on('webrtc_ice_candidate', async ({ candidate, fromSocketId }) => {
      const peer = peersRef.current[fromSocketId];
      if (peer?.pc && candidate) await peer.pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(console.error);
    });

    // User left
    socket.on('user_left', ({ socketId }) => {
      peersRef.current[socketId]?.pc.close();
      delete peersRef.current[socketId];
      setPeers(prev => { const u = { ...prev }; delete u[socketId]; return u; });
    });

    // Camera/mic toggle from others
    socket.on('camera_toggled', ({ socketId, enabled }) => {
      setPeers(prev => prev[socketId] ? { ...prev, [socketId]: { ...prev[socketId], camOn: enabled } } : prev);
    });
    socket.on('mic_toggled', ({ socketId, enabled }) => {
      setPeers(prev => prev[socketId] ? { ...prev, [socketId]: { ...prev[socketId], micOn: enabled } } : prev);
    });

    return () => {
      socket.emit('leave_room', { roomId, userName: myName });
      ['user_joined', 'webrtc_offer', 'webrtc_answer', 'webrtc_ice_candidate', 'user_left', 'camera_toggled', 'mic_toggled'].forEach(e => socket.off(e));
      Object.values(peersRef.current).forEach(({ pc }) => pc.close());
      peersRef.current = {};
      setPeers({});
    };
  }, [socket, localStream, roomId, myEmail, myName, createPeer]);

  // ── Toggle camera ──────────────────────────────────────────────────────
  const toggleCam = () => {
    const t = localStreamRef.current?.getVideoTracks()[0];
    if (t) { t.enabled = !t.enabled; setCamOn(t.enabled); socket?.emit('camera_toggled', { roomId, enabled: t.enabled, userName: myName }); }
  };

  // ── Toggle mic ─────────────────────────────────────────────────────────
  const toggleMic = () => {
    const t = localStreamRef.current?.getAudioTracks()[0];
    if (t) { t.enabled = !t.enabled; setMicOn(t.enabled); socket?.emit('mic_toggled', { roomId, enabled: t.enabled, userName: myName }); }
  };

  // ── Screen share ───────────────────────────────────────────────────────
  const toggleScreenShare = async () => {
    if (screenSharing) {
      // Stop screen share, revert to camera
      screenStreamRef.current?.getTracks().forEach(t => t.stop());
      screenStreamRef.current = null;
      setScreenStream(null);
      setScreenSharing(false);
      if (localVideoRef.current) localVideoRef.current.srcObject = localStreamRef.current;
      // Replace track in all peers
      const videoTrack = localStreamRef.current?.getVideoTracks()[0];
      if (videoTrack) {
        Object.values(peersRef.current).forEach(({ pc }) => {
          const sender = pc.getSenders().find(s => s.track?.kind === 'video');
          sender?.replaceTrack(videoTrack);
        });
      }
    } else {
      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
        screenStreamRef.current = stream;
        setScreenStream(stream);
        setScreenSharing(true);
        if (localVideoRef.current) localVideoRef.current.srcObject = stream;
        // Replace track in all peers
        const videoTrack = stream.getVideoTracks()[0];
        Object.values(peersRef.current).forEach(({ pc }) => {
          const sender = pc.getSenders().find(s => s.track?.kind === 'video');
          sender?.replaceTrack(videoTrack);
        });
        // Auto-stop when browser stops sharing
        videoTrack.onended = () => toggleScreenShare();
      } catch (e) {
        if (e.name !== 'NotAllowedError') console.error(e);
      }
    }
  };

  // ── Leave ──────────────────────────────────────────────────────────────
  const leaveRoom = () => {
    socket?.emit('leave_room', { roomId, userName: myName });
    localStreamRef.current?.getTracks().forEach(t => t.stop());
    screenStreamRef.current?.getTracks().forEach(t => t.stop());
    Object.values(peersRef.current).forEach(({ pc }) => pc.close());
    navigate('/live-classes');
  };

  // ── Participants list ──────────────────────────────────────────────────
  const participants = [
    { id: 'me', name: myName, isHost, isMe: true, camOn, micOn },
    ...Object.entries(peers).map(([id, p]) => ({ id, name: p.name || 'Participant', isHost: p.isHost, isMe: false, camOn: p.camOn !== false, micOn: p.micOn !== false })),
  ];

  const remotePeers = Object.entries(peers);
  const totalVideos = 1 + remotePeers.length;
  const gridClass = totalVideos === 1 ? 'grid-cols-1' : totalVideos === 2 ? 'grid-cols-1 md:grid-cols-2' : totalVideos <= 4 ? 'grid-cols-2' : 'grid-cols-3';

  return (
    <div className="flex flex-col h-screen bg-slate-900 text-white overflow-hidden">

      {/* ── Top bar ── */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-slate-800 border-b border-slate-700 flex-shrink-0">
        <div className="flex items-center gap-4">
          <div>
            <h1 className="font-bold text-white text-sm leading-tight">{classInfo?.title || 'Live Class'}</h1>
            <p className="text-slate-400 text-xs">{classInfo?.skill || ''}</p>
          </div>
          {/* Tab switcher */}
          <div className="flex bg-slate-700 rounded-lg p-0.5">
            <button onClick={() => setActiveTab('video')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all flex items-center gap-1.5 ${activeTab === 'video' ? 'bg-slate-900 text-white' : 'text-slate-400 hover:text-white'}`}>
              <Video size={13} /> Video
            </button>
            <button onClick={() => setActiveTab('whiteboard')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all flex items-center gap-1.5 ${activeTab === 'whiteboard' ? 'bg-slate-900 text-white' : 'text-slate-400 hover:text-white'}`}>
              <PenLine size={13} /> Whiteboard
            </button>
          </div>
        </div>
        <div className="font-mono text-base font-bold tabular-nums text-white">{fmt(timeLeft)}</div>
      </div>

      {/* ── Main area ── */}
      <div className="flex flex-1 overflow-hidden">

        {/* ── Video grid OR Whiteboard ── */}
        <div className="flex-1 overflow-hidden">
          {activeTab === 'video' ? (
            <div className="p-3 h-full overflow-y-auto">
              <div className={`grid ${gridClass} gap-3`}>
                {/* My video */}
                <div className="relative bg-slate-800 rounded-xl overflow-hidden flex items-center justify-center aspect-video">
                  <video ref={localVideoRef} autoPlay muted playsInline
                    className={`w-full h-full object-cover ${!camOn && !screenSharing ? 'hidden' : ''}`} />
                  {!camOn && !screenSharing && (
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-16 h-16 rounded-full bg-brand-600 flex items-center justify-center text-2xl font-bold">
                        {myName.charAt(0).toUpperCase()}
                      </div>
                      <p className="text-slate-400 text-sm">Camera off</p>
                    </div>
                  )}
                  <div className="absolute bottom-2 left-2 flex items-center gap-1.5">
                    <span className="bg-black/60 text-white text-xs px-2 py-0.5 rounded-full font-medium">
                      You {screenSharing && '· 📺 Screen'}
                    </span>
                    {isHost && <span className="bg-brand-600 text-white text-xs px-2 py-0.5 rounded-full font-bold">HOST</span>}
                    {!micOn && <span className="bg-red-500/80 text-white px-1.5 py-0.5 rounded-full flex items-center"><MicOff size={10} /></span>}
                  </div>
                </div>

                {/* Remote videos */}
                {remotePeers.map(([socketId, peer]) => (
                  peer.stream
                    ? <RemoteVideo key={socketId} stream={peer.stream} name={peer.name || 'Participant'} isHost={peer.isHost} camOn={peer.camOn} micOn={peer.micOn} />
                    : (
                      <div key={socketId} className="relative bg-slate-800 rounded-xl overflow-hidden flex flex-col items-center justify-center aspect-video gap-2">
                        <div className="w-16 h-16 rounded-full bg-slate-600 flex items-center justify-center text-2xl font-bold">
                          {(peer.name || 'P').charAt(0).toUpperCase()}
                        </div>
                        <p className="text-slate-400 text-sm">{peer.name || 'Participant'}</p>
                        <p className="text-slate-500 text-xs animate-pulse">Connecting video...</p>
                      </div>
                    )
                ))}

                {/* Waiting placeholder */}
                {remotePeers.length === 0 && (
                  <div className="hidden md:flex bg-slate-800/40 rounded-xl border-2 border-dashed border-slate-700 items-center justify-center aspect-video flex-col gap-3">
                    <div className="text-4xl">📷</div>
                    <p className="text-slate-400 font-medium">Waiting for participants...</p>
                    <p className="text-slate-500 text-sm">Share the class link to invite others</p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <Whiteboard socket={socket} roomId={roomId} />
          )}
        </div>

        {/* ── Participants sidebar ── */}
        {showParticipants && (
          <div className="w-64 bg-slate-800 border-l border-slate-700 flex flex-col flex-shrink-0">
            <div className="flex items-center justify-between px-3 py-2.5 border-b border-slate-700">
              <div className="flex items-center gap-2">
                <Users size={14} className="text-slate-400" />
                <span className="font-semibold text-sm">Participants ({participants.length})</span>
              </div>
              <button onClick={() => setShowParticipants(false)} className="text-slate-500 hover:text-white p-1 rounded transition-colors">
                <X size={15} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
              {participants.map(p => (
                <div key={p.id} className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-slate-700/50 transition-colors">
                  <div className="w-8 h-8 rounded-full bg-brand-600 flex items-center justify-center text-sm font-bold flex-shrink-0">
                    {p.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium truncate">
                      {p.name}{p.isMe && <span className="text-slate-400"> (you)</span>}
                    </p>
                    {p.isHost && <span className="text-[10px] text-brand-400 font-bold">HOST</span>}
                  </div>
                  <div className="flex gap-1 flex-shrink-0">
                    <div className={`w-6 h-6 rounded flex items-center justify-center ${p.camOn ? 'text-green-400' : 'text-red-400'}`}>
                      {p.camOn ? <Video size={11} /> : <VideoOff size={11} />}
                    </div>
                    <div className={`w-6 h-6 rounded flex items-center justify-center ${p.micOn ? 'text-green-400' : 'text-red-400'}`}>
                      {p.micOn ? <Mic size={11} /> : <MicOff size={11} />}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── Bottom controls ── */}
      <div className="flex items-center justify-between px-6 py-3 bg-slate-800 border-t border-slate-700 flex-shrink-0">
        <p className="text-xs text-slate-400 hidden sm:block">Time left: {fmt(timeLeft)}</p>

        <div className="flex items-center gap-2 mx-auto">
          {/* Camera */}
          <button onClick={toggleCam} title={camOn ? 'Turn off camera' : 'Turn on camera'}
            className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all hover:scale-105 ${camOn ? 'bg-slate-600 hover:bg-slate-500' : 'bg-red-500 hover:bg-red-600'}`}>
            {camOn ? <Video size={20} /> : <VideoOff size={20} />}
          </button>

          {/* Mic */}
          <button onClick={toggleMic} title={micOn ? 'Mute' : 'Unmute'}
            className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all hover:scale-105 ${micOn ? 'bg-slate-600 hover:bg-slate-500' : 'bg-red-500 hover:bg-red-600'}`}>
            {micOn ? <Mic size={20} /> : <MicOff size={20} />}
          </button>

          {/* Screen share */}
          <button onClick={toggleScreenShare} title={screenSharing ? 'Stop sharing' : 'Share screen'}
            className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all hover:scale-105 ${screenSharing ? 'bg-brand-600 hover:bg-brand-700' : 'bg-slate-600 hover:bg-slate-500'}`}>
            {screenSharing ? <MonitorOff size={20} /> : <Monitor size={20} />}
          </button>

          {/* Whiteboard toggle */}
          <button onClick={() => setActiveTab(t => t === 'whiteboard' ? 'video' : 'whiteboard')}
            title="Whiteboard"
            className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all hover:scale-105 ${activeTab === 'whiteboard' ? 'bg-brand-600 hover:bg-brand-700' : 'bg-slate-600 hover:bg-slate-500'}`}>
            <PenLine size={20} />
          </button>

          {/* Leave */}
          <button onClick={leaveRoom} title="Leave class"
            className="w-12 h-12 rounded-2xl bg-red-500 hover:bg-red-600 flex items-center justify-center transition-all hover:scale-105">
            <PhoneOff size={20} />
          </button>
        </div>

        <button onClick={() => setShowParticipants(p => !p)}
          className="text-xs text-slate-400 hover:text-white transition-colors hidden sm:flex items-center gap-1.5">
          <Users size={14} /> {participants.length}
        </button>
      </div>
    </div>
  );
}
