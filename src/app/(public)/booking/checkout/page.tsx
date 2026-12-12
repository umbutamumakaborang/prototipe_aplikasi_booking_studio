"use client";

import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  type BookingRecord,
  formatRupiah,
  VOUCHER_RULES,
} from "@/lib/studio-data";
import {
  applyBookingVoucher,
  fetchBookingByIdOrLatest,
  updateBookingPaymentStatus,
} from "@/lib/studio-db";

function SimulatedQrisGraphic({ bookingId }: { bookingId: string }) {
  const size = 15;
  const cells: Array<{ x: number; y: number }> = [];
  let seed = 0;
  for (let i = 0; i < bookingId.length; i += 1) {
    seed = (seed * 33 + bookingId.charCodeAt(i)) % 1009;
  }

  function isFinderCorner(r: number, c: number) {
    const topL = r < 4 && c < 4;
    const topR = r < 4 && c >= size - 4;
    const botL = r >= size - 4 && c < 4;
    return topL || topR || botL;
  }

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (isFinderCorner(r, c)) continue;
      const bit = (seed + r * 17 + c * 29 + r * c) % 3 === 0;
      if (bit) {
        cells.push({ x: c, y: r });
      }
    }
  }

  return (
    <div className="mx-auto max-w-[260px] rounded-2xl border-2 border-[#0f172a] bg-white p-4 text-[#0f172a] shadow-sm">
      <div className="flex items-center justify-between border-b border-[#dbe4f0] pb-2 font-mono text-[11px] font-semibold">
        <span>QRIS KALUMBANG</span>
        <span>INSTAN</span>
      </div>

      <p className="mt-2 text-center text-xs font-semibold">
        STUDIO FOTO KALUMBANG
      </p>
      <p className="text-center font-mono text-[10px] text-[#57534e]">
        NMID: ID00202600{bookingId.replace(/[^0-9]/g, "").slice(-4) || "1088"}
      </p>

      <svg
        viewBox="0 0 170 170"
        width={200}
        height={200}
        role="img"
        aria-label={`Kode matriks QRIS simulasi untuk pesanan ${bookingId}`}
        className="mx-auto mt-2.5 block h-auto w-[200px]"
      >
        <rect width="170" height="170" fill="#FFFFFF" />
        <rect
          x="10"
          y="10"
          width="36"
          height="36"
          fill="none"
          stroke="#1C1917"
          strokeWidth="6"
        />
        <rect x="20" y="20" width="16" height="16" fill="#1C1917" />

        <rect
          x="124"
          y="10"
          width="36"
          height="36"
          fill="none"
          stroke="#1C1917"
          strokeWidth="6"
        />
        <rect x="134" y="20" width="16" height="16" fill="#1C1917" />

        <rect
          x="10"
          y="124"
          width="36"
          height="36"
          fill="none"
          stroke="#1C1917"
          strokeWidth="6"
        />
        <rect x="20" y="134" width="16" height="16" fill="#1C1917" />

        {cells.map((cell) => (
          <rect
            key={`${cell.x}-${cell.y}`}
            x={10 + cell.x * 10}
            y={10 + cell.y * 10}
            width="8"
            height="8"
            fill="#1C1917"
          />
        ))}
      </svg>

      <p className="mt-2 border-t border-[#d6cfc7] pt-2 text-center font-mono text-[10px] text-[#57534e]">
        BUKAN KODE PEMBAYARAN ASLI
      </p>
    </div>
  );
}

