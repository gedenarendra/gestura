import React, { useMemo, useState } from "react";
import spaImage from "../../assets/gambar spa.png";
import { createOrder } from "../../shared/services/api";
import { speakTTS } from "../../shared/services/tts";

const TIMES = [
  "07.00",
  "08.00",
  "09.00",
  "10.00",
  "11.00",
  "12.00",
  "13.00",
  "14.00",
  "15.00",
  "16.00",
  "17.00",
];

const SPA_PRIMARY_CLASS =
  "w-full min-h-14.5 rounded-xl text-base font-bold cursor-pointer border-0 bg-[#1f746f] text-white shadow-[0_5px_13px_rgba(31,116,111,0.2)] hover:bg-[#175f5b]";
const SPA_SECONDARY_CLASS =
  "w-full min-h-14.5 rounded-xl text-base font-bold cursor-pointer border-0 bg-transparent text-[#1f746f]";
const SPA_CARD_CLASS =
  "bg-white border border-[#185752]/8 rounded-[20px] shadow-[0_5px_18px_rgba(18,63,60,0.07)]";
const SPA_BACK_CLASS =
  "border-0 bg-transparent text-[#15221e] text-[2.2rem] leading-none py-0 px-1 cursor-pointer";
const GUEST_STEPPER_BTN =
  "w-8 h-8 border-0 rounded-lg bg-transparent text-[#1f746f] text-lg font-bold leading-none cursor-pointer flex items-center justify-center transition-colors duration-150 hover:enabled:bg-[#1f746f]/12 disabled:opacity-40 disabled:cursor-not-allowed";

function formatRupiah(value) {
  return `Rp${value.toLocaleString("id-ID")}`;
}

function formatDate(dateValue) {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(`${dateValue}T12:00:00`));
}

function getEndTime(time) {
  const hour = Number(time.slice(0, 2)) + 1;
  return `${String(hour).padStart(2, "0")}.00`;
}

