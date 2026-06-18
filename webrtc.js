// Minimal mesh WebRTC manager: every participant connects directly to
// every other participant. Fine for the small group sizes a classroom
// "cloud room" is expected to have.
//
// Signaling (offer / answer / ICE candidates) is relayed through the
// Socket.IO connection - see sockets/index.js on the server.

const SkillSwapWebRTC = (() => {
  const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }];

  let socket = null;
  let localStream = null;
  let onRemoteStream = () => {};
  let onPeerLeft = () => {};
  const peers = new Map(); // socketId -> RTCPeerConnection

  function init({ socket: s, localStream: stream, onRemoteStream: remoteCb, onPeerLeft: leftCb }) {
    socket = s;
    localStream = stream || null;
    if (remoteCb) onRemoteStream = remoteCb;
    if (leftCb) onPeerLeft = leftCb;

    // We just joined: connect out to everyone already in the room.
    socket.on('room-state', ({ participants }) => {
      participants.forEach(p => createPeer(p.socketId, true));
    });

    // Someone left - tear down their connection.
    socket.on('user-left', ({ socketId }) => {
      removePeer(socketId);
      onPeerLeft(socketId);
    });

    // Incoming offer from a peer who connected before us.
    socket.on('webrtc-offer', async ({ from, offer }) => {
      const pc = createPeer(from, false);
      try {
        await pc.setRemoteDescription(offer);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('webrtc-answer', { to: from, answer });
      } catch (err) {
        console.error('Failed to handle offer', err);
      }
    });

    socket.on('webrtc-answer', async ({ from, answer }) => {
      const pc = peers.get(from);
      if (!pc) return;
      try {
        await pc.setRemoteDescription(answer);
      } catch (err) {
        console.error('Failed to handle answer', err);
      }
    });

    socket.on('webrtc-ice-candidate', async ({ from, candidate }) => {
      const pc = peers.get(from);
      if (!pc) return;
      try {
        await pc.addIceCandidate(candidate);
      } catch (err) {
        console.error('Failed to add ICE candidate', err);
      }
    });
  }

  function createPeer(socketId, isInitiator) {
    if (peers.has(socketId)) return peers.get(socketId);

    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    peers.set(socketId, pc);

    if (localStream) {
      localStream.getTracks().forEach(track => pc.addTrack(track, localStream));
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit('webrtc-ice-candidate', { to: socketId, candidate: event.candidate });
      }
    };

    pc.ontrack = (event) => {
      onRemoteStream(socketId, event.streams[0]);
    };

    if (isInitiator) {
      pc.onnegotiationneeded = async () => {
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit('webrtc-offer', { to: socketId, offer });
        } catch (err) {
          console.error('Failed to create offer', err);
        }
      };
    }

    return pc;
  }

  function removePeer(socketId) {
    const pc = peers.get(socketId);
    if (pc) {
      pc.close();
      peers.delete(socketId);
    }
  }

  // Mute/unmute the local microphone without renegotiating connections.
  function setMuted(muted) {
    if (!localStream) return;
    localStream.getAudioTracks().forEach(track => { track.enabled = !muted; });
  }

  function destroy() {
    peers.forEach(pc => pc.close());
    peers.clear();
    if (localStream) {
      localStream.getTracks().forEach(track => track.stop());
    }
  }

  return { init, setMuted, destroy };
})();
