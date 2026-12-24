import React, { useCallback, useEffect, useRef, useState } from "react";
import { SplashScreen } from "./features/splash/SplashScreen";
import { LandingScreen } from "./features/landing/LandingScreen";
import { RoomScreen } from "./features/room-service/RoomScreen";
import { SpaBooking } from "./features/spa/SpaBooking";
import { ClimateScreen } from "./features/room-control/ClimateScreen";
import { LightingScreen } from "./features/room-control/LightingScreen";
import { CurtainsScreen } from "./features/room-control/CurtainsScreen";
import { PrivacyScreen } from "./features/privacy/PrivacyScreen";
import { VacantOverlay } from "./features/privacy/VacantOverlay";
import { ReceptionistScreen } from "./features/receptionist/ReceptionistScreen";
import { StatusBar } from "./shared/components/StatusBar";
import { GestureDwellOverlay } from "./features/gesture-cursor/GestureDwellOverlay";
import { useEdgeSocket } from "./features/gesture-cursor/useEdgeSocket";
import { VoiceGuideModal } from "./features/voice-control/VoiceGuideModal";
import { useVoiceCommands } from "./features/voice-control/useVoiceCommands";
import { parseVoiceTranscript } from "./features/voice-control/voiceIntentParser";
import { useRoomSession } from "./features/room-control/useRoomSession";
import { useToast } from "./shared/hooks/useToast";
import { DEFAULT_ROOM_ID, createServiceRequest, sendRoomControl } from "./shared/services/api";

const LAYER_BASE =
  "absolute inset-0 w-full h-full box-border overflow-hidden transition-[transform,opacity] duration-800 ease-[cubic-bezier(0.25,1,0.5,1)] will-change-[transform,opacity] motion-reduce:transition-none";
const LAYER_ACTIVE = "opacity-100 translate-y-0 scale-100 pointer-events-auto z-2";
const LAYER_INACTIVE = "opacity-0 translate-y-8 scale-98 pointer-events-none z-1";
const SPLASH_INACTIVE = "opacity-0 -translate-y-6 scale-96 pointer-events-none z-1";

const SCREEN_LABELS = {
  room: "Room Service",
  "spa-booking": "Spa Booking",
  climate: "Kontrol AC / Climate",
  lighting: "Pencahayaan / Lighting",
  curtains: "Tirai Otomatis",
  privacy: "Privasi & Aksesibilitas",
  receptionist: "Resepsionis & Darurat",
};