export function SpaBooking({
  onBack,
  roomId,
  inputMode = "touch",
  menuItemsFromApi = [],
  ttsEnabled = false,
}) {
  const [step, setStep] = useState("booking");
  const [selectedTime, setSelectedTime] = useState("14.00");
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [guests, setGuests] = useState(1);
  const spaItem = useMemo(
    () => menuItemsFromApi.find((m) => m.category === "Spa & Wellness"),
    [menuItemsFromApi],
  );
  const pricePerGuest = spaItem?.price_idr || 350000;
  const spaTitle = spaItem?.name || "Balinese Aromatherapy Massage 60m";
  const price = pricePerGuest * guests;
  const tax = Math.round(price * 0.1);
  const serviceFee = Math.round(price * 0.05);
  const total = price + tax + serviceFee;

  const handleConfirmSpa = async () => {
    if (spaItem?.id) {
      try {
        await createOrder({
          roomId,
          inputMode,
          items: [
            {
              menu_item_id: spaItem.id,
              quantity: guests,
              notes: `Jadwal Spa: ${selectedDate} pukul ${selectedTime} (${guests} tamu)`,
            },
          ],
        });
      } catch {
        // tetap lanjut ke tampilan konfirmasi
      }
    }
    speakTTS(
      `Reservasi ${spaTitle} terkonfirmasi untuk ${selectedTime}`,
      ttsEnabled,
    );
    setStep("confirmed");
  };

  return (
    <main
      className="relative w-screen h-dvh overflow-hidden bg-[#f8f9f6]"
      aria-label="SPA Booking"
    >
      <div
        className="absolute top-0 left-0 w-full h-21.25 z-5 pointer-events-none"
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 1000 100"
          preserveAspectRatio="none"
          className="w-full h-full block"
        >
          <defs>
            <linearGradient id="spaHeaderTeal" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#174f4c" />
              <stop offset="60%" stopColor="#1a615d" />
              <stop offset="100%" stopColor="#1f746f" />
            </linearGradient>
          </defs>
          <path
            d="M 0 0 L 1000 0 L 1000 88 Q 500 58 0 88 Z"
            fill="url(#spaHeaderTeal)"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="-mt-4 text-white font-georgia text-[clamp(1.25rem,4vw,1.7rem)] tracking-wider">
            GESTURA
          </span>
        </div>
      </div>

      <div className="relative z-2 max-w-120 h-full mx-auto pt-[5.4rem] px-5 pb-[5.2rem] box-border overflow-y-auto no-scrollbar max-h-short:pt-[4.8rem]">
        {step === "booking" && (
          <section className="flex flex-col min-h-full animate-spa-fade motion-reduce:animate-none">
            <header className="flex items-center gap-[0.7rem] mb-[1.15rem]">
              <button
                type="button"
                className={SPA_BACK_CLASS}
                onClick={onBack}
                aria-label="Kembali ke menu utama"
              >
                ←
              </button>
              <h1 className="m-0 font-georgia text-[clamp(1.55rem,5vw,1.9rem)] font-medium text-[#15221e]">
                SPA booking
              </h1>
            </header>

            <article
              className={`${SPA_CARD_CLASS} relative min-h-107.5 mb-4 flex flex-col items-center justify-start text-center pt-13 px-4 pb-6 box-border max-h-short:min-h-97.5 max-h-short:pt-[2.2rem]`}
            >
              <div className="w-55 h-52.5 flex items-center justify-center mb-[1.1rem]">
                <img
                  src={spaImage}
                  alt="Perawatan Pijat Bali"
                  className="w-full h-full object-cover object-center rounded-md"
                />
              </div>
              <h2 className="mt-0 mx-0 mb-[0.55rem] text-[#1b4845] text-[1.35rem] font-bold">
                Pijat Bali
              </h2>
              <p className="mt-0 mx-0 mb-[0.65rem] text-[#71827c]">
                60 menit · {guests} tamu
              </p>
              <strong className="text-[#1b7771] text-[1.18rem] font-bold">
                {formatRupiah(price)}
              </strong>

              <div className="mt-4 flex items-center gap-3">
                <span className="text-sm font-semibold text-[#1b4845]">
                  Jumlah tamu
                </span>
                <div className="flex items-center gap-1.5 bg-[#eaf1ed] rounded-[10px] py-1 px-1.5">
                  <button
                    type="button"
                    className={GUEST_STEPPER_BTN}
                    onClick={() =>
                      setGuests((current) => Math.max(1, current - 1))
                    }
                    disabled={guests <= 1}
                    aria-label="Kurangi jumlah tamu"
                  >
                    −
                  </button>
                  <span
                    className="min-w-6 text-center text-[0.95rem] font-bold text-[#15221e]"
                    aria-live="polite"
                  >
                    {guests}
                  </span>
                  <button
                    type="button"
                    className={GUEST_STEPPER_BTN}
                    onClick={() =>
                      setGuests((current) => Math.min(10, current + 1))
                    }
                    disabled={guests >= 10}
                    aria-label="Tambah jumlah tamu"
                  >
                    +
                  </button>
                </div>
              </div>
            </article>

            <button
              type="button"
              className="w-full min-h-23.5 border border-[#185752]/12 rounded-[18px] bg-white py-[0.9rem] px-[1.15rem] flex items-center justify-between text-[#15221e] cursor-pointer box-border"
              onClick={() => setStep("time")}
              aria-label="Pilih tanggal dan waktu reservasi"
            >
              <span className="flex items-center gap-[0.65rem]">
                <span className="text-[#1d8b83]" aria-hidden="true">
                  ▣
                </span>
                <span className="flex flex-col gap-[0.35rem]">
                  <strong className="font-bold">
                    {formatDate(selectedDate)}
                  </strong>
                  <small className="text-[#71827c] text-left">
                    Pilih waktu mulai
                  </small>
                </span>
              </span>
              <span className="text-[#25877f] font-bold">Edit</span>
            </button>

            <div className="mt-[1.15rem] flex flex-col gap-[0.7rem]">
              <button
                type="button"
                className={SPA_PRIMARY_CLASS}
                onClick={() => setStep("summary")}
              >
                → Tinjau reservasi
              </button>
              <button
                type="button"
                className={SPA_SECONDARY_CLASS}
                onClick={onBack}
              >
                Batal · kembali ke menu
              </button>
            </div>
          </section>
        )}

        {step === "time" && (
          <section className="flex flex-col min-h-full animate-spa-fade motion-reduce:animate-none">
            <header className="flex items-center gap-[0.7rem] mb-[0.2rem]">
              <button
                type="button"
                className={SPA_BACK_CLASS}
                onClick={() => setStep("booking")}
                aria-label="Kembali ke detail SPA"
              >
                ←
              </button>
            </header>

            <h1 className="mt-5 mx-0 mb-[1.1rem] text-[#15221e] font-georgia text-[clamp(1.55rem,5vw,2rem)] text-center font-medium">
              Luangkan waktu untuk pulih
            </h1>

            <div className={`${SPA_CARD_CLASS} pt-[1.1rem] px-[1.15rem] pb-5`}>
              <div className="flex justify-between items-center">
                <label
                  htmlFor="spa-time-date"
                  className="flex items-center gap-[0.55rem] min-w-0"
                >
                  <span className="text-[#1d8b83] font-bold">▣</span>
                  <input
                    id="spa-time-date"
                    type="date"
                    className="spa-date-input max-w-42.5 border-0 outline-none bg-transparent text-[#1b4845] font-[inherit] font-bold cursor-pointer"
                    value={selectedDate}
                    min={todayStr}
                    onChange={(event) => setSelectedDate(event.target.value)}
                    aria-label="Tanggal reservasi SPA"
                  />
                </label>
                <button
                  type="button"
                  className="shrink-0 cursor-pointer"
                  onClick={() => setStep("booking")}
                >
                  Ubah layanan
                </button>
              </div>
              <p className="text-[#71827c] mt-3 mx-0 mb-4">Pilih waktu mulai</p>

              <div className="grid grid-cols-3 gap-[0.7rem]">
                {TIMES.map((time) => (
                  <button
                    key={time}
                    type="button"
                    className={`min-h-14.5 border-0 rounded-xl text-base font-bold cursor-pointer ${
                      selectedTime === time
                        ? "bg-[#1f746f] text-white shadow-[0_4px_10px_rgba(31,116,111,0.18)]"
                        : "bg-[#f1f5f2] text-[#1b4845]"
                    }`}
                    onClick={() => setSelectedTime(time)}
                  >
                    {time}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              className={`${SPA_PRIMARY_CLASS} mt-5`}
              onClick={() => setStep("summary")}
            >
              Simpan
            </button>
          </section>
        )}

        {step === "summary" && (
          <section className="flex flex-col min-h-full animate-spa-fade motion-reduce:animate-none">
            <header className="flex items-center gap-[0.7rem] mb-[1.15rem]">
              <button
                type="button"
                className={SPA_BACK_CLASS}
                onClick={() => setStep("booking")}
                aria-label="Kembali ke detail SPA"
              >
                ←
              </button>
            </header>

            <h1 className="mt-2 mx-0 mb-[1.1rem] text-[#15221e] font-georgia text-[clamp(1.55rem,5vw,2rem)] text-left font-medium">
              Konfirmasi
            </h1>
            <div className={`${SPA_CARD_CLASS} p-5 mb-5`}>
              <div className="flex justify-between gap-4 my-[0.65rem]">
                <span className="text-[#71827c]">Perawatan</span>
                <b className="text-[#15221e] text-right font-bold">
                  {spaTitle}
                </b>
              </div>
              <div className="flex justify-between gap-4 my-[0.65rem]">
                <span className="text-[#71827c]">Tanggal</span>
                <b className="text-[#15221e] text-right font-bold">
                  {formatDate(selectedDate)}
                </b>
              </div>
              <div className="flex justify-between gap-4 my-[0.65rem]">
                <span className="text-[#71827c]">Waktu</span>
                <b className="text-[#15221e] text-right font-bold">
                  {selectedTime}–{getEndTime(selectedTime)}
                </b>
              </div>
              <div className="flex justify-between gap-4 my-[0.65rem]">
                <span className="text-[#71827c]">Tamu & lokasi</span>
                <b className="text-[#15221e] text-right font-bold">
                  {guests} tamu · Spa lantai 1
                </b>
              </div>
              <hr className="border-0 border-t border-[#dfe7e3] my-4" />
              <div className="flex justify-between gap-4 my-[0.65rem]">
                <span className="text-[#71827c]">
                  Harga perawatan ({guests} tamu)
                </span>
                <b className="text-[#15221e] text-right font-bold">
                  {formatRupiah(price)}
                </b>
              </div>
              <div className="flex justify-between gap-4 my-[0.65rem]">
                <span className="text-[#71827c]">Pajak (10%)</span>
                <b className="text-[#15221e] text-right font-bold">
                  {formatRupiah(tax)}
                </b>
              </div>
              <div className="flex justify-between gap-4 my-[0.65rem]">
                <span className="text-[#71827c]">Layanan (5%)</span>
                <b className="text-[#15221e] text-right font-bold">
                  {formatRupiah(serviceFee)}
                </b>
              </div>
              <div className="flex justify-between gap-4 my-[0.65rem] border-t border-[#dfe7e3] pt-[0.9rem]">
                <span className="text-[#71827c]">Total ilustratif</span>
                <b className="text-[#1f746f] text-[1.15rem] text-right font-bold">
                  {formatRupiah(total)}
                </b>
              </div>
            </div>

            <button
              type="button"
              className={`${SPA_PRIMARY_CLASS} mb-2`}
              onClick={handleConfirmSpa}
            >
              ✓ Konfirmasi reservasi
            </button>
            <button
              type="button"
              className={SPA_SECONDARY_CLASS}
              onClick={() => setStep("time")}
            >
              Ubah waktu
            </button>
          </section>
        )}

        {step === "confirmed" && (
          <section className="flex flex-col min-h-full items-center justify-center text-center pt-1 pb-6 animate-spa-fade motion-reduce:animate-none">
            <div className="w-19.5 h-19.5 rounded-full bg-[#1f746f] text-white flex items-center justify-center text-[2.2rem] mb-[1.35rem]">
              ✓
            </div>
            <small className="text-[#1f746f] font-bold">
              SIMULASI · SP-208-006
            </small>
            <h1 className="mt-6 mx-0 mb-[0.8rem] text-[#163f3b] font-georgia text-[2rem] font-bold">
              Reservasi terkonfirmasi*
            </h1>

            <div className="w-full max-w-107.5 mt-0 mx-0 mb-6 py-[1.1rem] px-5 border border-[#1f746f]/10 rounded-[18px] bg-white shadow-[0_5px_18px_rgba(18,63,60,0.07)] text-left">
              <div className="flex justify-between gap-4 my-[0.65rem]">
                <span className="text-[#71827c]">Perawatan</span>
                <strong className="text-[#15221e] text-right font-bold">
                  Pijat Bali · 60 menit
                </strong>
              </div>
              <div className="flex justify-between gap-4 my-[0.65rem]">
                <span className="text-[#71827c]">Tanggal</span>
                <strong className="text-[#15221e] text-right font-bold">
                  {formatDate(selectedDate)}
                </strong>
              </div>
              <div className="flex justify-between gap-4 my-[0.65rem]">
                <span className="text-[#71827c]">Waktu</span>
                <strong className="text-[#15221e] text-right font-bold">
                  {selectedTime}–{getEndTime(selectedTime)}
                </strong>
              </div>
              <div className="flex justify-between gap-4 my-[0.65rem]">
                <span className="text-[#71827c]">Tamu & lokasi</span>
                <strong className="text-[#15221e] text-right font-bold">
                  {guests} tamu · Spa lantai 1
                </strong>
              </div>
              <div className="flex justify-between gap-4 mb-[0.65rem] border-t border-[#dfe7e3] mt-[0.9rem] pt-[0.9rem]">
                <span className="text-[#71827c]">Total ilustratif</span>
                <strong className="text-[#15221e] text-right font-bold">
                  {formatRupiah(total)}
                </strong>
              </div>
            </div>

            <button
              type="button"
              className={`${SPA_PRIMARY_CLASS} max-w-90`}
              onClick={onBack}
            >
              ⌂ Kembali ke menu utama
            </button>
          </section>
        )}
      </div>

      <div
        className="absolute bottom-0 left-0 w-full h-21.25 z-5 pointer-events-none"
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 1000 100"
          preserveAspectRatio="none"
          className="w-full h-full block"
        >
          <path
            d="M 0 12 Q 500 42 1000 12 L 1000 100 L 0 100 Z"
            fill="#17544f"
          />
        </svg>
      </div>
    </main>
  );
}

export default SpaBooking;
