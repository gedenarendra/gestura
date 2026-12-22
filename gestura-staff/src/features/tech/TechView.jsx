import React from "react";

export function TechView({ devices, onRefresh }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif-brand text-2xl font-medium text-[#142520]">
            Konsol Teknisi Gestura (Monitoring Edge)
          </h2>
          <p className="text-sm text-[#566861]">
            Memantau kesehatan panel Raspberry Pi 4, versi firmware OTA, suhu DS18B20, dan telemetri saklar privasi fisik (tanpa data tamu).
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="cursor-pointer rounded-xl bg-[#185752] px-4 py-2 text-xs font-semibold text-white hover:bg-[#134642]"
        >
          Muat Ulang Status
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {devices.map((dev) => {
          const shield = dev.privacy_shield_status || {};
          const lastBeat = dev.last_heartbeat ? new Date(dev.last_heartbeat) : null;
          const isOnline = lastBeat && Date.now() - lastBeat.getTime() < 120_000;

          return (
            <article
              key={dev.id}
              className="rounded-[20px] border border-[#1f746f]/12 bg-white p-5 shadow-[0_8px_22px_rgba(18,63,60,0.06)]"
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-xs text-[#566861]">
                    {dev.room?.property?.name} · {dev.room?.room_number || "Unassigned"}
                  </span>
                  <h3 className="font-mono text-base font-bold text-[#185752]">
                    {dev.serial_number}
                  </h3>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    isOnline
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-rose-100 text-rose-700"
                  }`}
                >
                  {isOnline ? "Online" : "Offline / Idle"}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-[#f8f9f6] p-3">
                  <span className="text-[#566861]">Firmware OTA</span>
                  <p className="mt-0.5 font-mono font-semibold text-[#142520]">
                    {dev.firmware_version}
                  </p>
                </div>
                <div className="rounded-xl bg-[#f8f9f6] p-3">
                  <span className="text-[#566861]">Suhu Kamar (DS18B20)</span>
                  <p className="mt-0.5 font-semibold text-[#142520]">
                    {shield.temperatureC ? `${shield.temperatureC}°C` : "—"}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2 text-xs font-medium">
                <span
                  className={`rounded-lg px-2.5 py-1 ${
                    shield.shutterClosed
                      ? "bg-rose-100 text-rose-700"
                      : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  Touchless: {shield.shutterClosed ? "OFF (Tertutup)" : "ON (Aktif)"}
                </span>
                <span
                  className={`rounded-lg px-2.5 py-1 ${
                    shield.micMuted
                      ? "bg-rose-100 text-rose-700"
                      : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  Sound: {shield.micMuted ? "OFF (Mute)" : "ON (Aktif)"}
                </span>
                <span className="rounded-lg bg-[#e8f1ec] px-2.5 py-1 text-[#174f4c]">
                  Mode Kosong: {shield.vacantMode ? "Ya" : "Tidak"}
                </span>
              </div>

              <p className="mt-3 text-[11px] text-[#566861]">
                Heartbeat terakhir:{" "}
                {lastBeat ? lastBeat.toLocaleString("id-ID") : "Belum pernah terhubung"}
              </p>
            </article>
          );
        })}
      </div>
    </div>
  );
}
