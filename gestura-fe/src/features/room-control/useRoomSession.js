import { useCallback, useEffect, useRef, useState } from "react";
import {
  DEFAULT_DEVICE_ID,
  DEFAULT_ROOM_ID,
  WS_BASE,
  fetchRoomConfig,
  fetchRoomMenu,
  sendRoomControl,
  updatePrivacyShield,
} from "../../shared/services/api";

const INITIAL_ROOM_STATE = {
  acTemp: 24,
  acMode: "automatic",
  lightsOn: true,
  curtainPos: 50,
  doNotDisturb: false,
};

export function useRoomSession({ showToast, sendToEdge }) {
  const [roomConfig, setRoomConfig] = useState(null);
  const [roomState, setRoomState] = useState(INITIAL_ROOM_STATE);
  const [menuItems, setMenuItems] = useState([]);
  const [activeOrders, setActiveOrders] = useState([]);
  const [vacantMode, setVacantMode] = useState(false);
  const [themeMode, setThemeMode] = useState("teal");
  const [privacyShield, setPrivacyShield] = useState({
    shutterClosed: false,
    micMuted: false,
    temperatureC: 24.5,
  });

  const wsRef = useRef(null);
  const listenersRef = useRef(new Set());
  const latestRef = useRef({ showToast, sendToEdge });
  latestRef.current = { showToast, sendToEdge };

  const subscribeWs = useCallback((listener) => {
    listenersRef.current.add(listener);
    return () => listenersRef.current.delete(listener);
  }, []);

  const sendWs = useCallback((event, payload) => {
    if (wsRef.current?.readyState === 1) {
      wsRef.current.send(JSON.stringify({ event, payload }));
      return true;
    }
    return false;
  }, []);

  // Load room config & menu with AbortController
  useEffect(() => {
    const controller = new AbortController();

    (async () => {
      try {
        const cfg = await fetchRoomConfig(DEFAULT_ROOM_ID, controller.signal);
        if (controller.signal.aborted) return;

        const isVacant = cfg.room?.status_occupied === false;
        setRoomConfig(cfg);
        setVacantMode(isVacant);
        if (cfg.room?.room_state) {
          setRoomState((prev) => ({ ...prev, ...cfg.room.room_state }));
        }
        const defaultTheme = cfg.property?.theme_config?.defaultTheme;
        if (defaultTheme) setThemeMode(defaultTheme);

        if (cfg.device?.privacy_shield_status) {
          const shield = { ...cfg.device.privacy_shield_status };
          setPrivacyShield((prev) => ({ ...prev, ...shield }));
          latestRef.current.sendToEdge?.("sync_shield", {
            shutterClosed: Boolean(shield.shutterClosed),
            micMuted: Boolean(shield.micMuted),
            vacantMode: isVacant,
          });
        }
      } catch {
        // Stay functional offline if backend is down
      }

      try {
        const menuRes = await fetchRoomMenu(DEFAULT_ROOM_ID, controller.signal);
        if (!controller.signal.aborted) {
          setMenuItems(menuRes.items || []);
        }
      } catch {
        // Fallback to static menu in RoomScreen
      }
    })();

    return () => controller.abort();
  }, []);

  // VPS WebSocket with auto-reconnect and listener dispatch
  useEffect(() => {
    let reconnectTimer = null;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      const ws = new WebSocket(
        `${WS_BASE}?clientType=room&roomId=${encodeURIComponent(DEFAULT_ROOM_ID)}`
      );
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          const { event: evt, payload } = parsed;

          if (evt === "order_created") {
            setActiveOrders((prev) => [payload, ...prev]);
          } else if (evt === "order_status_updated") {
            setActiveOrders((prev) => prev.map((o) => (o.id === payload.id ? payload : o)));
            latestRef.current.showToast?.(`Pesanan Anda kini berstatus: ${payload.status}`);
          } else if (evt === "room_occupancy_updated") {
            const nextVacant = Boolean(payload.vacantMode);
            setVacantMode(nextVacant);
            latestRef.current.sendToEdge?.("sync_shield", { vacantMode: nextVacant });
          } else if (evt === "room_state_updated" && payload) {
            setRoomState((prev) => ({ ...prev, ...payload }));
          } else if (evt === "privacy_shield_updated" && payload) {
            setPrivacyShield((prev) => ({ ...prev, ...payload }));
            latestRef.current.sendToEdge?.("sync_shield", payload);
          } else if (evt === "theme_updated" && payload?.defaultTheme) {
            setThemeMode(payload.defaultTheme);
          }

          for (const listener of listenersRef.current) {
            listener(parsed);
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onclose = () => {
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
  }, []);

  const handleRoomControl = useCallback(async (target, command, value, modeOverride = "touch") => {
    setRoomState((prev) => {
      const next = { ...prev };
      if (target === "ac" && command === "set_temp") next.acTemp = Number(value);
      if (target === "ac" && command === "set_mode") next.acMode = String(value);
      if (target === "lights") next.lightsOn = command === "on" || value === true;
      if (target === "curtains" && command === "open") next.curtainPos = 100;
      if (target === "curtains" && command === "close") next.curtainPos = 0;
      if (target === "curtains" && command === "set_pos") next.curtainPos = Number(value);
      if (target === "dnd") next.doNotDisturb = Boolean(value);
      return next;
    });

    try {
      const res = await sendRoomControl({
        roomId: DEFAULT_ROOM_ID,
        target,
        command,
        value,
        inputMode: modeOverride,
      });
      if (res?.room_state) {
        setRoomState((prev) => ({ ...prev, ...res.room_state }));
      }
    } catch {
      // tetap jalan offline
    }
  }, []);

  const toggleSimulatedShield = useCallback((key, onShutterClose) => {
    setPrivacyShield((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (key === "shutterClosed" && next.shutterClosed) {
        onShutterClose?.();
      }
      latestRef.current.sendToEdge?.("toggle_shield", { [key]: next[key] });
      updatePrivacyShield(DEFAULT_DEVICE_ID, { [key]: next[key] }).catch(() => {});
      return next;
    });
  }, []);

  return {
    roomConfig,
    roomState,
    menuItems,
    activeOrders,
    vacantMode,
    themeMode,
    setThemeMode,
    privacyShield,
    setPrivacyShield,
    handleRoomControl,
    toggleSimulatedShield,
    subscribeWs,
    sendWs,
    wsRef,
  };
}
