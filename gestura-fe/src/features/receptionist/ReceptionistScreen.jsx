import React from "react";
import { useReceptionCall } from "./useReceptionCall";

/**
 * Layar 6 – Panggilan Resepsionis & Tombol Darurat
 */
export function ReceptionistScreen({
  onBack,
  roomId,
  roomNumber = "Villa 101",
  subscribeWs,
  sendWs,
  ttsEnabled = false,
  themeMode = "teal",
}) {
  const {
    statusMessage,
    loading,
    callState,
    remoteAudioRef,
    sendRequest,
    startWebRTCCall,
    endWebRTCCall,
  } = useReceptionCall({
    roomId,
    roomNumber,
    subscribeWs,
    sendWs,
    ttsEnabled,
  });

  const isDark = themeMode === "navy" || themeMode === "high-contrast";

  return (
    <main
      className={`relative h-dvh w-screen overflow-hidden ${
        isDark ? "bg-[#0F172A] text-[#F8FAFC]" : "bg-[#f8f9f6] text-[#142520]"
      }`}
      aria-label="Panggilan Resepsionis dan Darurat"
    >
      <audio ref={remoteAudioRef} autoPlay className="hidden" />

      <div className="relative z-2 mx-auto box-border flex h-full w-full max-w-135 flex-col justify-between px-5 pt-16 pb-10">
        <header className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-20 min-w-20 cursor-pointer rounded-2xl border border-current/15 bg-transparent px-4 text-2xl font-bold"
            aria-label="Kembali ke menu utama"
          >
            ←
          </button>
          <div>
            <h1 className="m-0 text-2xl font-semibold">
              Resepsionis & Darurat
            </h1>
            <p className="m-0 text-sm opacity-75">
              Hubungi staf secara langsung tanpa ponsel pribadi
            </p>
          </div>
        </header>

        <section className="grid gap-4">
          <button
            type="button"
            disabled={loading}
            onClick={() =>
              sendRequest(
                "call_receptionist",
                "Tamu meminta dihubungi oleh resepsionis.",
                "Permintaan terkirim! Staf resepsionis akan segera menghubungi Anda.",
              )
            }
            className={`min-h-22 cursor-pointer rounded-2xl px-5 py-4 text-left font-semibold shadow-md transition ${
              isDark
                ? "bg-[#D4AF37] text-[#0F172A] hover:brightness-110"
                : "bg-[#185752] text-white hover:bg-[#134642]"
            }`}
          >
            <div className="text-lg">Minta Dihubungi Resepsionis (Default)</div>
            <div className="text-xs opacity-85">
              Notifikasi real-time ke dasbor resepsionis dengan pelacakan SLA
            </div>
          </button>

          {callState === "idle" ? (
            <button
              type="button"
              onClick={startWebRTCCall}
              className={`min-h-22 cursor-pointer rounded-2xl border px-5 py-4 text-left font-semibold transition ${
                isDark
                  ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                  : "border-[#185752]/30 bg-white text-[#185752]"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-lg">
                  Panggilan Suara Langsung (WebRTC)
                </span>
                <span className="h-3 w-3 rounded-full bg-emerald-500" />
              </div>
              <div className="text-xs opacity-80">
                Bicara langsung dengan resepsionis; indikator LED mikrofon
                menyala saat aktif
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => endWebRTCCall(true)}
              className="min-h-22 cursor-pointer rounded-2xl bg-rose-600 px-5 py-4 text-left font-semibold text-white"
            >
              <div className="flex items-center justify-between">
                <span className="text-lg">
                  {callState === "connected"
                    ? "Akhiri Panggilan Suara"
                    : "Batalkan Panggilan..."}
                </span>
                <span className="h-3.5 w-3.5 animate-pulse rounded-full bg-white" />
              </div>
              <div className="text-xs opacity-90">
                Mikrofon aktif selama sesi berlangsung
              </div>
            </button>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={() =>
              sendRequest(
                "emergency",
                "TOMBOL DARURAT ditekan dari panel kamar!",
                "Peringatan DARURAT telah dikirim ke Resepsionis!",
              )
            }
            className="min-h-22 cursor-pointer rounded-2xl border-2 border-rose-500 bg-rose-600/15 px-5 py-4 text-left font-bold text-rose-500 transition hover:bg-rose-600 hover:text-white"
          >
            <div className="text-lg">Tombol Darurat</div>
            <div className="text-xs opacity-85">
              Mengirim sinyal prioritas tertinggi ke seluruh staf jaga
            </div>
          </button>
        </section>

        <div className="min-h-12 text-center text-sm font-medium">
          {statusMessage && (
            <div className="rounded-xl bg-emerald-600/20 px-4 py-2.5 text-emerald-500">
              {statusMessage}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
