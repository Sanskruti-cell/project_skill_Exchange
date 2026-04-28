
import React from 'react';
import { Phone, Mic, MicOff, Video, VideoOff } from 'lucide-react';

export default function VideoControls({
  cameraEnabled,
  micEnabled,
  onToggleCamera,
  onToggleMic,
  onLeaveClass,
  timeRemaining,
  isEnded,
}) {
  return (
    <div className="fixed bottom-0 left-0 right-0 bg-gradient-to-t from-black to-black/50 px-6 py-4 flex items-center justify-between">
      <div className="text-white text-sm font-medium">
        {isEnded ? (
          <span className="text-red-400">Class has ended</span>
        ) : (
          <span>
            Time remaining: {String(timeRemaining.hours).padStart(2, '0')}:
            {String(timeRemaining.minutes).padStart(2, '0')}:
            {String(timeRemaining.seconds).padStart(2, '0')}
          </span>
        )}
      </div>

      <div className="flex items-center gap-3">
        {/* Camera Toggle */}
        <button
          onClick={onToggleCamera}
          className={`w-12 h-12 rounded-full flex items-center justify-center transition-all ${
            cameraEnabled
              ? 'bg-slate-700 hover:bg-slate-600 text-white'
              : 'bg-red-600 hover:bg-red-700 text-white'
          }`}
          title={cameraEnabled ? 'Turn camera off' : 'Turn camera on'}
        >
          {cameraEnabled ? <Video size={20} /> : <VideoOff size={20} />}
        </button>

        {/* Mic Toggle */}
        <button
          onClick={onToggleMic}
          className={`w-12 h-12 rounded-full flex items-center justify-center transition-all ${
            micEnabled
              ? 'bg-slate-700 hover:bg-slate-600 text-white'
              : 'bg-red-600 hover:bg-red-700 text-white'
          }`}
          title={micEnabled ? 'Mute' : 'Unmute'}
        >
          {micEnabled ? <Mic size={20} /> : <MicOff size={20} />}
        </button>

        {/* Leave Button */}
        <button
          onClick={onLeaveClass}
          className="w-12 h-12 rounded-full flex items-center justify-center bg-red-600 hover:bg-red-700 text-white transition-all"
          title="Leave class"
        >
          <Phone size={20} className="rotate-135" />
        </button>
      </div>

      <div className="text-white text-sm">Participants: TBD</div>
    </div>
  );
}
