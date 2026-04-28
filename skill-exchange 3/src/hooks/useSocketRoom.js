
import { useState, useEffect, useRef } from 'react';
import { useSocket } from '../services/SocketContext';

/**
 * useSocketRoom Hook
 * Manages Socket.io connections for video room
 * Tracks participants, media states, and room events
 * 
 * Params:
 * - roomId: Room ID to join
 * - onUserJoined: Callback when user joins
 * - onUserLeft: Callback when user leaves
 * 
 * Returns:
 * - participants: Map of socketId -> {email, name, avatar, cameraOn, micOn}
 * - leaveRoom: Function to leave the room
 * - toggleCamera: Function to toggle camera
 * - toggleMic: Function to toggle mic
 */
export const useSocketRoom = ({ roomId, onUserJoined, onUserLeft }) => {
  const { socket } = useSocket();
  const [participants, setParticipants] = useState(new Map());
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [micEnabled, setMicEnabled] = useState(true);
  const participantsRef = useRef(new Map());
  const currentUserRef = useRef(JSON.parse(localStorage.getItem('user')));

  // Join room and setup event listeners
  useEffect(() => {
    if (!socket || !roomId) return;

    // Listen for new users joining
    const handleUserJoined = ({ email, name, avatar, socketId }) => {
      console.log(`👤 User joined: ${name} (${socketId})`);

      const newParticipant = {
        socketId,
        email,
        name,
        avatar,
        cameraOn: true,
        micOn: true,
      };

      participantsRef.current.set(socketId, newParticipant);
      setParticipants(new Map(participantsRef.current));

      if (onUserJoined) {
        onUserJoined(newParticipant);
      }
    };

    // Listen for users leaving
    const handleUserLeft = ({ socketId, name }) => {
      console.log(`👋 User left: ${name} (${socketId})`);

      const participant = participantsRef.current.get(socketId);
      if (participant && onUserLeft) {
        onUserLeft(participant);
      }

      participantsRef.current.delete(socketId);
      setParticipants(new Map(participantsRef.current));
    };

    // Listen for camera toggles
    const handleCameraToggled = ({ socketId, enabled, name }) => {
      const participant = participantsRef.current.get(socketId);
      if (participant) {
        participant.cameraOn = enabled;
        participantsRef.current.set(socketId, participant);
        setParticipants(new Map(participantsRef.current));
      }
    };

    // Listen for mic toggles
    const handleMicToggled = ({ socketId, enabled, name }) => {
      const participant = participantsRef.current.get(socketId);
      if (participant) {
        participant.micOn = enabled;
        participantsRef.current.set(socketId, participant);
        setParticipants(new Map(participantsRef.current));
      }
    };

    // Register listeners
    socket.on('user_joined', handleUserJoined);
    socket.on('user_left', handleUserLeft);
    socket.on('camera_toggled', handleCameraToggled);
    socket.on('mic_toggled', handleMicToggled);

    return () => {
      socket.off('user_joined', handleUserJoined);
      socket.off('user_left', handleUserLeft);
      socket.off('camera_toggled', handleCameraToggled);
      socket.off('mic_toggled', handleMicToggled);
    };
  }, [socket, roomId, onUserJoined, onUserLeft]);

  // Leave room
  const leaveRoom = () => {
    if (socket && currentUserRef.current) {
      socket.emit('leave_room', {
        roomId,
        userName: currentUserRef.current.name,
      });
      participantsRef.current.clear();
      setParticipants(new Map());
    }
  };

  // Toggle camera
  const toggleCamera = () => {
    const newState = !cameraEnabled;
    setCameraEnabled(newState);

    if (socket && currentUserRef.current) {
      socket.emit('camera_toggled', {
        roomId,
        enabled: newState,
        userName: currentUserRef.current.name,
      });
    }
  };

  // Toggle microphone
  const toggleMic = () => {
    const newState = !micEnabled;
    setMicEnabled(newState);

    if (socket && currentUserRef.current) {
      socket.emit('mic_toggled', {
        roomId,
        enabled: newState,
        userName: currentUserRef.current.name,
      });
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      leaveRoom();
    };
  }, []);

  return {
    participants,
    participantCount: participantsRef.current.size,
    cameraEnabled,
    micEnabled,
    leaveRoom,
    toggleCamera,
    toggleMic,
  };
};