function CheckoutPageContent() {
  const searchParams = useSearchParams();
  const requestedId = searchParams.get("id");

  const [booking, setBooking] = useState<BookingRecord | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mutating, setMutating] = useState<boolean>(false);

  const [voucherInput, setVoucherInput] = useState<string>("");
  const [voucherFeedback, setVoucherFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const found = await fetchBookingByIdOrLatest(requestedId);
        if (cancelled) return;
        setBooking(found);
        if (found?.voucherCode) {
          setVoucherInput(found.voucherCode);
        }
      } catch (err) {
        if (cancelled) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : "Gagal membaca rincian pesanan dari Supabase."
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [requestedId]);

  async function handleApplyVoucher(e: React.FormEvent) {
    e.preventDefault();
    if (!booking) return;
    setVoucherFeedback(null);

    const code = voucherInput.trim().toUpperCase();
    if (!code) {
      setVoucherFeedback({
        type: "err",
        text: "Masukkan kode voucher terlebih dahulu (contoh: HEMAT20 atau STUDIO15K).",
      });
      return;
    }

    const rule = VOUCHER_RULES.find((v) => v.code === code);
    if (!rule) {
      setVoucherFeedback({
        type: "err",
        text: `Kode "${code}" tidak terdaftar. Gunakan HEMAT20 atau STUDIO15K untuk simulasi.`,
      });
      return;
    }

    if (booking.subtotal < rule.minSubtotal) {
      setVoucherFeedback({
        type: "err",
        text: `Minimal subtotal untuk kode ${rule.code} adalah ${formatRupiah(rule.minSubtotal)}.`,
      });
      return;
    }

    let discount = 0;
    if (rule.type === "percent") {
      const raw = Math.round((booking.subtotal * rule.value) / 100);
      discount = rule.maxDiscount ? Math.min(raw, rule.maxDiscount) : raw;
    } else {
      discount = rule.value;
    }

    const nextTotal = Math.max(0, booking.subtotal - discount);
    setMutating(true);
    try {
      const updated = await applyBookingVoucher(
        booking,
        rule.code,
        discount,
        nextTotal
      );
      setBooking(updated);
      setVoucherFeedback({
        type: "ok",
        text: `Voucher ${rule.code} aktif: potongan ${formatRupiah(discount)} diterapkan.`,
      });
    } catch (err) {
      setVoucherFeedback({
        type: "err",
        text:
          err instanceof Error
            ? err.message
            : "Gagal menerapkan kode voucher.",
      });
    } finally {
      setMutating(false);
    }
  }

  async function handleRemoveVoucher() {
    if (!booking) return;
    setMutating(true);
    try {
      const updated = await applyBookingVoucher(
        booking,
        null,
        0,
        booking.subtotal
      );
      setBooking(updated);
      setVoucherInput("");
      setVoucherFeedback({
        type: "ok",
        text: "Kode voucher dilepas. Tagihan kembali ke subtotal awal.",
      });
    } catch (err) {
      setVoucherFeedback({
        type: "err",
        text:
          err instanceof Error ? err.message : "Gagal melepas kode voucher.",
      });
    } finally {
      setMutating(false);
    }
  }

  async function handleSimulateConfirmPaid() {
    if (!booking || booking.status === "PAID") return;
    setMutating(true);
    try {
      const updated = await updateBookingPaymentStatus(booking.id, "PAID");
      setBooking(updated);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Gagal mengonfirmasi pembayaran ke Supabase."
      );
    } finally {
      setMutating(false);
    }
  }

  if (loading) {
    return (
      <div
        role="status"
        className="mx-auto max-w-5xl px-4 py-12 text-sm text-[var(--text-secondary)] sm:px-6"
      >
        Memuat ringkasan pesanan dan kode pembayaran QRIS dari Supabase...
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-error-fg)] bg-[var(--status-error-bg)] p-6 text-sm text-[var(--status-error-fg)]"
        >
          <p className="text-lg font-semibold tracking-tight">
            Terjadi Gangguan Pembacaan Pesanan
          </p>
          <p className="mt-1">{loadError}</p>
          <Link
            href="/booking"
            className="mt-4 inline-flex min-h-[44px] items-center rounded-md bg-[var(--accent)] px-4 py-2 font-semibold text-[var(--accent-fg)]"
          >
            Kembali ke Form Reservasi
          </Link>
        </div>
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="liquid-glass-card rounded-3xl border p-8 text-center">
          <h1 className="text-2xl font-bold tracking-tight">
            Pesanan Reservasi Tidak Ditemukan
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            {requestedId
              ? `Kode pesanan "${requestedId}" tidak tersedia di database Supabase.`
              : "Belum ada pesanan aktif yang dipilih untuk dibayar."}
          </p>
          <Link
            href="/booking"
            className="mt-5 inline-flex min-h-[44px] items-center rounded-md bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
          >
            Buat Reservasi Sesi Baru
          </Link>
        </div>
      </div>
    );
  }

  const isPaid = booking.status === "PAID";

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-6">
        <div>
          <p className="font-mono text-xs font-semibold text-[var(--accent-text)]">
            CHECKOUT PEMBAYARAN / {booking.invoiceNumber}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
            Ringkasan Pesanan & Pembayaran QRIS
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Periksa kembali rincian jadwal serta add-on Anda sebelum menekan
            tombol simulasi konfirmasi bayar.
          </p>
        </div>

        <span
          role="status"
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 font-mono text-xs font-semibold ${
            isPaid
              ? "bg-[var(--status-paid-bg)] text-[var(--status-paid-fg)]"
              : "bg-[var(--status-unpaid-bg)] text-[var(--status-unpaid-fg)]"
          }`}
        >
          {isPaid && <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
          <span>STATUS: {booking.status}</span>
        </span>
      </div>

      {isPaid && (
        <div
          role="status"
          className="mt-6 rounded-lg border border-[var(--status-paid-fg)] bg-[var(--status-paid-bg)] p-4 text-sm text-[var(--status-paid-fg)]"
        >
          <p className="font-semibold">
            Pembayaran Terkonfirmasi (Status Pesanan: PAID)
          </p>
          <p className="mt-1">
            Slot {booking.roomName} di {booking.branchName} pada {booking.date}{" "}
            pukul {booking.timeSlot} telah terkunci untuk{" "}
            {booking.customerName}.
          </p>
        </div>
      )}

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <section
            aria-labelledby="order-detail-heading"
            className="liquid-glass-card rounded-3xl border p-5 sm:p-6"
          >
            <h2
              id="order-detail-heading"
              className="text-lg font-semibold tracking-tight"
            >
              Detail Reservasi Sesi
            </h2>

            <dl className="mt-4 divide-y divide-[var(--border-subtle)] text-sm">
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-[var(--text-secondary)]">No. Invoice</dt>
                <dd className="font-mono font-semibold">
                  {booking.invoiceNumber}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-[var(--text-secondary)]">Pemesan</dt>
                <dd className="text-right font-medium">
                  {booking.customerName} ({booking.customerWhatsapp})
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-[var(--text-secondary)]">Cabang Studio</dt>
                <dd className="text-right font-semibold">
                  {booking.branchName} ({booking.city})
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-[var(--text-secondary)]">Ruangan Studio</dt>
                <dd className="text-right font-medium">{booking.roomName}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-[var(--text-secondary)]">
                  Tanggal & Slot Jam
                </dt>
                <dd className="text-right font-mono font-semibold">
                  {booking.date} | {booking.timeSlot} WIB
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-[var(--text-secondary)]">Jumlah Peserta</dt>
                <dd className="text-right font-medium">
                  {booking.participants} orang
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-[var(--text-secondary)]">
                  Warna Background
                </dt>
                <dd className="text-right font-medium">
                  {booking.backgroundName}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-[var(--text-secondary)]">Properti</dt>
                <dd className="text-right font-medium">
                  {booking.propNames.length > 0
                    ? booking.propNames.join(", ")
                    : "Tidak ada tambahan properti"}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-[var(--text-secondary)]">Opsi Soft File</dt>
                <dd className="text-right font-medium">
                  {booking.softFileLabel}
                </dd>
              </div>
            </dl>

            <div className="mt-5 space-y-2 border-t border-[var(--border-subtle)] pt-4 text-sm">
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">
                  Tarif Ruang Dasar
                </span>
                <span className="font-mono">
                  {formatRupiah(booking.basePrice)}
                </span>
              </div>
              {booking.extraPaxTotal > 0 && (
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">
                    Biaya Peserta Tambahan
                  </span>
                  <span className="font-mono">
                    {formatRupiah(booking.extraPaxTotal)}
                  </span>
                </div>
              )}
              {booking.backgroundPrice > 0 && (
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">
                    Add-on Warna Background
                  </span>
                  <span className="font-mono">
                    {formatRupiah(booking.backgroundPrice)}
                  </span>
                </div>
              )}
              {booking.propsTotal > 0 && (
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">
                    Add-on Properti Studio
                  </span>
                  <span className="font-mono">
                    {formatRupiah(booking.propsTotal)}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">
                  Paket Soft File
                </span>
                <span className="font-mono">
                  {formatRupiah(booking.softFilePrice)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[var(--border-subtle)] pt-2 font-medium">
                <span>Subtotal</span>
                <span className="font-mono">
                  {formatRupiah(booking.subtotal)}
                </span>
              </div>
              {booking.discountAmount > 0 && (
                <div className="flex justify-between text-[var(--status-paid-fg)]">
                  <span>Potongan Voucher ({booking.voucherCode})</span>
                  <span className="font-mono font-semibold">
                    -{formatRupiah(booking.discountAmount)}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-[var(--border-subtle)] pt-3 text-base font-semibold">
                <span>Total Pembayaran</span>
                <span className="font-mono text-lg text-[var(--accent-text)]">
                  {formatRupiah(booking.totalAmount)}
                </span>
              </div>
            </div>
          </section>

          <section
            aria-labelledby="voucher-heading"
            className="liquid-glass-card rounded-3xl border p-5"
          >
            <h2
              id="voucher-heading"
              className="text-base font-semibold tracking-tight"
            >
              Gunakan Voucher Code
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Kode simulasi tersedia:{" "}
              <span className="font-mono font-semibold">HEMAT20</span> (diskon
              20% maks Rp 40.000) atau{" "}
              <span className="font-mono font-semibold">STUDIO15K</span>{" "}
              (potongan Rp 15.000).
            </p>

            <form onSubmit={handleApplyVoucher} className="mt-3 space-y-2">
              <label
                htmlFor="checkout-voucher-code"
                className="block text-xs font-semibold"
              >
                Kode Voucher Promo
              </label>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <div className="flex-1">
                  <input
                    id="checkout-voucher-code"
                    type="text"
                    disabled={isPaid || mutating}
                    value={voucherInput}
                    onChange={(e) => setVoucherInput(e.target.value)}
                    placeholder="Ketik kode voucher, misal: HEMAT20"
                    className="min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3.5 py-2 font-mono text-sm uppercase disabled:opacity-60"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isPaid || mutating}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-[var(--border-control)] bg-[var(--bg-subtle)] px-4 py-2 text-sm font-semibold hover:bg-[var(--bg-page)] disabled:opacity-50"
                >
                  Terapkan Voucher
                </button>

                {booking.voucherCode && !isPaid && (
                  <button
                    type="button"
                    disabled={mutating}
                    onClick={handleRemoveVoucher}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-[var(--border-control)] px-3.5 py-2 text-xs font-semibold text-[var(--status-error-fg)] hover:bg-[var(--bg-subtle)]"
                  >
                    Hapus
                  </button>
                )}
              </div>
            </form>

            {voucherFeedback && (
              <p
                role={voucherFeedback.type === "err" ? "alert" : "status"}
                className={`mt-2.5 text-xs font-semibold ${
                  voucherFeedback.type === "err"
                    ? "text-[var(--status-error-fg)]"
                    : "text-[var(--status-paid-fg)]"
                }`}
              >
                {voucherFeedback.text}
              </p>
            )}
          </section>
        </div>

        <section
          aria-labelledby="qris-payment-heading"
          className="liquid-glass-card space-y-5 rounded-3xl border p-5 sm:p-6 lg:col-span-5"
        >
          <div className="text-center">
            <p className="font-mono text-xs font-semibold text-[var(--accent-text)]">
              PEMBAYARAN INSTAN
            </p>
            <h2
              id="qris-payment-heading"
              className="mt-1 text-xl font-bold tracking-tight"
            >
              Pindai Kode QRIS Simulasi
            </h2>
            <p className="mt-1 font-mono text-lg font-semibold">
              {formatRupiah(booking.totalAmount)}
            </p>
          </div>

          <SimulatedQrisGraphic bookingId={booking.invoiceNumber} />

          <div className="space-y-3 pt-2">
            {!isPaid ? (
              <button
                type="button"
                disabled={mutating}
                onClick={handleSimulateConfirmPaid}
                className="inline-flex min-h-[48px] w-full items-center justify-center rounded-md bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
              >
                {mutating ? "Memproses..." : "Simulasi Konfirmasi Bayar"}
              </button>
            ) : (
              <div className="rounded-md border border-[var(--status-paid-fg)] bg-[var(--status-paid-bg)] px-4 py-3 text-center text-sm font-semibold text-[var(--status-paid-fg)]">
                Status Pesanan: PAID (Sudah Dibayar)
              </div>
            )}

            <div className="grid gap-2.5 pt-1 sm:grid-cols-2">
              <Link
                href="/booking"
                className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-[var(--border-control)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold hover:bg-[var(--bg-page)]"
              >
                Buat Reservasi Baru
              </Link>
              <Link
                href="/"
                className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-[var(--border-control)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold hover:bg-[var(--bg-page)]"
              >
                Kembali ke Beranda
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function BookingCheckoutPage() {
  return (
    <Suspense
      fallback={
        <div
          role="status"
          className="mx-auto max-w-5xl px-4 py-12 text-sm text-[var(--text-secondary)] sm:px-6"
        >
          Menyiapkan halaman checkout pembayaran...
        </div>
      }
    >
      <CheckoutPageContent />
    </Suspense>
  );
}
