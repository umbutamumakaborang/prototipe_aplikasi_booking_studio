"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { type BookingRecord, formatRupiah } from "@/lib/studio-data";
import { fetchBookings } from "@/lib/studio-db";

export default function AdminOverviewPage() {
  const [bookings, setBookings] = useState<BookingRecord[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const list = await fetchBookings();
        if (!cancelled) {
          setBookings(list);
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error
              ? err.message
              : "Gagal membaca data reservasi dari Supabase."
          );
          setBookings([]);
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const unpaidBookings = bookings?.filter((b) => b.status === "UNPAID") ?? [];
  const paidBookings = bookings?.filter((b) => b.status === "PAID") ?? [];
  const totalPaidAmount = paidBookings.reduce(
    (acc, item) => acc + item.totalAmount,
    0
  );

  return (
    <div className="space-y-8">
      <div className="border-b border-[var(--border-subtle)] pb-5">
        <p className="font-mono text-xs font-medium text-[var(--accent-text)]">
          01 / KONSOL OPERASIONAL SHIFT
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
          Ringkasan Shift Studio
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">
          Pantau antrean reservasi yang belum terkonfirmasi, buka kasir walk-in
          POS, atau lakukan rekonsiliasi tutup kasir akhir shift langsung dari
          database Supabase.
        </p>
      </div>

      {loadError && (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-error-fg)] bg-[var(--status-error-bg)] p-4 text-sm text-[var(--status-error-fg)]"
        >
          <p className="font-semibold">Kendala memuat data Supabase</p>
          <p className="mt-1">{loadError}</p>
        </div>
      )}

      {bookings === null && !loadError ? (
        <div
          role="status"
          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-sm text-[var(--text-secondary)]"
        >
          Memuat antrean reservasi shift aktif dari Supabase...
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <section
            aria-labelledby="unpaid-queue-heading"
            className="liquid-glass-card rounded-2xl border p-5 lg:col-span-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
              <div>
                <h2
                  id="unpaid-queue-heading"
                  className="text-lg font-semibold tracking-tight"
                >
                  Antrean Menunggu Pembayaran ({unpaidBookings.length})
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Tindak lanjuti pesanan berstatus UNPAID sebelum slot dimulai.
                </p>
              </div>
              <Link
                href="/admin/booking"
                className="inline-flex min-h-[44px] items-center rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
              >
                Kelola Semua Booking
              </Link>
            </div>

            {unpaidBookings.length === 0 ? (
              <div className="py-8 text-sm text-[var(--text-secondary)]">
                <p className="font-medium text-[var(--text-primary)]">
                  Tidak ada antrean UNPAID saat ini.
                </p>
                <p className="mt-1">
                  Semua reservasi yang tercatat sudah lunas. Anda dapat membuat
                  simulasi pesanan baru dari halaman{" "}
                  <Link
                    href="/booking"
                    className="font-semibold text-[var(--accent-text)] underline"
                  >
                    Reservasi Pelanggan
                  </Link>
                  .
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)]">
                {unpaidBookings.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                  >
                    <div>
                      <p className="font-mono text-xs font-semibold text-[var(--accent-text)]">
                        {item.invoiceNumber} | {item.date} pukul {item.timeSlot}
                      </p>
                      <p className="mt-0.5 text-sm font-semibold">
                        {item.customerName} ({item.participants} orang)
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {item.branchName} - {item.roomName}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-semibold">
                        {formatRupiah(item.totalAmount)}
                      </span>
                      <Link
                        href={`/booking/checkout?id=${encodeURIComponent(item.id)}`}
                        className="inline-flex min-h-[44px] items-center rounded-md border border-[var(--border-control)] px-3 py-2 text-xs font-semibold hover:bg-[var(--bg-subtle)]"
                      >
                        Buka Halaman Bayar
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            aria-labelledby="shift-actions-heading"
            className="liquid-glass-card space-y-4 rounded-2xl border p-5"
          >
            <h2
              id="shift-actions-heading"
              className="text-lg font-semibold tracking-tight"
            >
              Status Kas & Modul Cepat
            </h2>
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <p className="text-xs text-[var(--text-secondary)]">
                Total Booking PAID Tercatat
              </p>
              <p className="mt-1 font-mono text-xl font-semibold">
                {formatRupiah(totalPaidAmount)}
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Dari {paidBookings.length} transaksi berstatus PAID
              </p>
            </div>

            <div className="grid gap-2.5">
              <Link
                href="/admin/kasir"
                className="flex min-h-[44px] items-center justify-between rounded-md border border-[var(--border-control)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm font-medium hover:bg-[var(--bg-page)]"
              >
                <span>POS SYSTEM: Kasir</span>
                <span className="font-mono text-xs text-[var(--accent-text)]">
                  /admin/kasir
                </span>
              </Link>
              <Link
                href="/admin/reschedule"
                className="flex min-h-[44px] items-center justify-between rounded-md border border-[var(--border-control)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm font-medium hover:bg-[var(--bg-page)]"
              >
                <span>Transaction Reschedule</span>
                <span className="font-mono text-xs text-[var(--accent-text)]">
                  /admin/reschedule
                </span>
              </Link>
              <Link
                href="/admin/reports/pendapatan-ots"
                className="flex min-h-[44px] items-center justify-between rounded-md border border-[var(--border-control)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm font-medium hover:bg-[var(--bg-page)]"
              >
                <span>Laporan Pendapatan OTS</span>
                <span className="font-mono text-xs text-[var(--accent-text)]">
                  OTS Masuk
                </span>
              </Link>
              <Link
                href="/admin/reports/tutup-kasir"
                className="flex min-h-[44px] items-center justify-between rounded-md border border-[var(--border-control)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm font-medium hover:bg-[var(--bg-page)]"
              >
                <span>Rekonsiliasi Tutup Kasir</span>
                <span className="font-mono text-xs text-[var(--accent-text)]">
                  Akhir Shift
                </span>
              </Link>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
