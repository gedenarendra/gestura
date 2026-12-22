import { useCallback, useEffect, useRef, useState } from "react";

export function useStaffWebRTC({ sendWs }) {
  const [incomingCallRoom, setIncomingCallRoom] = useState(null);
  const [callActive, setCallActive] = useState(false);

  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const pendingOfferRef = useRef(null);
  const activeRoomIdRef = useRef(null);
  const acceptingRef = useRef(false);
  const iceQueueRef = useRef([]);

  const cleanupWebRTC = useCallback(() => {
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
    pendingOfferRef.current = null;
    activeRoomIdRef.current = null;
    acceptingRef.current = false;
    iceQueueRef.current = [];
    setIncomingCallRoom(null);
    setCallActive(false);
  }, []);

  useEffect(() => cleanupWebRTC, [cleanupWebRTC]);

  const handleSignalingEvent = useCallback(
    async (evt, payload) => {
      if (evt === "webrtc_offer") {
        pendingOfferRef.current = payload;
        activeRoomIdRef.current = payload.roomId;
        iceQueueRef.current = [];
        setIncomingCallRoom({ roomId: payload.roomId, room_number: payload.room_number });
      } else if (evt === "webrtc_ice_candidate" && payload?.candidate) {
        if (pcRef.current?.remoteDescription) {
          await pcRef.current.addIceCandidate(new RTCIceCandidate(payload.candidate)).catch(() => {});
        } else {
          iceQueueRef.current.push(payload.candidate);
        }
      } else if (evt === "webrtc_hangup" || evt === "webrtc_call_claimed") {
        cleanupWebRTC();
      } else if (evt === "webrtc_error") {
        console.warn("[WebRTC]", payload?.message || "Signaling error");
        cleanupWebRTC();
      }
    },
    [cleanupWebRTC]
  );

  const acceptCall = useCallback(async () => {
    const offerPayload = pendingOfferRef.current;
    if (!offerPayload || pcRef.current || acceptingRef.current) return;
    acceptingRef.current = true;

    try {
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
          sendWs?.("webrtc_ice_candidate", {
            roomId: offerPayload.roomId,
            candidate: event.candidate,
          });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed" || pc.connectionState === "closed") {
          cleanupWebRTC();
        }
      };

      await pc.setRemoteDescription(new RTCSessionDescription(offerPayload.offer));
      for (const candidate of iceQueueRef.current) {
        await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
      }
      iceQueueRef.current = [];

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      sendWs?.("webrtc_answer", { roomId: offerPayload.roomId, answer });
      setCallActive(true);
    } catch (err) {
      console.error("Gagal menerima panggilan WebRTC:", err);
      cleanupWebRTC();
    } finally {
      acceptingRef.current = false;
    }
  }, [cleanupWebRTC, sendWs]);

  const endCall = useCallback(() => {
    const targetRoomId = activeRoomIdRef.current;
    if (targetRoomId) {
      sendWs?.("webrtc_hangup", { roomId: targetRoomId });
    }
    cleanupWebRTC();
  }, [cleanupWebRTC, sendWs]);

  return {
    incomingCallRoom,
    callActive,
    remoteAudioRef,
    handleSignalingEvent,
    acceptCall,
    endCall,
  };
}
