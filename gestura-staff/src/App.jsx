import React, { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest } from "./shared/services/api.js";
import { useStaffSocket } from "./shared/hooks/useStaffSocket.js";
import { useStaffWebRTC } from "./shared/hooks/useStaffWebRTC.js";
import { useStaffAuth } from "./features/auth/useStaffAuth.js";
import { LoginView } from "./features/auth/LoginView.jsx";
import { KitchenView } from "./features/kitchen/KitchenView.jsx";
import { ReceptionView } from "./features/reception/ReceptionView.jsx";
import { ManagerView } from "./features/manager/ManagerView.jsx";
import { TechView } from "./features/tech/TechView.jsx";

const ROLE_LABELS = {
  kitchen_bar: "Dapur & Bar",
  receptionist: "Resepsionis",
  hotel_manager: "Manajer Hotel",
  gestura_tech: "Teknisi Gestura",
};

const MANAGER_TABS = [
  { id: "hotel_manager", label: "Manajer & Katalog" },
  { id: "kitchen_bar", label: "Dapur/Bar" },
  { id: "receptionist", label: "Resepsionis" },
  { id: "gestura_tech", label: "Perangkat" },
];

export default function App() {
  const { auth, token, user, loginError, login, logout } = useStaffAuth();
  const [activeTab, setActiveTab] = useState(null);
  const [actionError, setActionError] = useState("");

  const [orders, setOrders] = useState([]);
  const [serviceRequests, setServiceRequests] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [devices, setDevices] = useState([]);
  const [analytics, setAnalytics] = useState(null);

  const sendWsRef = useRef(null);

  const webrtc = useStaffWebRTC({
    sendWs: useCallback((event, payload) => sendWsRef.current?.(event, payload), []),
  });

  useEffect(() => {
    if (!user) {
      setActiveTab(null);
      setActionError("");
      setOrders([]);
      setServiceRequests([]);
      setRooms([]);
      setMenuItems([]);
      setDevices([]);
      setAnalytics(null);
      return;
    }
    setActiveTab((prev) => prev || user.role);
  }, [user]);

  const loadInitialData = useCallback(
    async (signal) => {
      if (!token || !user) return;
      try {
        const [ordersRes, reqRes, roomsRes] = await Promise.all([
          apiRequest("/orders", { token, signal }),
          apiRequest("/service-requests", { token, signal }),
          apiRequest("/rooms", { token, signal }),
        ]);
        if (signal?.aborted) return;
        setOrders(ordersRes);
        setServiceRequests(reqRes);
        setRooms(roomsRes);

        if (user.role === "hotel_manager" || user.role === "receptionist") {
          const [menuRes, analyticsRes] = await Promise.all([
            apiRequest("/menu-items", { token, signal }),
            apiRequest("/analytics/summary", { token, signal }),
          ]);
          if (signal?.aborted) return;
          setMenuItems(menuRes);
          setAnalytics(analyticsRes);
        }

        if (user.role === "gestura_tech" || user.role === "hotel_manager") {
          const devRes = await apiRequest("/devices", { token, signal });
          if (signal?.aborted) return;
          setDevices(devRes);
        }
      } catch (err) {
        if (err?.name !== "AbortError") {
          console.error("Gagal memuat data awal:", err);
          setActionError(err.message || "Gagal memuat data dasbor.");
        }
      }
    },
    [token, user]
  );

  useEffect(() => {
    if (!token || !user) return undefined;
    const controller = new AbortController();
    loadInitialData(controller.signal);
    const handleDeployOta = async (deviceId, targetVersion) => {
    try {
      const updated = await apiRequest(`/devices/${deviceId}/ota`, {
        method: "POST",
        token,
        body: { target_version: targetVersion },
      });
      setDevices((prev) => prev.map((d) => (d.id === deviceId ? { ...d, ...updated } : d)));
    } catch (err) {
      setActionError(err.message || "Gagal mengirim pembaruan OTA.");
    }
  };

  const handleRollbackOta = async (deviceId) => {
    try {
      const updated = await apiRequest(`/devices/${deviceId}/ota/rollback`, {
        method: "POST",
        token,
      });
      setDevices((prev) => prev.map((d) => (d.id === deviceId ? { ...d, ...updated } : d)));
    } catch (err) {
      setActionError(err.message || "Gagal melakukan rollback OTA.");
    }
  };

  return () => controller.abort();
  }, [loadInitialData, token, user]);

  const handleWsMessage = useCallback(
    ({ event: evt, payload }) => {
      if (evt === "new_order") {
        setOrders((prev) => [payload, ...prev]);
      } else if (evt === "order_status_updated") {
        setOrders((prev) => prev.map((o) => (o.id === payload.id ? payload : o)));
      } else if (evt === "new_service_request") {
        setServiceRequests((prev) => [payload, ...prev]);
      } else if (evt === "service_request_updated") {
        setServiceRequests((prev) => prev.map((r) => (r.id === payload.id ? payload : r)));
      } else if (evt === "room_occupancy_updated") {
        setRooms((prev) =>
          prev.map((r) =>
            r.id === payload.roomId ? { ...r, status_occupied: payload.status_occupied } : r
          )
        );
      } else if (evt === "device_heartbeat") {
        setDevices((prev) => prev.map((d) => (d.id === payload.id ? { ...d, ...payload } : d)));
      } else if (evt?.startsWith("webrtc_")) {
        webrtc.handleSignalingEvent(evt, payload);
      }
    },
    [webrtc.handleSignalingEvent]
  );

  const { wsConnected, sendWs } = useStaffSocket({
    token,
    user,
    onMessage: handleWsMessage,
    onAuthError: logout,
  });
  sendWsRef.current = sendWs;

  const runMutation = useCallback(async (fn) => {
    setActionError("");
    try {
      await fn();
    } catch (err) {
      setActionError(err.message || "Operasi gagal.");
    }
  }, []);

  const handleUpdateOrderStatus = (orderId, status) =>
    runMutation(async () => {
      const updated = await apiRequest(`/orders/${orderId}/status`, {
        method: "PATCH",
        token,
        body: { status },
      });
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    });

  const handleUpdateRequestStatus = (reqId, status) =>
    runMutation(async () => {
      const updated = await apiRequest(`/service-requests/${reqId}/status`, {
        method: "PATCH",
        token,
        body: { status },
      });
      setServiceRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    });

  const handleToggleOccupancy = (roomId, status_occupied) =>
    runMutation(async () => {
      const updated = await apiRequest(`/rooms/${roomId}/occupancy`, {
        method: "PATCH",
        token,
        body: { status_occupied },
      });
      setRooms((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    });

  const handleCreateMenuItem = (payload) =>
    runMutation(async () => {
      const created = await apiRequest("/menu-items", {
        method: "POST",
        token,
        body: payload,
      });
      setMenuItems((prev) => [...prev, created]);
    });

  const handleToggleMenuAvailability = (id, is_available) =>
    runMutation(async () => {
      const updated = await apiRequest(`/menu-items/${id}`, {
        method: "PATCH",
        token,
        body: { is_available },
      });
      setMenuItems((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    });

  const handleDeleteMenuItem = (id) =>
    runMutation(async () => {
      await apiRequest(`/menu-items/${id}`, { method: "DELETE", token });
      setMenuItems((prev) => prev.filter((m) => m.id !== id));
    });

  const handleUpdateTheme = (theme_config) =>
    runMutation(async () => {
      await apiRequest(`/properties/${user.property_id}/theme`, {
        method: "PATCH",
        token,
        body: { theme_config },
      });
    });

  if (!auth) {
    const handleDeployOta = async (deviceId, targetVersion) => {
    try {
      const updated = await apiRequest(`/devices/${deviceId}/ota`, {
        method: "POST",
        token,
        body: { target_version: targetVersion },
      });
      setDevices((prev) => prev.map((d) => (d.id === deviceId ? { ...d, ...updated } : d)));
    } catch (err) {
      setActionError(err.message || "Gagal mengirim pembaruan OTA.");
    }
  };

  const handleRollbackOta = async (deviceId) => {
    try {
      const updated = await apiRequest(`/devices/${deviceId}/ota/rollback`, {
        method: "POST",
        token,
      });
      setDevices((prev) => prev.map((d) => (d.id === deviceId ? { ...d, ...updated } : d)));
    } catch (err) {
      setActionError(err.message || "Gagal melakukan rollback OTA.");
    }
  };

  return (
      <LoginView
        loginError={loginError}
        onLogin={async (creds) => {
          const res = await login(creds);
          if (res?.user?.role) setActiveTab(res.user.role);
        }}
      />
    );
  }

  const handleDeployOta = async (deviceId, targetVersion) => {
    try {
      const updated = await apiRequest(`/devices/${deviceId}/ota`, {
        method: "POST",
        token,
        body: { target_version: targetVersion },
      });
      setDevices((prev) => prev.map((d) => (d.id === deviceId ? { ...d, ...updated } : d)));
    } catch (err) {
      setActionError(err.message || "Gagal mengirim pembaruan OTA.");
    }
  };

  const handleRollbackOta = async (deviceId) => {
    try {
      const updated = await apiRequest(`/devices/${deviceId}/ota/rollback`, {
        method: "POST",
        token,
      });
      setDevices((prev) => prev.map((d) => (d.id === deviceId ? { ...d, ...updated } : d)));
    } catch (err) {
      setActionError(err.message || "Gagal melakukan rollback OTA.");
    }
  };

  return (
    <div className="min-h-screen bg-[#e8f1ec] text-[#142520]">
      <audio ref={webrtc.remoteAudioRef} autoPlay className="hidden" />

      <header className="bg-linear-to-b from-[#174f4c] via-[#1a615d] to-[#1f746f] px-6 py-4 text-white shadow-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/Bunga%20kamboja%20GESTURA.png"
              alt="Gestura"
              className="h-10 w-10 rounded-xl bg-white/15 p-1 object-contain"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-serif-brand text-lg font-semibold tracking-[0.08em] text-white">
                  GESTURA
                </span>
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs text-white/95">
                  {user.property_name}
                </span>
                <span
                  className={`flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    wsConnected
                      ? "bg-emerald-400/20 text-emerald-100"
                      : "bg-rose-400/25 text-rose-100"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      wsConnected ? "bg-emerald-300" : "bg-rose-300"
                    }`}
                  />
                  {wsConnected ? "Real-Time Aktif" : "Terputus"}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-white/80">
                {user.full_name} · Peran: {ROLE_LABELS[user.role] || user.role}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {user.role === "hotel_manager" &&
              MANAGER_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                    activeTab === tab.id
                      ? "bg-white text-[#174f4c] shadow-sm"
                      : "bg-white/15 text-white hover:bg-white/25"
                  }`}
                >
                  {tab.label}
                </button>
              ))}

            <button
              type="button"
              onClick={logout}
              className="cursor-pointer rounded-xl border border-white/30 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
            >
              Keluar
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl p-6">
        {actionError && (
          <div className="mb-4 flex items-center justify-between rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError("")}
              className="cursor-pointer font-bold"
            >
              ✕
            </button>
          </div>
        )}

        {activeTab === "kitchen_bar" && (
          <KitchenView orders={orders} onUpdateOrderStatus={handleUpdateOrderStatus} />
        )}
        {activeTab === "receptionist" && (
          <ReceptionView
            serviceRequests={serviceRequests}
            rooms={rooms}
            incomingCallRoom={webrtc.incomingCallRoom}
            callActive={webrtc.callActive}
            onAcceptCall={webrtc.acceptCall}
            onEndCall={webrtc.endCall}
            onUpdateRequestStatus={handleUpdateRequestStatus}
            onToggleOccupancy={handleToggleOccupancy}
          />
        )}
        {activeTab === "hotel_manager" && (
          <ManagerView
            analytics={analytics}
            menuItems={menuItems}
            onCreateMenuItem={handleCreateMenuItem}
            onToggleMenuAvailability={handleToggleMenuAvailability}
            onDeleteMenuItem={handleDeleteMenuItem}
            onUpdateTheme={handleUpdateTheme}
          />
        )}
        {activeTab === "gestura_tech" && (
          <TechView
            devices={devices}
            onRefresh={() => loadInitialData()}
            onDeployOta={handleDeployOta}
            onRollbackOta={handleRollbackOta}
          />
        )}
      </main>
    </div>
  );
}
