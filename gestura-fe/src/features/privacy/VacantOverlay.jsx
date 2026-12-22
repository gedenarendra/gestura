import React from "react";

export function VacantOverlay() {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0F172A] p-8 text-center text-[#F8FAFC]">
      <h2 className="text-2xl font-bold text-[#D4AF37]">Mode Kamar Kosong (Hemat Daya)</h2>
      <p className="mt-2 max-w-md text-sm text-slate-300">
        Sensor dan mikrofon dinonaktifkan secara otomatis karena kamar dalam status kosong.
        Resepsionis akan mengaktifkan kembali saat tamu check-in.
      </p>
    </div>
  );
}
