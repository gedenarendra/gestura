import React, { useEffect, useRef, useState } from "react";

export function PrivacyScreen({
  onBack,
  themeMode = "teal",
  onChangeThemeMode,
  largeText = false,
  onToggleLargeText,
  ttsEnabled = false,
  onToggleTTS,
  privacyShield = {},
  onToggleSimulatedShield,
  roomState = {},
  onControl,
}) {
  const doNotDisturb = Boolean(roomState?.doNotDisturb);
  const [saved, setSaved] = useState(false);
  const saveTimerRef = useRef(null);

  const isDark = themeMode === "navy" || themeMode === "high-contrast";

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  const handleSave = () => {
    setSaved(true);
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => setSaved(false), 2400);
  };

  return (
    <main
      className={`relative w-screen h-dvh overflow-hidden ${
        themeMode === "high-contrast"
          ? "bg-black text-white"
          : isDark
            ? "bg-[#0F172A] text-[#F8FAFC]"
            : "bg-[#f8f9f6] text-[#142520]"
      }`}
      aria-label="Pengaturan Aksesibilitas dan Privasi"
    >
      <div className="relative z-2 mx-auto box-border h-full w-full max-w-140 overflow-y-auto px-5 pt-16 pb-16 no-scrollbar">
        <header className="mb-4 flex items-center gap-3">
          <button
            type="button"
            className="min-h-20 min-w-20 cursor-pointer rounded-2xl border border-current/15 bg-transparent px-4 text-2xl font-bold"
            onClick={onBack}
            aria-label="Kembali ke menu utama"
          >
            ←
          </button>
          <div>
            <h1 className="m-0 font-georgia text-2xl font-medium">
              Aksesibilitas & Privasi
            </h1>
            <p className="m-0 text-xs opacity-75">
              Privasi fisik 3 lapis (tanpa simpan video/audio) & mode inklusif
            </p>
          </div>
        </header>

        <section className="space-y-4">
          {/* Status Privasi Fisik 3 Lapis */}
          <article
            className={`rounded-2xl border p-5 ${
              isDark
                ? "border-slate-700 bg-slate-900"
                : "border-[#1f746f]/15 bg-white shadow-sm"
            }`}
          >
            <h2 className="mt-0 mb-3 text-base font-bold">
              Kontrol Fitur &amp; Privasi Fisik
            </h2>
            <div className="grid gap-2.5 text-sm">
              <div className="flex items-center justify-between rounded-xl bg-current/5 p-3">
                <div>
                  <div className="font-semibold">
                    1. Fitur Touchless (Gestur &amp; Rana ToF)
                  </div>
                  <div className="text-xs opacity-75">
                    {!privacyShield.shutterClosed
                      ? "Nyala — Kursor jari telunjuk aktif (tanpa simpan video)"
                      : "Mati — Sensor gestur & rana dinonaktifkan"}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleSimulatedShield?.("shutterClosed")}
                  className={`min-h-11 cursor-pointer rounded-lg px-3.5 text-xs font-semibold ${
                    !privacyShield.shutterClosed
                      ? "bg-[#1f746f] text-white"
                      : "bg-rose-600/80 text-white"
                  }`}
                >
                  {!privacyShield.shutterClosed ? "Nyala" : "Mati"}
                </button>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-current/5 p-3">
                <div>
                  <div className="font-semibold">
                    2. Fitur Sound (Perintah Suara Lokal)
                  </div>
                  <div className="text-xs opacity-75">
                    {!privacyShield.micMuted
                      ? "Nyala — Mendengarkan perintah suara lokal (tanpa simpan audio)"
                      : "Mati — Mikrofon diputus/dinonaktifkan"}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleSimulatedShield?.("micMuted")}
                  className={`min-h-11 cursor-pointer rounded-lg px-3.5 text-xs font-semibold ${
                    !privacyShield.micMuted
                      ? "bg-[#1f746f] text-white"
                      : "bg-rose-600/80 text-white"
                  }`}
                >
                  {!privacyShield.micMuted ? "Nyala" : "Mati"}
                </button>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-current/5 p-3">
                <div>
                  <div className="font-semibold">
                    Jangan Ganggu (Do Not Disturb)
                  </div>
                  <div className="text-xs opacity-75">
                    Minta staf tidak mengetuk kamar
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onControl?.("dnd", "toggle", !doNotDisturb)}
                  className={`min-h-11 cursor-pointer rounded-lg px-3 text-xs font-semibold ${
                    doNotDisturb ? "bg-[#1f746f] text-white" : "bg-slate-500/20"
                  }`}
                >
                  {doNotDisturb ? "Aktif" : "Nonaktif"}
                </button>
              </div>
            </div>
          </article>

          {/* Pengaturan Aksesibilitas & Tema */}
          <article
            className={`rounded-2xl border p-5 ${
              isDark
                ? "border-slate-700 bg-slate-900"
                : "border-[#1f746f]/15 bg-white shadow-sm"
            }`}
          >
            <h2 className="mt-0 mb-3 text-base font-bold">
              Tampilan & Aksesibilitas
            </h2>

            <div className="mb-4">
              <div className="mb-2 text-xs font-semibold opacity-75">
                Tema Layar Panel
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "teal", label: "Teal Siang" },
                  { id: "navy", label: "Malam Navy" },
                  { id: "high-contrast", label: "Kontras Tinggi" },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onChangeThemeMode?.(t.id)}
                    className={`min-h-14 cursor-pointer rounded-xl border text-xs font-bold ${
                      themeMode === t.id
                        ? "border-[#D4AF37] bg-[#185752] text-white"
                        : "border-current/20 bg-transparent"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-2.5 text-sm">
              <div className="flex items-center justify-between rounded-xl bg-current/5 p-3">
                <div>
                  <div className="font-semibold">
                    Ukuran Teks Besar (Lansia)
                  </div>
                  <div className="text-xs opacity-75">
                    Memperbesar label dan tombol navigasi
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleLargeText}
                  className={`min-h-11 cursor-pointer rounded-lg px-3 text-xs font-semibold ${
                    largeText ? "bg-[#1f746f] text-white" : "bg-slate-500/20"
                  }`}
                >
                  {largeText ? "Aktif" : "Normal"}
                </button>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-current/5 p-3">
                <div>
                  <div className="font-semibold">
                    Text-to-Speech (Konfirmasi Suara)
                  </div>
                  <div className="text-xs opacity-75">
                    Membacakan konfirmasi aksi untuk tunanetra
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleTTS}
                  className={`min-h-11 cursor-pointer rounded-lg px-3 text-xs font-semibold ${
                    ttsEnabled ? "bg-[#1f746f] text-white" : "bg-slate-500/20"
                  }`}
                >
                  {ttsEnabled ? "Aktif" : "Nonaktif"}
                </button>
              </div>
            </div>
          </article>

          <button
            type="button"
            onClick={handleSave}
            className="min-h-20 w-full cursor-pointer rounded-2xl bg-[#1f746f] text-base font-bold text-white shadow-md"
          >
            {saved ? "✓ Preferensi Tersimpan" : "Simpan Preferensi"}
          </button>
        </section>
      </div>
    </main>
  );
}

export default PrivacyScreen;
