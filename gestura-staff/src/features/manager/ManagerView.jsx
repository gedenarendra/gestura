import React, { useEffect, useRef, useState } from "react";

export function ManagerView({
  analytics,
  menuItems,
  onCreateMenuItem,
  onToggleMenuAvailability,
  onDeleteMenuItem,
  onUpdateTheme,
}) {
  const [themeForm, setThemeForm] = useState({
    brandName: "Gestura × Ubud Sanctuary",
    defaultTheme: "teal",
  });
  const [themeSaved, setThemeSaved] = useState(false);
  const themeTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (themeTimerRef.current) clearTimeout(themeTimerRef.current);
    };
  }, []);
  const [form, setForm] = useState({
    category: "Morning Energize",
    name: "",
    description: "",
    price_idr: "",
    is_umkm_partner: false,
  });

  const handleSaveTheme = async (e) => {
    e.preventDefault();
    if (!onUpdateTheme) return;
    await onUpdateTheme(themeForm);
    setThemeSaved(true);
    if (themeTimerRef.current) clearTimeout(themeTimerRef.current);
    themeTimerRef.current = setTimeout(() => setThemeSaved(false), 2500);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name || !form.price_idr) return;
    await onCreateMenuItem({
      ...form,
      price_idr: Number(form.price_idr),
    });
    setForm({
      category: "Morning Energize",
      name: "",
      description: "",
      price_idr: "",
      is_umkm_partner: false,
    });
  };

  return (
    <div className="space-y-8">
      {/* KPI Analitik Upsell & Mode Input */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[20px] border border-[#1f746f]/12 bg-white p-5 shadow-[0_8px_22px_rgba(18,63,60,0.06)]">
          <p className="text-xs font-medium text-[#566861]">Total Pesanan</p>
          <p className="mt-1 font-serif-brand text-2xl font-bold text-[#142520]">
            {analytics?.total_orders ?? 0}
          </p>
        </div>
        <div className="rounded-[20px] border border-[#1f746f]/12 bg-white p-5 shadow-[0_8px_22px_rgba(18,63,60,0.06)]">
          <p className="text-xs font-medium text-[#566861]">Omzet Upsell F&amp;B / Spa</p>
          <p className="mt-1 font-serif-brand text-2xl font-bold text-[#185752]">
            Rp{Number(analytics?.total_revenue_idr ?? 0).toLocaleString("id-ID")}
          </p>
        </div>
        <div className="rounded-[20px] border border-[#1f746f]/12 bg-white p-5 shadow-[0_8px_22px_rgba(18,63,60,0.06)]">
          <p className="text-xs font-medium text-[#566861]">Kontribusi Mitra UMKM</p>
          <p className="mt-1 font-serif-brand text-2xl font-bold text-emerald-700">
            Rp{Number(analytics?.umkm_revenue_idr ?? 0).toLocaleString("id-ID")}
          </p>
        </div>
        <div className="rounded-[20px] border border-[#1f746f]/12 bg-white p-5 shadow-[0_8px_22px_rgba(18,63,60,0.06)]">
          <p className="text-xs font-medium text-[#566861]">Rata-rata SLA Respons Staf</p>
          <p className="mt-1 font-serif-brand text-2xl font-bold text-[#1f746f]">
            {analytics?.avg_response_time_sec ?? 0} detik
          </p>
        </div>
      </section>

      {/* Distribusi 3 Mode Input */}
      {analytics?.input_mode_counts && (
        <section className="rounded-[20px] border border-[#1f746f]/12 bg-white p-5 shadow-[0_8px_22px_rgba(18,63,60,0.06)]">
          <h3 className="font-serif-brand text-base font-semibold text-[#142520]">
            Penggunaan 3 Mode Input Tamu
          </h3>
          <div className="mt-3 flex flex-wrap gap-3 text-sm">
            <span className="rounded-xl bg-[#e8f1ec] px-4 py-2 text-[#142520]">
              Sentuh: <strong>{analytics.input_mode_counts.touch}</strong>
            </span>
            <span className="rounded-xl bg-amber-50 px-4 py-2 text-amber-800">
              Gestur ToF: <strong>{analytics.input_mode_counts.gesture}</strong>
            </span>
            <span className="rounded-xl bg-emerald-50 px-4 py-2 text-emerald-800">
              Suara Lokal: <strong>{analytics.input_mode_counts.voice}</strong>
            </span>
          </div>
        </section>
      )}

      {/* Tambah Menu & Kelola Katalog UMKM */}
      <section className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-[20px] border border-[#1f746f]/12 bg-white p-5 shadow-[0_8px_22px_rgba(18,63,60,0.06)]"
        >
          <h3 className="font-serif-brand text-lg font-semibold text-[#142520]">
            Tambah Item Katalog
          </h3>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1b4845]">Kategori</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full rounded-xl border border-[#1f746f]/20 bg-[#f8f9f6] px-3 py-2 text-sm text-[#142520]"
            >
              <option>Morning Energize</option>
              <option>Afternoon Bites</option>
              <option>Spa &amp; Wellness</option>
              <option>Local Tour (UMKM)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1b4845]">
              Nama Layanan / Menu
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Contoh: Kopi Kintamani"
              className="w-full rounded-xl border border-[#1f746f]/20 bg-[#f8f9f6] px-3 py-2 text-sm text-[#142520]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1b4845]">Deskripsi</label>
            <input
              type="text"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Keterangan singkat menu"
              className="w-full rounded-xl border border-[#1f746f]/20 bg-[#f8f9f6] px-3 py-2 text-sm text-[#142520]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1b4845]">Harga (IDR)</label>
            <input
              type="number"
              required
              min="1000"
              value={form.price_idr}
              onChange={(e) => setForm({ ...form, price_idr: e.target.value })}
              placeholder="45000"
              className="w-full rounded-xl border border-[#1f746f]/20 bg-[#f8f9f6] px-3 py-2 text-sm text-[#142520]"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-[#1b4845]">
            <input
              type="checkbox"
              checked={form.is_umkm_partner}
              onChange={(e) => setForm({ ...form, is_umkm_partner: e.target.checked })}
              className="h-4 w-4 rounded accent-[#185752]"
            />
            Mitra UMKM Lokal Bali
          </label>
          <button
            type="submit"
            className="w-full cursor-pointer rounded-xl bg-[#185752] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#134642]"
          >
            Simpan ke Katalog
          </button>
        </form>

        <div className="rounded-[20px] border border-[#1f746f]/12 bg-white p-5 shadow-[0_8px_22px_rgba(18,63,60,0.06)] lg:col-span-2">
          <h3 className="mb-4 font-serif-brand text-lg font-semibold text-[#142520]">
            Daftar Katalog Layanan &amp; F&amp;B
          </h3>
          <div className="space-y-2.5">
            {menuItems.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#1f746f]/10 bg-[#f8f9f6] p-3.5"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#142520]">{item.name}</span>
                    {item.is_umkm_partner && (
                      <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                        UMKM
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#566861]">
                    {item.category} · Rp{Number(item.price_idr).toLocaleString("id-ID")}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleMenuAvailability(item.id, !item.is_available)}
                    className={`cursor-pointer rounded-xl px-3 py-1 text-xs font-semibold ${
                      item.is_available
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {item.is_available ? "Tersedia" : "Habis"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteMenuItem(item.id)}
                    className="cursor-pointer rounded-xl bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-200"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pengaturan White-Label Theme (SSOT properties.theme_config) */}
      <section className="rounded-[20px] border border-[#1f746f]/12 bg-white p-5 shadow-[0_8px_22px_rgba(18,63,60,0.06)]">
        <h3 className="font-serif-brand text-lg font-semibold text-[#142520]">
          Kustomisasi Tema White-Label Panel Tamu
        </h3>
        <p className="mt-1 text-xs text-[#566861]">
          Perubahan disimpan ke PostgreSQL dan langsung memperbarui seluruh panel kamar secara real-time.
        </p>
        <form onSubmit={handleSaveTheme} className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1b4845]">
              Nama Brand Properti
            </label>
            <input
              type="text"
              value={themeForm.brandName}
              onChange={(e) => setThemeForm({ ...themeForm, brandName: e.target.value })}
              className="w-full rounded-xl border border-[#1f746f]/20 bg-[#f8f9f6] px-3 py-2 text-sm text-[#142520]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1b4845]">
              Tema Default Panel
            </label>
            <select
              value={themeForm.defaultTheme}
              onChange={(e) => setThemeForm({ ...themeForm, defaultTheme: e.target.value })}
              className="w-full rounded-xl border border-[#1f746f]/20 bg-[#f8f9f6] px-3 py-2 text-sm text-[#142520]"
            >
              <option value="teal">Teal Siang (Default)</option>
              <option value="navy">Malam Deep Navy (#0F172A + #D4AF37)</option>
              <option value="high-contrast">Kontras Tinggi (Aksesibilitas)</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full cursor-pointer rounded-xl bg-[#185752] px-4 py-2 text-sm font-semibold text-white hover:bg-[#134642]"
            >
              {themeSaved ? "✓ Tema Disinkronkan" : "Terapkan ke Semua Kamar"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
