import React, { useEffect, useState } from "react";

const INPUT_LABELS = {
  touch: "Mode: Sentuh",
  gesture: "Mode: Gestur ToF",
  voice: "Mode: Suara Lokal",
};

export function StatusBar({
  roomNumber = "Villa 101",
  temperatureC = 24.5,
  inputMode = "touch",
  privacyShield = {},
  themeMode = "teal",
  visible = true,
  onOpenPrivacy,
  onOpenVoiceGuide,
}) {
  const [timeStr, setTimeStr] = useState(() =>
    new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
  );

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeStr(
        new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
      );
    }, 15_000);
    return () => clearInterval(timer);
  }, []);

  const touchlessOn = !privacyShield.shutterClosed;
  const soundOn = !privacyShield.micMuted;
  const isDark = themeMode === "navy" || themeMode === "high-contrast";

  return (
    <div
      aria-hidden={!visible}
      className={`fixed top-2 left-1/2 z-40 flex w-[min(94%,720px)] -translate-x-1/2 items-center justify-between gap-2 rounded-full border px-3.5 py-1.5 text-xs shadow-md backdrop-blur-md transition-[transform,opacity] duration-300 ease-out ${
        visible
          ? "pointer-events-auto translate-y-0 opacity-100"
          : "pointer-events-none -translate-y-4 opacity-0"
      } ${
        isDark
          ? "border-[#D4AF37]/40 bg-[#0F172A]/90 text-[#F8FAFC]"
          : "border-white/40 bg-white/88 text-[#142520]"
      }`}
    >
      <div className="flex items-center gap-2.5 font-semibold">
        <span className={isDark ? "text-[#D4AF37]" : "text-[#185752]"}>{roomNumber}</span>
        <span className="opacity-40">•</span>
        <span>{timeStr}</span>
        <span className="opacity-40">•</span>
        <span>{temperatureC}°C</span>
      </div>

      <div className="flex items-center gap-1.5">
        <span
          className={`hidden rounded-full px-2.5 py-0.5 text-[11px] font-medium sm:inline-block ${
            isDark ? "bg-slate-800 text-slate-200" : "bg-[#e8f1ec] text-[#174f4c]"
          }`}
        >
          {INPUT_LABELS[inputMode] || INPUT_LABELS.touch}
        </span>

        <button
          type="button"
          onClick={onOpenPrivacy}
          className="flex cursor-pointer items-center gap-1.5 rounded-full bg-current/5 px-2.5 py-0.5 text-[11px] font-semibold transition hover:bg-current/10"
        >
          <span
            className={`h-2 w-2 rounded-full ${touchlessOn ? "bg-emerald-500" : "bg-rose-500"}`}
          />
          <span>Gestur {touchlessOn ? "ON" : "OFF"}</span>
          <span className="opacity-40">|</span>
          <span
            className={`h-2 w-2 rounded-full ${soundOn ? "bg-emerald-500" : "bg-rose-500"}`}
          />
          <span>Suara {soundOn ? "ON" : "OFF"}</span>
        </button>

        {onOpenVoiceGuide && (
          <button
            type="button"
            onClick={onOpenVoiceGuide}
            className="cursor-pointer rounded-full bg-current/10 px-2 py-0.5 text-[11px] font-bold transition hover:bg-current/20"
            title="Daftar Perintah Suara"
          >
            ? Suara
          </button>
        )}
      </div>
    </div>
  );
}
