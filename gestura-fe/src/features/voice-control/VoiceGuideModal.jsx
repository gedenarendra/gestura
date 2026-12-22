import React from "react";

export function VoiceGuideModal({ onClose }) {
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
          <h3 className="m-0 text-lg font-bold text-[#185752]">
            Daftar Perintah Suara (Lokal)
          </h3>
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
              <li>&ldquo;room service&rdquo;</li>
              <li>&ldquo;spa booking&rdquo;</li>
              <li>&ldquo;climate&rdquo;</li>
              <li>&ldquo;lighting&rdquo;</li>
              <li>&ldquo;curtains&rdquo;</li>
              <li>&ldquo;privacy&rdquo;</li>
              <li>&ldquo;receptionist&rdquo;</li>
              <li><strong>&ldquo;back&rdquo; / &ldquo;go back&rdquo;</strong></li>
            </ul>
          </div>
          <div className="rounded-xl bg-[#e8f1ec] p-2.5">
            <strong>Kontrol Cepat</strong>
            <ul className="mt-1 mb-0 list-disc pl-4 space-y-0.5">
              <li>&ldquo;sleep mode&rdquo;</li>
              <li>&ldquo;set AC to 22&rdquo;</li>
              <li>&ldquo;turn off lights&rdquo;</li>
              <li>&ldquo;turn on lights&rdquo;</li>
              <li>&ldquo;open curtains&rdquo;</li>
              <li>&ldquo;close curtains&rdquo;</li>
              <li>&ldquo;emergency&rdquo;</li>
              <li>&ldquo;disable gesture&rdquo; / &ldquo;mute mic&rdquo;</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
