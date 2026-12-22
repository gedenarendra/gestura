import React from "react";

const STATUS_BADGE = {
  Baru: "bg-amber-100 text-amber-800 border-amber-200",
  Diproses: "bg-sky-100 text-sky-800 border-sky-200",
  Selesai: "bg-emerald-100 text-emerald-800 border-emerald-200",
};

const INPUT_BADGE = {
  touch: "Sentuh",
  gesture: "Gestur ToF",
  voice: "Suara Lokal",
};

export function KitchenView({ orders, onUpdateOrderStatus }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif-brand text-2xl font-medium text-[#142520]">
            Antrean Pesanan Dapur &amp; Bar
          </h2>
          <p className="text-sm text-[#566861]">
            Pesanan F&amp;B dan Spa dari panel kamar masuk secara real-time tanpa identitas tamu (UU PDP).
          </p>
        </div>
        <div className="flex gap-2.5 text-xs font-semibold">
          <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-amber-800">
            Baru: {orders.filter((o) => o.status === "Baru").length}
          </span>
          <span className="rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-sky-800">
            Diproses: {orders.filter((o) => o.status === "Diproses").length}
          </span>
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="rounded-[20px] border border-[#1f746f]/12 bg-white p-10 text-center text-[#566861] shadow-[0_8px_22px_rgba(18,63,60,0.06)]">
          Belum ada pesanan masuk. Pesanan baru dari panel kamar akan muncul otomatis di sini.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {orders.map((order) => (
            <article
              key={order.id}
              className="flex flex-col justify-between rounded-[20px] border border-[#1f746f]/12 bg-white p-5 shadow-[0_8px_22px_rgba(18,63,60,0.06)]"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs uppercase tracking-wider text-[#566861]">Kamar</span>
                    <h3 className="font-serif-brand text-xl font-semibold text-[#185752]">
                      {order.room?.room_number || "Kamar"}
                    </h3>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                      STATUS_BADGE[order.status] || STATUS_BADGE.Baru
                    }`}
                  >
                    {order.status}
                  </span>
                </div>

                <div className="mt-2 flex items-center gap-2 text-xs text-[#566861]">
                  <span className="rounded-lg bg-[#e8f1ec] px-2 py-0.5 font-medium text-[#174f4c]">
                    Mode: {INPUT_BADGE[order.input_mode] || order.input_mode}
                  </span>
                  <span>
                    {new Date(order.created_at).toLocaleTimeString("id-ID", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>

                <ul className="mt-4 space-y-2 border-t border-[#1f746f]/10 pt-3 text-sm">
                  {(order.order_items || []).map((item) => (
                    <li key={item.id} className="flex justify-between gap-2">
                      <div>
                        <span className="font-semibold text-[#142520]">{item.quantity}×</span>{" "}
                        <span className="text-[#1b4845]">{item.menu_item?.name}</span>
                        {item.menu_item?.is_umkm_partner && (
                          <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                            UMKM
                          </span>
                        )}
                        {item.notes && (
                          <p className="text-xs italic text-[#566861]">Catatan: {item.notes}</p>
                        )}
                      </div>
                      <span className="font-medium text-[#142520]">
                        Rp{((item.menu_item?.price_idr || 0) * item.quantity).toLocaleString("id-ID")}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-5 border-t border-[#1f746f]/10 pt-3">
                <div className="mb-3 flex items-center justify-between text-sm font-semibold">
                  <span className="text-[#566861]">Total</span>
                  <span className="text-[#142520]">
                    Rp{Number(order.total_amount).toLocaleString("id-ID")}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={order.status === "Diproses" || order.status === "Selesai"}
                    onClick={() => onUpdateOrderStatus(order.id, "Diproses")}
                    className="cursor-pointer rounded-xl bg-[#1f746f] px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-[#174f4c] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Proses Pesanan
                  </button>
                  <button
                    type="button"
                    disabled={order.status === "Selesai"}
                    onClick={() => onUpdateOrderStatus(order.id, "Selesai")}
                    className="cursor-pointer rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Tandai Selesai
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
