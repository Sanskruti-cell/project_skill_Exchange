
import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Users, Mic, MicOff, Video, VideoOff } from 'lucide-react';

/**
 * ParticipantList Component
 * Shows list of all participants with their media status
 * 
 * Props:
 * - participants: Map of {socketId: {name, avatar, cameraOn, micOn}}
 * - currentUserEmail: Current user's email
 * - hostEmail: Host's email
 * - participantCount: Number of participants
 */
export default function ParticipantList({
  participants = new Map(),
  currentUserEmail,
  hostEmail,
  participantCount = 0,
}) {
  const [isOpen, setIsOpen] = useState(true);

  return (
    <div className="w-80 bg-slate-900 border-l border-slate-700 flex flex-col">
      {/* Header */}
      <div
        className="bg-slate-800 p-4 flex items-center justify-between cursor-pointer hover:bg-slate-700 transition-colors"
        onClick={() => setIsOpen(!isOpen)}
      >
        <div className="flex items-center gap-2">
          <Users size={20} className="text-white" />
          <span className="text-white font-semibold">
            Participants ({participantCount + 1})
          </span>
        </div>
        {isOpen ? (
          <ChevronUp size={20} className="text-slate-400" />
        ) : (
          <ChevronDown size={20} className="text-slate-400" />
        )}
      </div>

      {/* Participants List */}
      {isOpen && (
        <div className="flex-1 overflow-y-auto divide-y divide-slate-700">
          {/* Current User */}
          <ParticipantItem
            name="You"
            avatar={null}
            isHost={currentUserEmail === hostEmail}
            cameraOn={true}
            micOn={true}
            isCurrentUser={true}
          />

          {/* Remote Participants */}
          {participants && Array.from(participants.entries()).map(([socketId, participant]) => (
            <ParticipantItem
              key={socketId}
              name={participant.name}
              avatar={participant.avatar}
              isHost={participant.email === hostEmail}
              cameraOn={participant.cameraOn}
              micOn={participant.micOn}
              isCurrentUser={false}
            />
          ))}

          {/* Empty state */}
          {participantCount === 0 && (
            <div className="p-4 text-center text-slate-400 text-sm">
              <p>Waiting for others to join...</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * ParticipantItem Component
 * Individual participant card
 */
function ParticipantItem({ name, avatar, isHost, cameraOn, micOn, isCurrentUser }) {
  return (
    <div className="p-3 flex items-center gap-3 hover:bg-slate-800 transition-colors">
      {/* Avatar */}
      {avatar ? (
        <img
          src={avatar}
          alt={name}
          className="w-10 h-10 rounded-full object-cover flex-shrink-0"
        />
      ) : (
        <div className="w-10 h-10 rounded-full bg-brand-500 flex items-center justify-center text-white font-bold flex-shrink-0">
          {name?.charAt(0) || '?'}
        </div>
      )}

      {/* Name & Status */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-white text-sm font-medium truncate">{name}</span>
          {isHost && (
            <span className="bg-brand-600 text-white text-xs font-bold px-2 py-0.5 rounded flex-shrink-0">
              HOST
            </span>
          )}
          {isCurrentUser && (
            <span className="text-slate-400 text-xs">(you)</span>
          )}
        </div>
        <div className="text-xs text-slate-400 mt-0.5">
          {cameraOn ? 'Camera on' : 'Camera off'} • {micOn ? 'Mic on' : 'Mic off'}
        </div>
      </div>

      {/* Media Icons */}
      <div className="flex gap-1.5 flex-shrink-0">
        <div
          className={`w-6 h-6 rounded flex items-center justify-center ${
            cameraOn ? 'bg-green-600' : 'bg-red-600'
          }`}
        >
          {cameraOn ? (
            <Video size={14} className="text-white" />
          ) : (
            <VideoOff size={14} className="text-white" />
          )}
        </div>
        <div
          className={`w-6 h-6 rounded flex items-center justify-center ${
            micOn ? 'bg-green-600' : 'bg-red-600'
          }`}
        >
          {micOn ? (
            <Mic size={14} className="text-white" />
          ) : (
            <MicOff size={14} className="text-white" />
          )}
        </div>
      </div>
    </div>
  );
}
