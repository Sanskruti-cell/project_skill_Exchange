
import React, { useEffect, useRef } from 'react';
import { Mic, MicOff, Video, VideoOff } from 'lucide-react';

/**
 * VideoGrid Component
 * Displays video tiles for all participants
 * 
 * Props:
 * - localStream: User's own stream
 * - streams: Map of remote streams {socketId: stream}
 * - participants: Map of participant info {socketId: {name, avatar, cameraOn, micOn}}
 * - isHost: Boolean - whether current user is host
 */
export default function VideoGrid({ localStream, streams = new Map(), participants = new Map(), isHost }) {
  const localVideoRef = useRef(null);

  // Display local stream
  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  const videoCount = (streams?.size || 0) + 1; // +1 for local video
  const gridCols = videoCount === 1 ? 1 : videoCount <= 4 ? 2 : 3;
  const gridClass = `grid grid-cols-${gridCols} gap-2 w-full h-full`;

  return (
    <div className="w-full h-full bg-slate-900 overflow-hidden">
      <div className={gridClass}>
        {/* Local Video */}
        <div className="relative bg-black rounded-lg overflow-hidden aspect-video">
          <video
            ref={localVideoRef}
            autoPlay
            muted
            playsInline
            className="w-full h-full object-cover"
          />
          <div className="absolute bottom-2 left-2 bg-black/70 px-2 py-1 rounded text-white text-sm flex items-center gap-1">
            <span>You</span>
            {isHost && (
              <span className="bg-brand-600 px-2 py-0.5 rounded text-xs font-bold">
                HOST
              </span>
            )}
          </div>
          {/* Local stream indicator */}
          <div className="absolute top-2 right-2 flex gap-1">
            <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center">
              <Video size={16} className="text-white" />
            </div>
            <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center">
              <Mic size={16} className="text-white" />
            </div>
          </div>
        </div>

        {/* Remote Videos */}
        {streams &&
          Array.from(streams.entries()).map(([socketId, stream]) => {
            const participant = participants.get(socketId);
            return (
              <RemoteVideoTile
                key={socketId}
                stream={stream}
                participant={participant}
                socketId={socketId}
              />
            );
          })}
      </div>

      {/* No participants message */}
      {videoCount === 1 && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center">
            <div className="text-6xl mb-4">📷</div>
            <p className="text-white text-lg">
              Waiting for other participants...
            </p>
            <p className="text-slate-400 text-sm mt-2">
              Share your roomId with others to join
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * RemoteVideoTile Component
 * Individual remote video display
 */
function RemoteVideoTile({ stream, participant, socketId }) {
  const videoRef = useRef(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div className="relative bg-black rounded-lg overflow-hidden aspect-video">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        className="w-full h-full object-cover"
      />

      {/* Participant info overlay */}
      <div className="absolute bottom-2 left-2 bg-black/70 px-2 py-1 rounded text-white text-sm">
        {participant?.name || 'User'}
      </div>

      {/* Media status indicators */}
      <div className="absolute top-2 right-2 flex gap-1">
        <div
          className={`w-8 h-8 rounded-full flex items-center justify-center ${
            participant?.cameraOn
              ? 'bg-green-600'
              : 'bg-red-600'
          }`}
        >
          {participant?.cameraOn ? (
            <Video size={16} className="text-white" />
          ) : (
            <VideoOff size={16} className="text-white" />
          )}
        </div>
        <div
          className={`w-8 h-8 rounded-full flex items-center justify-center ${
            participant?.micOn
              ? 'bg-green-600'
              : 'bg-red-600'
          }`}
        >
          {participant?.micOn ? (
            <Mic size={16} className="text-white" />
          ) : (
            <MicOff size={16} className="text-white" />
          )}
        </div>
      </div>

      {/* Avatar fallback if no video */}
      {participant?.avatar && (
        <img
          src={participant.avatar}
          alt={participant.name}
          className="absolute inset-0 w-full h-full object-cover opacity-20"
        />
      )}
    </div>
  );
}
