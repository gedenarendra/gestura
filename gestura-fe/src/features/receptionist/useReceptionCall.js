import { useCallback, useEffect, useRef, useState } from "react";
import { createServiceRequest } from "../../shared/services/api";
import { speakTTS } from "../../shared/services/tts";

export function useReceptionCall({ roomId, roomNumber, subscribeWs, sendWs, ttsEnabled }) {
  const [statusMessage, setStatusMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [callState, setCallState] = useState("idle"); // "idle" | "calling" | "connected"

  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const iceQueueRef = useRef([]);
  const ttsRef = useRef(ttsEnabled);
  ttsRef.current = ttsEnabled;

  const cleanupPeer = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = null;
    }
    iceQueueRef.current = [];
    setCallState("idle");
  }, []);

  const endWebRTCCall = useCallback(
    (notifyRemote = true) => {
      if (notifyRemote) {
        sendWs?.("webrtc_hangup", { roomId });
      }
      cleanupPeer();
    },
    [cleanupPeer, roomId, sendWs]
  );

  useEffect(() => {
    if (!subscribeWs) return undefined;

    const unsubscribe = subscribeWs(async ({ event: evt, payload }) => {
      if (!payload || (payload.roomId && payload.roomId !== roomId)) return;

      try {
        if (evt === "webrtc_answer" && pcRef.current && payload.answer) {
          await pcRef.current.setRemoteDescription(new RTCSessionDescription(payload.answer));
          for (const candidate of iceQueueRef.current) {
            await pcRef.current.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
          }
          iceQueueRef.current = [];
          setCallState("connected");
          setStatusMessage("Terhubung ke Resepsionis via suara WebRTC.");
        } else if (evt === "webrtc_ice_candidate" && pcRef.current && payload.candidate) {
          if (pcRef.current.remoteDescription) {
            await pcRef.current.addIceCandidate(new RTCIceCandidate(payload.candidate));
          } else {
            iceQueueRef.current.push(payload.candidate);
          }
        } else if (evt === "webrtc_hangup") {
          cleanupPeer();
          setStatusMessage("Panggilan diakhiri oleh resepsionis.");
        }
      } catch {
        // ignore signaling parse/state errors
      }
    });

    return () => {
      unsubscribe();
      cleanupPeer();
    };
  }, [cleanupPeer, roomId, subscribeWs]);

  const sendRequest = useCallback(
    async (requestType, notes, confirmText) => {
      setLoading(true);
      try {
        await createServiceRequest({ roomId, requestType, notes });
        setStatusMessage(confirmText);
        speakTTS(confirmText, ttsRef.current);
      } catch {
        setStatusMessage("Permintaan dicatat lokal. Resepsionis akan segera menghubungi Anda.");
      } finally {
        setLoading(false);
      }
    },
    [roomId]
  );

  const startWebRTCCall = useCallback(async () => {
    if (pcRef.current) return;
    try {
      setCallState("calling");
      setStatusMessage("Menghubungi resepsionis...");
      speakTTS("Menghubungi resepsionis", ttsRef.current);

      const pc = new RTCPeerConnection({
        iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
      });
      pcRef.current = pc;

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      localStreamRef.current = stream;
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      pc.ontrack = (event) => {
        if (remoteAudioRef.current) {
          remoteAudioRef.current.srcObject = event.streams[0];
        }
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendWs?.("webrtc_ice_candidate", { roomId, candidate: event.candidate });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed" || pc.connectionState === "closed") {
          cleanupPeer();
        }
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      const sent = sendWs?.("webrtc_offer", { roomId, room_number: roomNumber, offer });
      if (!sent) {
        cleanupPeer();
        setStatusMessage("Koneksi server tidak aktif. Gunakan tombol Minta Dihubungi.");
        return;
      }

      createServiceRequest({
        roomId,
        requestType: "webrtc_call",
        notes: "Panggilan suara langsung WebRTC dari panel kamar.",
      }).catch(() => {});
    } catch {
      cleanupPeer();
      setStatusMessage("Mikrofon tidak tersedia. Silakan gunakan tombol Minta Dihubungi.");
    }
  }, [cleanupPeer, roomId, roomNumber, sendWs]);

  return {
    statusMessage,
    loading,
    callState,
    remoteAudioRef,
    sendRequest,
    startWebRTCCall,
    endWebRTCCall,
  };
}