function App() {
  const [currentScreen, setCurrentScreen] = useState("splash");
  const [roomInitialView, setRoomInitialView] = useState("selection");
  const [spaSession, setSpaSession] = useState(0);
  const [isSplashMounted, setIsSplashMounted] = useState(true);

  const [inputMode, setInputMode] = useState("touch");
  const [largeText, setLargeText] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [showVoiceGuide, setShowVoiceGuide] = useState(false);
  const gestureCursorRef = useRef({ x: 0, y: 0, visible: false });
  const inputModeRef = useRef(inputMode);
  inputModeRef.current = inputMode;

  const splashTimerRef = useRef(null);
  const sendToEdgeRef = useRef(null);
  const { toastMessage, showToast } = useToast(ttsEnabled);

  const session = useRoomSession({
    showToast,
    sendToEdge: useCallback((type, payload) => sendToEdgeRef.current?.(type, payload), []),
  });

  const handleSleepMode = useCallback(
    async (mode = "touch") => {
      setInputMode(mode);
      try {
        await Promise.all([
          sendRoomControl({
            roomId: DEFAULT_ROOM_ID,
            target: "lights",
            command: "sleep_preset",
            value: { main: false, nightLamp: true },
            inputMode: mode,
          }),
          sendRoomControl({
            roomId: DEFAULT_ROOM_ID,
            target: "ac",
            command: "set_temp",
            value: 24,
            inputMode: mode,
          }),
        ]);
      } catch {
        // tetap jalan offline
      }
      sendToEdgeRef.current?.("room_control", { action: "sleep_mode" });
      showToast("Mode Tidur aktif: Lampu utama mati & AC 24°C.");
    },
    [showToast]
  );

  const handleVoiceIntent = useCallback(
    (intent) => {
      if (!intent?.action) return;
      setInputMode("voice");

      if (intent.action === "wake_up") {
        showToast("Gestura aktif — silakan ucapkan perintah suara");
      } else if (intent.action === "go_back") {
        setShowVoiceGuide(false);
        setCurrentScreen("landing");
        showToast("Kembali ke menu utama");
      } else if (intent.action === "open_screen" && intent.screen) {
        if (intent.screen === "spa-booking") setSpaSession((s) => s + 1);
        setCurrentScreen(intent.screen);
        showToast(`Membuka ${SCREEN_LABELS[intent.screen] || intent.screen}`);
      } else if (intent.action === "open_room_service") {
        setCurrentScreen("room");
        showToast("Membuka layanan Room Service");
      } else if (intent.action === "call_receptionist") {
        setCurrentScreen("receptionist");
        showToast("Membuka panggilan Resepsionis");
      } else if (intent.action === "emergency") {
        setCurrentScreen("receptionist");
        createServiceRequest({
          roomId: DEFAULT_ROOM_ID,
          requestType: "emergency",
          notes: "Perintah suara DARURAT dari kamar!",
        }).catch(() => {});
        showToast("Sinyal DARURAT dikirim ke Resepsionis!");
      } else if (intent.action === "sleep_mode") {
        handleSleepMode("voice");
      } else if (intent.action === "set_ac") {
        const temp = intent.value || 22;
        session.handleRoomControl("ac", "set_temp", temp, "voice");
        showToast(`Suhu AC diatur ke ${temp}°C`);
      } else if (intent.action === "lights_off" || intent.action === "lights_on") {
        const cmd = intent.action === "lights_off" ? "off" : "on";
        session.handleRoomControl("lights", cmd, cmd === "on", "voice");
        showToast(cmd === "off" ? "Lampu kamar dimatikan" : "Lampu kamar dinyalakan");
      } else if (intent.action === "curtains_open" || intent.action === "curtains_close") {
        const cmd = intent.action === "curtains_open" ? "open" : "close";
        session.handleRoomControl("curtains", cmd, undefined, "voice");
        showToast(cmd === "open" ? "Tirai kamar dibuka" : "Tirai kamar ditutup");
      } else if (intent.action === "set_touchless") {
        const shutterClosed = !intent.value;
        session.setPrivacyShield((prev) => {
          if (shutterClosed) {
            gestureCursorRef.current = { ...gestureCursorRef.current, visible: false };
          }
          sendToEdgeRef.current?.("toggle_shield", { shutterClosed });
          return { ...prev, shutterClosed };
        });
        showToast(intent.value ? "Touchless Gestur dinyalakan" : "Touchless Gestur dimatikan");
      } else if (intent.action === "set_sound") {
        const micMuted = !intent.value;
        session.setPrivacyShield((prev) => {
          sendToEdgeRef.current?.("toggle_shield", { micMuted });
          return { ...prev, micMuted };
        });
        showToast(intent.value ? "Fitur Suara dinyalakan" : "Fitur Suara dimatikan");
      }
    },
    [handleSleepMode, session, showToast]
  );

  const { edgeWsRef, sendToEdge } = useEdgeSocket({
    shutterClosed: session.privacyShield.shutterClosed,
    micMuted: session.privacyShield.micMuted,
    vacantMode: session.vacantMode,
    onGestureCursor: useCallback((payload) => {
      const visible = Boolean(payload.visible);
      if (visible && inputModeRef.current !== "gesture") {
        setInputMode("gesture");
      }
      gestureCursorRef.current = {
        x: (payload.x ?? 0.5) * window.innerWidth,
        y: (payload.y ?? 0.5) * window.innerHeight,
        visible,
      };
    }, []),
    onVoiceIntent: handleVoiceIntent,
    onHardwareStatus: useCallback(
      (payload) => session.setPrivacyShield((prev) => ({ ...prev, ...payload })),
      [session.setPrivacyShield]
    ),
  });
  sendToEdgeRef.current = sendToEdge;

  // Nonaktifkan Web Speech API browser secara default demi kepatuhan UU PDP (suara diproses lokal oleh Vosk di gestura-edge)
  const enableBrowserSpeech = import.meta.env.VITE_ENABLE_BROWSER_SPEECH === "true";
  useVoiceCommands({
    enabled: enableBrowserSpeech && !session.privacyShield.micMuted && !session.vacantMode,
    onIntent: handleVoiceIntent,
    onToast: showToast,
  });

  const handleSimulateVoice = useCallback(
    (transcript) => {
      if (session.privacyShield.micMuted || session.vacantMode) {
        showToast("Mikrofon sedang dimatikan (Privacy Shield aktif).");
        return;
      }
      if (edgeWsRef.current?.readyState === 1) {
        sendToEdge("simulate_voice", { transcript });
      } else {
        const intent = parseVoiceTranscript(transcript);
        if (intent) handleVoiceIntent(intent);
      }
      setShowVoiceGuide(false);
    },
    [edgeWsRef, handleVoiceIntent, sendToEdge, session.privacyShield.micMuted, session.vacantMode, showToast]
  );

  useEffect(() => {
    return () => {
      if (splashTimerRef.current) clearTimeout(splashTimerRef.current);
    };
  }, []);

  const handleSplashComplete = useCallback(() => {
    setCurrentScreen((prev) => (prev === "splash" ? "landing" : prev));
    if (splashTimerRef.current) clearTimeout(splashTimerRef.current);
    splashTimerRef.current = setTimeout(() => setIsSplashMounted(false), 850);
  }, []);

  const goLanding = useCallback(() => setCurrentScreen("landing"), []);

  const handleSelectService = useCallback((service) => {
    setInputMode((prev) => (prev === "gesture" ? "gesture" : "touch"));
    if (service.id === "room-service") {
      setRoomInitialView("selection");
      setCurrentScreen("room");
    } else if (service.id === "spa-booking") {
      setRoomInitialView("spa");
      setSpaSession((s) => s + 1);
      setCurrentScreen("spa-booking");
    } else {
      setCurrentScreen(service.id);
    }
  }, []);

  const handleToggleShield = useCallback(
    (key) => {
      session.toggleSimulatedShield(key, () =>
        setGestureCursor((c) => ({ ...c, visible: false }))
      );
    },
    [session.toggleSimulatedShield]
  );

  const roomNumber = session.roomConfig?.room?.room_number || "Villa 101";

  return (
    <div
      className={`relative w-screen h-dvh m-0 p-0 overflow-hidden box-border ${
        session.themeMode === "navy" || session.themeMode === "high-contrast"
          ? "bg-[#0F172A]"
          : "bg-[#e8f1ec]"
      }`}
    >
      {currentScreen !== "splash" && (
        <StatusBar
          roomNumber={roomNumber}
          temperatureC={session.privacyShield.temperatureC ?? 24.5}
          inputMode={inputMode}
          privacyShield={session.privacyShield}
          themeMode={session.themeMode}
          visible={currentScreen === "landing"}
          onOpenPrivacy={() => setCurrentScreen("privacy")}
          onOpenVoiceGuide={() => setShowVoiceGuide(true)}
        />
      )}

      {showVoiceGuide && (
        <VoiceGuideModal
          onClose={() => setShowVoiceGuide(false)}
          onSimulateVoice={handleSimulateVoice}
        />
      )}

      <GestureDwellOverlay
        cursorRef={gestureCursorRef}
        enabled={!session.privacyShield.shutterClosed && !session.vacantMode}
      />

      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-2xl bg-[#185752] px-5 py-3 text-sm font-semibold text-white shadow-xl">
          {toastMessage}
        </div>
      )}

      {session.vacantMode && <VacantOverlay />}

      {isSplashMounted && (
        <div
          className={`${LAYER_BASE} ${
            currentScreen === "splash" ? LAYER_ACTIVE : SPLASH_INACTIVE
          }`}
          aria-hidden={currentScreen !== "splash"}
        >
          <SplashScreen onComplete={handleSplashComplete} />
        </div>
      )}

      <div
        className={`${LAYER_BASE} ${
          currentScreen === "landing" ? LAYER_ACTIVE : LAYER_INACTIVE
        }`}
        aria-hidden={currentScreen !== "landing"}
      >
        <LandingScreen
          onSelectService={handleSelectService}
          onSleepMode={() => handleSleepMode("touch")}
          onOpenReceptionist={() => setCurrentScreen("receptionist")}
          themeMode={session.themeMode}
          largeText={largeText}
          brandName={
            session.roomConfig?.property?.theme_config?.brandName || "Gestura Smart Concierge"
          }
        />
      </div>

      <div
        className={`${LAYER_BASE} ${currentScreen === "room" ? LAYER_ACTIVE : LAYER_INACTIVE}`}
        aria-hidden={currentScreen !== "room"}
      >
        <RoomScreen
          initialView={currentScreen === "room" ? roomInitialView : "selection"}
          onBack={goLanding}
          roomId={DEFAULT_ROOM_ID}
          roomNumber={roomNumber}
          inputMode={inputMode}
          menuItemsFromApi={session.menuItems}
          activeOrders={session.activeOrders}
          ttsEnabled={ttsEnabled}
        />
      </div>

      <div
        className={`${LAYER_BASE} ${
          currentScreen === "spa-booking" ? LAYER_ACTIVE : LAYER_INACTIVE
        }`}
        aria-hidden={currentScreen !== "spa-booking"}
      >
        <SpaBooking
          key={spaSession}
          onBack={goLanding}
          roomId={DEFAULT_ROOM_ID}
          inputMode={inputMode}
          menuItemsFromApi={session.menuItems}
          ttsEnabled={ttsEnabled}
        />
      </div>

      <div
        className={`${LAYER_BASE} ${
          currentScreen === "climate" ? LAYER_ACTIVE : LAYER_INACTIVE
        }`}
        aria-hidden={currentScreen !== "climate"}
      >
        <ClimateScreen
          onBack={goLanding}
          roomState={session.roomState}
          onControl={session.handleRoomControl}
        />
      </div>

      <div
        className={`${LAYER_BASE} ${
          currentScreen === "lighting" ? LAYER_ACTIVE : LAYER_INACTIVE
        }`}
        aria-hidden={currentScreen !== "lighting"}
      >
        <LightingScreen
          onBack={goLanding}
          roomState={session.roomState}
          onControl={session.handleRoomControl}
        />
      </div>

      <div
        className={`${LAYER_BASE} ${
          currentScreen === "curtains" ? LAYER_ACTIVE : LAYER_INACTIVE
        }`}
        aria-hidden={currentScreen !== "curtains"}
      >
        <CurtainsScreen
          onBack={goLanding}
          roomState={session.roomState}
          onControl={session.handleRoomControl}
        />
      </div>

      <div
        className={`${LAYER_BASE} ${
          currentScreen === "privacy" ? LAYER_ACTIVE : LAYER_INACTIVE
        }`}
        aria-hidden={currentScreen !== "privacy"}
      >
        <PrivacyScreen
          onBack={goLanding}
          themeMode={session.themeMode}
          onChangeThemeMode={session.setThemeMode}
          largeText={largeText}
          onToggleLargeText={() => setLargeText((v) => !v)}
          ttsEnabled={ttsEnabled}
          onToggleTTS={() => setTtsEnabled((v) => !v)}
          privacyShield={session.privacyShield}
          onToggleSimulatedShield={handleToggleShield}
          roomState={session.roomState}
          onControl={session.handleRoomControl}
        />
      </div>

      <div
        className={`${LAYER_BASE} ${
          currentScreen === "receptionist" ? LAYER_ACTIVE : LAYER_INACTIVE
        }`}
        aria-hidden={currentScreen !== "receptionist"}
      >
        <ReceptionistScreen
          onBack={goLanding}
          roomId={DEFAULT_ROOM_ID}
          roomNumber={roomNumber}
          subscribeWs={session.subscribeWs}
          sendWs={session.sendWs}
          ttsEnabled={ttsEnabled}
          themeMode={session.themeMode}
        />
      </div>
    </div>
  );
}

export default App;
