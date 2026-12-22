import { useCallback, useEffect, useRef } from "react";
import { EDGE_WS_BASE } from "../../shared/services/api";

export function useEdgeSocket({
  shutterClosed,
  micMuted,
  vacantMode,
  onGestureCursor,
  onVoiceIntent,
  onHardwareStatus,
}) {
  const edgeWsRef = useRef(null);
  const latestRef = useRef({
    shutterClosed,
    micMuted,
    vacantMode,
    onGestureCursor,
    onVoiceIntent,
    onHardwareStatus,
  });
  latestRef.current = {
    shutterClosed,
    micMuted,
    vacantMode,
    onGestureCursor,
    onVoiceIntent,
    onHardwareStatus,
  };

  const sendToEdge = useCallback((type, payload) => {
    if (edgeWsRef.current?.readyState === 1) {
      edgeWsRef.current.send(JSON.stringify({ type, payload }));
    }
  }, []);

  useEffect(() => {
    let reconnectTimer = null;
    let disposed = false;

    const connectEdge = () => {
      if (disposed) return;
      const ws = new WebSocket(EDGE_WS_BASE);
      edgeWsRef.current = ws;

      ws.onopen = () => {
        const { shutterClosed: sc, micMuted: mm, vacantMode: vm } = latestRef.current;
        ws.send(
          JSON.stringify({
            type: "sync_shield",
            payload: { shutterClosed: sc, micMuted: mm, vacantMode: vm },
          })
        );
      };

      ws.onmessage = (event) => {
        try {
          const { type, payload } = JSON.parse(event.data);
          if (type === "gesture_cursor") {
            latestRef.current.onGestureCursor?.(payload);
          } else if (type === "voice_intent") {
            latestRef.current.onVoiceIntent?.(payload);
          } else if (type === "hardware_status") {
            latestRef.current.onHardwareStatus?.(payload);
          }
        } catch {
          // ignore malformed edge frames
        }
      };

      ws.onclose = () => {
        if (!disposed) {
          reconnectTimer = setTimeout(connectEdge, 5000);
        }
      };
    };

    connectEdge();
    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      edgeWsRef.current?.close();
    };
  }, []);

  return { edgeWsRef, sendToEdge };
}
