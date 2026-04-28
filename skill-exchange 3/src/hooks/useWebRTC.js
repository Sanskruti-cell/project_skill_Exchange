
import { useEffect, useRef, useState } from 'react';
import SimplePeer from 'simple-peer';

/**
 * useWebRTC Hook
 * Manages WebRTC connections using simple-peer library
 * 
 * Returns:
 * - peers: Map of all peer connections
 * - streams: Map of all remote video streams
 * - localStream: User's own local stream
 * - addPeer: Function to create peer connection
 * - removePeer: Function to close peer connection
 */
export const useWebRTC = ({ socket, roomId, isInitiator = false }) => {
  const [peers, setPeers] = useState(new Map());
  const [streams, setStreams] = useState(new Map());
  const localStreamRef = useRef(null);
  const peersRef = useRef(new Map());
  const streamsRef = useRef(new Map());

  // Initialize local stream (camera + mic)
  useEffect(() => {
    if (!socket) return;

    const initLocalStream = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true },
          video: { width: { ideal: 640 }, height: { ideal: 480 } },
        });
        
        localStreamRef.current = stream;
        console.log('✅ Local stream initialized');
        
        // Send offer to all peers when we join
        socket.emit('join_room', {
          roomId,
          userEmail: JSON.parse(localStorage.getItem('user'))?.email,
          userName: JSON.parse(localStorage.getItem('user'))?.name,
          userAvatar: JSON.parse(localStorage.getItem('user'))?.avatar,
        });
      } catch (err) {
        console.error('❌ Error accessing media:', err);
      }
    };

    initLocalStream();

    return () => {
      localStreamRef.current?.getTracks().forEach(track => track.stop());
    };
  }, [socket, roomId]);

  // Add a new peer connection
  const addPeer = ({ socketId, stream, initiator = false }) => {
    const peer = new SimplePeer({
      initiator,
      trickleIce: true,
      stream: localStreamRef.current,
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
        ],
      },
    });

    peer.on('signal', (signal) => {
      console.log(`📤 Sending ${initiator ? 'offer' : 'answer'} to ${socketId}`);
      
      if (initiator) {
        socket?.emit('webrtc_offer', {
          offer: signal,
          toSocketId: socketId,
          roomId,
        });
      } else {
        socket?.emit('webrtc_answer', {
          answer: signal,
          toSocketId: socketId,
          roomId,
        });
      }
    });

    peer.on('icecandidate', (candidate) => {
      socket?.emit('webrtc_ice_candidate', {
        candidate,
        toSocketId: socketId,
        roomId,
      });
    });

    peer.on('stream', (remoteStream) => {
      console.log(`📹 Received stream from ${socketId}`);
      streamsRef.current.set(socketId, remoteStream);
      setStreams(new Map(streamsRef.current));
    });

    peer.on('error', (err) => {
      console.error(`❌ Peer error for ${socketId}:`, err);
    });

    peer.on('close', () => {
      console.log(`🔌 Peer ${socketId} closed`);
      removePeer(socketId);
    });

    peersRef.current.set(socketId, peer);
    setPeers(new Map(peersRef.current));

    return peer;
  };

  // Remove a peer connection
  const removePeer = (socketId) => {
    const peer = peersRef.current.get(socketId);
    if (peer) {
      peer.destroy();
      peersRef.current.delete(socketId);
      streamsRef.current.delete(socketId);
    }
    setPeers(new Map(peersRef.current));
    setStreams(new Map(streamsRef.current));
  };

  // Handle incoming WebRTC offer
  useEffect(() => {
    if (!socket) return;

    const handleOffer = ({ offer, fromSocketId }) => {
      console.log(`📥 Received offer from ${fromSocketId}`);
      
      if (!peersRef.current.has(fromSocketId)) {
        const peer = addPeer({
          socketId: fromSocketId,
          initiator: false,
        });
        
        peer.signal(offer);
      }
    };

    const handleAnswer = ({ answer, fromSocketId }) => {
      console.log(`📥 Received answer from ${fromSocketId}`);
      const peer = peersRef.current.get(fromSocketId);
      if (peer) {
        peer.signal(answer);
      }
    };

    const handleIceCandidate = ({ candidate, fromSocketId }) => {
      const peer = peersRef.current.get(fromSocketId);
      if (peer && candidate) {
        peer.addIceCandidate(candidate).catch(err => 
          console.error('ICE candidate error:', err)
        );
      }
    };

    socket.on('webrtc_offer', handleOffer);
    socket.on('webrtc_answer', handleAnswer);
    socket.on('webrtc_ice_candidate', handleIceCandidate);

    return () => {
      socket.off('webrtc_offer', handleOffer);
      socket.off('webrtc_answer', handleAnswer);
      socket.off('webrtc_ice_candidate', handleIceCandidate);
    };
  }, [socket]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      peersRef.current.forEach(peer => peer.destroy());
      localStreamRef.current?.getTracks().forEach(track => track.stop());
    };
  }, []);

  return {
    peers: peersRef.current,
    streams: streamsRef.current,
    localStream: localStreamRef.current,
    addPeer,
    removePeer,
  };
};
