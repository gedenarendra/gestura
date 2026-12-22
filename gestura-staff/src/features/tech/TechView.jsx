import React, { useState } from "react";

export function TechView({ devices, onRefresh, onDeployOta, onRollbackOta }) {
  const [otaVersions, setOtaVersions] = useState({});

  const getVersionInput = (dev) =>
    otaVersions[dev.id] ?? (dev.firmware_version === "1.0.1-ota" ? "1.0.2-ota" : "1.0.1-ota");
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
                <div className="rounded-xl bg-[#f8f9f6] p-3">
                  <span className="text-[#566861]">Sensor PIR AM312 &amp; Gestur</span>
                  <p className="mt-0.5 font-semibold text-[#142520]">
                    {shield.motionDetected ? "Gerak Terdeteksi" : "Hening"} ·{" "}
                    {shield.gestureMode || "sim"}
                  </p>
                </div>
                <div className="rounded-xl bg-[#f8f9f6] p-3">
                  <span className="text-[#566861]">Tuya WiFi IR Blaster</span>
                  <p className="mt-0.5 font-semibold text-[#142520]">
                    {shield.irLastCommand || "Standby"}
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

              {/* Kontrol Pembaruan OTA Bertanda Tangan (HMAC-SHA256) & Rollback */}
              {(onDeployOta || onRollbackOta) && (
                <div className="mt-4 rounded-xl border border-[#1f746f]/12 bg-[#f8f9f6] p-3 text-xs">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#142520]">
                      Pembaruan OTA Bertanda Tangan (HMAC-SHA256)
                    </span>
                    {dev.ota_state?.status && (
                      <span className="rounded-md bg-[#185752]/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#185752]">
                        {dev.ota_state.status}
                        {dev.ota_state.pendingVersion ? ` → ${dev.ota_state.pendingVersion}` : ""}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={getVersionInput(dev)}
                      onChange={(e) =>
                        setOtaVersions((prev) => ({ ...prev, [dev.id]: e.target.value }))
                      }
                      placeholder="1.0.1-ota"
                      className="w-32 rounded-lg border border-[#1f746f]/25 bg-white px-2.5 py-1.5 font-mono text-xs text-[#142520]"
                    />
                    <button
                      type="button"
                      onClick={() => onDeployOta?.(dev.id, getVersionInput(dev))}
                      className="cursor-pointer rounded-lg bg-[#185752] px-3 py-1.5 font-semibold text-white hover:bg-[#134642]"
                    >
                      Deploy OTA
                    </button>
                    <button
                      type="button"
                      onClick={() => onRollbackOta?.(dev.id)}
                      className="cursor-pointer rounded-lg border border-amber-600/30 bg-amber-50 px-3 py-1.5 font-semibold text-amber-800 hover:bg-amber-100"
                    >
                      Rollback
                    </button>
                  </div>
                  {dev.ota_state?.signature && (
                    <p className="mt-1.5 truncate font-mono text-[10px] text-[#566861]">
                      Sig: {dev.ota_state.signature}
                    </p>
                  )}
                </div>
              )}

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
