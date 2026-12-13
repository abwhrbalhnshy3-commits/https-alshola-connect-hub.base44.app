import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import CallOverlay from '../components/CallOverlay';
import { useAuth } from './AuthContext';

const CallContext = createContext(null);

const ICE = {
  iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }],
};

const newCallId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export function CallProvider({ children }) {
  const { socket, user } = useAuth();
  const [call, setCall] = useState(null);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [muted, setMuted] = useState(false);
  const [cameraOn, setCameraOn] = useState(true);
  const [notice, setNotice] = useState('');

  const callRef = useRef(null);
  const pcRef = useRef(null);
  const pendingOffer = useRef(null);
  const pendingCandidates = useRef([]);
  const streamRef = useRef(null);
  const noticeTimer = useRef(null);

  const update = useCallback((next) => {
    callRef.current = next;
    setCall(next);
  }, []);

  const flash = useCallback((message) => {
    setNotice(message);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(''), 2600);
  }, []);

  const cleanup = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (pcRef.current) {
      try {
        pcRef.current.close();
      } catch (error) {
        // الاتصال مغلق مسبقاً
      }
      pcRef.current = null;
    }
    pendingOffer.current = null;
    pendingCandidates.current = [];
    setLocalStream(null);
    setRemoteStream(null);
    setMuted(false);
    setCameraOn(true);
    callRef.current = null;
    setCall(null);
  }, []);

  const flushCandidates = useCallback(async () => {
    const pc = pcRef.current;
    if (!pc || !pc.remoteDescription) return;
    const list = pendingCandidates.current;
    pendingCandidates.current = [];
    for (const candidate of list) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (error) {
        // مرشح قديم — نتجاهله
      }
    }
  }, []);

  const buildPeer = useCallback(
    (stream, peerId, callId) => {
      const pc = new RTCPeerConnection(ICE);
      pcRef.current = pc;
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      pc.onicecandidate = (event) => {
        if (event.candidate && socket) {
          socket.emit('call:signal', { to: peerId, callId, data: { candidate: event.candidate } });
        }
      };
      pc.ontrack = (event) => {
        setRemoteStream(event.streams[0] || new MediaStream([event.track]));
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          const current = callRef.current;
          if (current && current.status !== 'active') update({ ...current, status: 'active' });
        }
        if (pc.connectionState === 'failed' && callRef.current) {
          flash('تعذّر إكمال الاتصال');
          cleanup();
        }
      };
      return pc;
    },
    [socket, update, cleanup, flash]
  );

  const hangup = useCallback(
    (silent = false) => {
      const current = callRef.current;
      if (current && socket) {
        if (current.status === 'incoming') {
          socket.emit('call:reject', { to: current.peer.id, callId: current.callId, reason: 'rejected' });
        } else if (current.status !== 'ended') {
          socket.emit('call:end', { to: current.peer.id, callId: current.callId });
        }
      }
      if (!silent) flash(current?.status === 'incoming' ? 'تم رفض المكالمة' : 'انتهت المكالمة');
      cleanup();
    },
    [socket, cleanup, flash]
  );

  const startCall = useCallback(
    async (peer, kind = 'audio', conversationId = null) => {
      if (!peer || !socket) return;
      if (callRef.current) {
        flash('لديك مكالمة جارية بالفعل');
        return;
      }

      const callId = newCallId();
      update({ callId, peer, kind, conversationId, direction: 'out', status: 'calling' });

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: kind === 'video' });
        streamRef.current = stream;
        setLocalStream(stream);
        setCameraOn(kind === 'video');

        const pc = buildPeer(stream, peer.id, callId);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.emit('call:invite', { to: peer.id, kind, conversationId, callId, offer });
      } catch (error) {
        flash('تعذّر الوصول إلى الميكروفون أو الكاميرا');
        cleanup();
      }
    },
    [socket, buildPeer, update, cleanup, flash]
  );

  const accept = useCallback(async () => {
    const current = callRef.current;
    if (!current || !socket || !pendingOffer.current) return;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: current.kind === 'video' });
      streamRef.current = stream;
      setLocalStream(stream);
      setCameraOn(current.kind === 'video');

      const pc = buildPeer(stream, current.peer.id, current.callId);
      await pc.setRemoteDescription(new RTCSessionDescription(pendingOffer.current));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await flushCandidates();

      socket.emit('call:accept', { to: current.peer.id, callId: current.callId, answer });
      update({ ...current, status: 'connecting' });
    } catch (error) {
      socket.emit('call:reject', { to: current.peer.id, callId: current.callId, reason: 'unavailable' });
      flash('تعذّر الرد على المكالمة');
      cleanup();
    }
  }, [socket, buildPeer, update, flushCandidates, cleanup, flash]);

  const reject = useCallback(() => {
    hangup();
  }, [hangup]);

  const toggleMic = useCallback(() => {
    const stream = streamRef.current;
    if (!stream) return;
    const next = !muted;
    stream.getAudioTracks().forEach((track) => {
      track.enabled = !next;
    });
    setMuted(next);
  }, [muted]);

  const toggleCamera = useCallback(() => {
    const stream = streamRef.current;
    if (!stream) return;
    const next = !cameraOn;
    stream.getVideoTracks().forEach((track) => {
      track.enabled = next;
    });
    setCameraOn(next);
  }, [cameraOn]);

  useEffect(() => {
    if (!socket) return undefined;

    const onIncoming = (payload) => {
      if (!payload?.from) return;
      if (callRef.current) {
        socket.emit('call:reject', { to: payload.from.id, callId: payload.callId, reason: 'busy' });
        return;
      }
      pendingOffer.current = payload.offer;
      update({
        callId: payload.callId,
        peer: payload.from,
        kind: payload.kind === 'video' ? 'video' : 'audio',
        conversationId: payload.conversationId,
        direction: 'in',
        status: 'incoming',
      });
    };

    const onAccepted = async (payload) => {
      const current = callRef.current;
      if (!current || payload?.callId !== current.callId || !pcRef.current) return;
      try {
        await pcRef.current.setRemoteDescription(new RTCSessionDescription(payload.answer));
        await flushCandidates();
        update({ ...current, status: 'connecting' });
      } catch (error) {
        flash('تعذّر إكمال الاتصال');
        cleanup();
      }
    };

    const onSignal = async (payload) => {
      const current = callRef.current;
      if (!current || payload?.callId !== current.callId) return;
      const data = payload.data || {};
      if (!data.candidate) return;
      if (pcRef.current?.remoteDescription) {
        try {
          await pcRef.current.addIceCandidate(new RTCIceCandidate(data.candidate));
        } catch (error) {
          // مرشح غير صالح — نتجاهله
        }
      } else {
        pendingCandidates.current.push(data.candidate);
      }
    };

    const onRejected = (payload) => {
      const current = callRef.current;
      if (!current || payload?.callId !== current.callId) return;
      flash(payload.reason === 'busy' ? 'المشترك في مكالمة أخرى' : 'تم رفض المكالمة');
      cleanup();
    };

    const onEnded = (payload) => {
      const current = callRef.current;
      if (!current || payload?.callId !== current.callId) return;
      flash('انتهت المكالمة');
      cleanup();
    };

    socket.on('call:incoming', onIncoming);
    socket.on('call:accepted', onAccepted);
    socket.on('call:signal', onSignal);
    socket.on('call:rejected', onRejected);
    socket.on('call:ended', onEnded);

    return () => {
      socket.off('call:incoming', onIncoming);
      socket.off('call:accepted', onAccepted);
      socket.off('call:signal', onSignal);
      socket.off('call:rejected', onRejected);
      socket.off('call:ended', onEnded);
    };
  }, [socket, update, flushCandidates, cleanup, flash]);

  useEffect(() => () => cleanup(), [cleanup]);

  const value = { call, localStream, remoteStream, muted, cameraOn, notice, startCall, accept, reject, hangup, toggleMic, toggleCamera };

  return (
    <CallContext.Provider value={value}>
      {children}
      <CallOverlay
        call={call}
        localStream={localStream}
        remoteStream={remoteStream}
        muted={muted}
        cameraOn={cameraOn}
        notice={notice}
        me={user}
        onAccept={accept}
        onReject={reject}
        onHangup={hangup}
        onToggleMic={toggleMic}
        onToggleCamera={toggleCamera}
      />
    </CallContext.Provider>
  );
}

export const useCall = () => useContext(CallContext);
