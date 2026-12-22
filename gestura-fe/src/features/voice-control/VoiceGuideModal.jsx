import React from "react";

const NAV_COMMANDS = [
  "room service",
  "spa booking",
  "climate",
  "lighting",
  "curtains",
  "privacy",
  "receptionist",
  "back",
  "go back",
];

const ACTION_COMMANDS = [
  "sleep mode",
  "set ac to 22",
  "turn off lights",
  "turn on lights",
  "open curtains",
  "close curtains",
  "emergency",
  "disable gesture",
  "mute mic",
];

export function VoiceGuideModal({ onClose, onSimulateVoice }) {
  const renderList = (commands) =>
    commands.map((cmd) => (
      <li key={cmd}>
        {onSimulateVoice ? (
          <button
            type="button"
            onClick={() => onSimulateVoice(cmd)}
            className="cursor-pointer rounded px-1 py-0.5 text-left underline decoration-[#185752]/40 underline-offset-2 hover:bg-[#185752]/10"
            title="Klik untuk simulasi perintah suara lokal"
          >
            &ldquo;{cmd}&rdquo;
          </button>
        ) : (
          <span>&ldquo;{cmd}&rdquo;</span>
        )}
      </li>
    ));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-white p-6 text-[#142520] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="m-0 text-lg font-bold text-[#185752]">
              Daftar Perintah Suara (Lokal)
            </h3>
            {onSimulateVoice && (
              <p className="m-0 text-[11px] text-[#566861]">
                Ucapkan ke mikrofon Vosk atau klik perintah untuk simulasi lokal
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 min-w-11 cursor-pointer rounded-xl bg-slate-100 text-sm font-bold"
          >
            ✕
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-xl bg-[#e8f1ec] p-2.5">
            <strong>Navigasi Layar</strong>
            <ul className="mt-1 mb-0 list-disc pl-4 space-y-0.5">
              {renderList(NAV_COMMANDS)}
            </ul>
          </div>
          <div className="rounded-xl bg-[#e8f1ec] p-2.5">
            <strong>Kontrol Cepat</strong>
            <ul className="mt-1 mb-0 list-disc pl-4 space-y-0.5">
              {renderList(ACTION_COMMANDS)}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
