import { useCallback, useEffect, useRef, useState } from "react";
import { WS_BASE } from "../services/api";

export function useStaffSocket({ token, user, onMessage, onAuthError }) {
  const [wsConnected, setWsConnected] = useState(false);
  const wsRef = useRef(null);
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;
  const onAuthErrorRef = useRef(onAuthError);
  onAuthErrorRef.current = onAuthError;

  const sendWs = useCallback((event, payload) => {
    if (wsRef.current?.readyState === 1) {
      wsRef.current.send(JSON.stringify({ event, payload }));
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    if (!token || !user) return undefined;

    let reconnectTimer = null;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      const ws = new WebSocket(
        `${WS_BASE}?clientType=staff&token=${encodeURIComponent(token)}`
      );
      wsRef.current = ws;

      ws.onopen = () => setWsConnected(true);

      ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          onMessageRef.current?.(parsed);
        } catch {
          // ignore malformed frames
        }
      };

      ws.onclose = (event) => {
        setWsConnected(false);
        if (event.code === 4001) {
          onAuthErrorRef.current?.();
          return;
        }
        if (!disposed) {
          reconnectTimer = setTimeout(connect, 4000);
        }
      };
    };

    connect();
    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [token, user?.role, user?.property_id]);

  return { wsConnected, sendWs };
}
