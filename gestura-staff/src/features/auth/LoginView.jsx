import React, { useState } from "react";

const DEMO_USERS = [
  { username: "dapur", label: "Dapur / Bar" },
  { username: "resepsionis", label: "Resepsionis" },
  { username: "manajer", label: "Manajer Hotel" },
  { username: "teknisi", label: "Teknisi Gestura" },
];

export function LoginView({ onLogin, loginError }) {
  const [username, setUsername] = useState("dapur");
  const [password, setPassword] = useState("gestura123");

  const handleSubmit = async (e) => {
    e.preventDefault();
    await onLogin({ username, password });
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#e8f1ec] p-6 text-[#142520]">
      <div className="pointer-events-none fixed top-0 left-0 right-0 z-1 h-21" aria-hidden="true">
        <svg viewBox="0 0 1000 100" preserveAspectRatio="none" className="block h-full w-full">
          <defs>
            <linearGradient id="staffLoginHeaderTeal" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#174f4c" />
              <stop offset="60%" stopColor="#1a615d" />
              <stop offset="100%" stopColor="#1f746f" />
            </linearGradient>
          </defs>
          <path d="M 0 0 L 1000 0 L 1000 88 Q 500 58 0 88 Z" fill="url(#staffLoginHeaderTeal)" />
        </svg>
      </div>

      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-md space-y-5 rounded-3xl border border-[#1f746f]/12 bg-white p-8 shadow-[0_14px_34px_rgba(18,63,60,0.1)]"
      >
        <div className="flex flex-col items-center text-center">
          <img
            src="/Bunga%20kamboja%20GESTURA.png"
            alt="Gestura"
            className="mb-2 h-14 w-14 object-contain filter-[drop-shadow(0_4px_8px_rgba(20,34,30,0.12))]"
          />
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#1f746f]">
            Gestura Hospitality Platform
          </p>
          <h1 className="mt-1 font-serif-brand text-2xl font-medium text-[#142520]">
            Login Dasbor Staf &amp; Teknisi
          </h1>
          <p className="mt-1 text-xs text-[#566861]">
            Kontrol akses berbasis peran (RBAC) sesuai arsitektur sistem Gestura.
          </p>
        </div>

        <div className="flex flex-wrap justify-center gap-2">
          {DEMO_USERS.map((d) => (
            <button
              key={d.username}
              type="button"
              onClick={() => {
                setUsername(d.username);
                setPassword("gestura123");
              }}
              className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                username === d.username
                  ? "bg-[#185752] text-white shadow-sm"
                  : "border border-[#1f746f]/15 bg-[#f8f9f6] text-[#1b4845] hover:bg-[#e8f1ec]"
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#1b4845]">Username</label>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full rounded-xl border border-[#1f746f]/20 bg-[#f8f9f6] px-3.5 py-2.5 text-sm text-[#142520] outline-none focus:border-[#185752]"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#1b4845]">Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-[#1f746f]/20 bg-[#f8f9f6] px-3.5 py-2.5 text-sm text-[#142520] outline-none focus:border-[#185752]"
          />
        </div>

        {loginError && <p className="text-xs font-medium text-rose-600">{loginError}</p>}

        <button
          type="submit"
          className="w-full cursor-pointer rounded-2xl bg-[#185752] py-3.5 text-sm font-bold text-white shadow-[0_6px_16px_rgba(24,87,82,0.22)] transition hover:bg-[#134642]"
        >
          Masuk ke Dasbor
        </button>
      </form>

      <div className="pointer-events-none fixed bottom-0 left-0 right-0 z-1 h-20" aria-hidden="true">
        <svg viewBox="0 0 1000 100" preserveAspectRatio="none" className="block h-full w-full">
          <path d="M 0 12 Q 500 42 1000 12 L 1000 100 L 0 100 Z" fill="#17544f" />
        </svg>
      </div>
    </div>
  );
}
