import React from "react";

const TYPE_LABEL = {
  housekeeping: "Housekeeping",
  call_receptionist: "Minta Dihubungi",
  emergency: "DARURAT",
  webrtc_call: "Panggilan Suara WebRTC",
};

export function ReceptionView({
  serviceRequests,
  rooms,
  incomingCallRoom,
  callActive,
  onAcceptCall,
  onEndCall,
  onUpdateRequestStatus,
  onToggleOccupancy,
}) {
  return (
    <div className="space-y-8">
      {/* Banner Panggilan Masuk WebRTC */}
      {(incomingCallRoom || callActive) && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-[#185752]/30 bg-white p-5 shadow-[0_8px_22px_rgba(18,63,60,0.1)]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1f746f]">
              {callActive ? "Panggilan Suara Aktif (WebRTC)" : "Panggilan Masuk dari Panel Kamar"}
            </p>
            <h3 className="font-serif-brand text-xl font-bold text-[#142520]">
              {incomingCallRoom?.room_number || incomingCallRoom?.roomId || "Kamar Tamu"}
            </h3>
          </div>
          <div className="flex gap-2">
            {!callActive && (
              <button
                type="button"
                onClick={onAcceptCall}
                className="cursor-pointer rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Terima Panggilan
              </button>
            )}
            <button
              type="button"
              onClick={onEndCall}
              className="cursor-pointer rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
            >
              Akhiri
            </button>
          </div>
        </div>
      )}

      {/* Kontrol Mode Kamar Kosong (Lapis Privasi ke-3) */}
      <section className="rounded-[20px] border border-[#1f746f]/12 bg-white p-5 shadow-[0_8px_22px_rgba(18,63,60,0.06)]">
        <div className="mb-4">
          <h2 className="font-serif-brand text-xl font-medium text-[#142520]">
            Status Keterisian &amp; Mode Kamar Kosong
          </h2>
          <p className="text-xs text-[#566861]">
            Sesuai UU PDP, staf tidak dapat menyalakan kamera/mikrofon dari jarak jauh, hanya menonaktifkan panel saat kamar kosong.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((room) => (
            <div
              key={room.id}
              className="flex items-center justify-between rounded-2xl border border-[#1f746f]/10 bg-[#f8f9f6] p-3.5"
            >
              <div>
                <p className="font-semibold text-[#142520]">{room.room_number}</p>
                <p className="text-xs text-[#566861]">
                  {room.status_occupied ? "Terisi (Panel Aktif)" : "Kosong (Mode Hemat/Privasi)"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onToggleOccupancy(room.id, !room.status_occupied)}
                className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  room.status_occupied
                    ? "bg-[#185752] text-white hover:bg-[#134642]"
                    : "border border-[#1f746f]/20 bg-white text-[#1b4845] hover:bg-[#e8f1ec]"
                }`}
              >
                {room.status_occupied ? "Set Kosong" : "Set Terisi"}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Antrean Permintaan Layanan & SLA */}
      <section className="space-y-4">
        <h2 className="font-serif-brand text-2xl font-medium text-[#142520]">
          Permintaan Layanan &amp; Panggilan Resepsionis
        </h2>
        {serviceRequests.length === 0 ? (
          <div className="rounded-[20px] border border-[#1f746f]/12 bg-white p-8 text-center text-[#566861] shadow-[0_8px_22px_rgba(18,63,60,0.06)]">
            Belum ada permintaan housekeeping atau panggilan resepsionis.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {serviceRequests.map((req) => (
              <article
                key={req.id}
                className={`rounded-[20px] border p-5 shadow-[0_8px_22px_rgba(18,63,60,0.06)] ${
                  req.request_type === "emergency" && req.status !== "Selesai"
                    ? "border-rose-400 bg-rose-50"
                    : "border-[#1f746f]/12 bg-white"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span
                      className={`text-xs font-bold uppercase tracking-wider ${
                        req.request_type === "emergency" ? "text-rose-600" : "text-[#1f746f]"
                      }`}
                    >
                      {TYPE_LABEL[req.request_type] || req.request_type}
                    </span>
                    <h3 className="font-serif-brand text-xl font-semibold text-[#142520]">
                      {req.room?.room_number}
                    </h3>
                  </div>
                  <span className="rounded-full bg-[#e8f1ec] px-2.5 py-0.5 text-xs font-semibold text-[#174f4c]">
                    {req.status}
                  </span>
                </div>

                {req.notes && <p className="mt-2 text-sm text-[#566861]">{req.notes}</p>}

                <div className="mt-3 flex items-center justify-between text-xs text-[#566861]">
                  <span>
                    Masuk:{" "}
                    {new Date(req.created_at).toLocaleTimeString("id-ID", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  {typeof req.response_time_sec === "number" && (
                    <span className="font-semibold text-emerald-700">
                      SLA Respons: {req.response_time_sec} dtk
                    </span>
                  )}
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={req.status !== "Baru"}
                    onClick={() => onUpdateRequestStatus(req.id, "Diproses")}
                    className="cursor-pointer rounded-xl bg-[#1f746f] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#174f4c] disabled:opacity-40"
                  >
                    Tangani
                  </button>
                  <button
                    type="button"
                    disabled={req.status === "Selesai"}
                    onClick={() => onUpdateRequestStatus(req.id, "Selesai")}
                    className="cursor-pointer rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
                  >
                    Selesai
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
