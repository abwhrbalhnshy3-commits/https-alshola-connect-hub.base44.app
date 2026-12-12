// أدوات WebRTC للمكالمات الصوتية والفيديو.
// نستخدم خوادم STUN عامة لاكتشاف المسار بين الطرفين (لا تحتاج حساباً أو مفتاحاً).
const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
];

export function isWebRtcSupported() {
  return typeof window !== 'undefined' && typeof window.RTCPeerConnection === 'function';
}

export function createPeerConnection() {
  return new RTCPeerConnection({
    iceServers: ICE_SERVERS,
    iceCandidatePoolSize: 4,
  });
}

export async function getCallMedia(type) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('المتصفح لا يدعم المكالمات');
  }
  return navigator.mediaDevices.getUserMedia(
    type === 'video'
      ? { audio: true, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } }
      : { audio: true, video: false }
  );
}

export function stopStream(stream) {
  stream?.getTracks?.().forEach((track) => {
    try {
      track.stop();
    } catch {
      /* ignore */
    }
  });
}
