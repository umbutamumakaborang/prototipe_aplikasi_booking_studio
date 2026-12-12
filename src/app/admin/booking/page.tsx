"use client";

import {
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { RescheduleModal } from "@/components/admin/RescheduleModal";
import {
  type BookingPaymentMethod,
  type BookingRecord,
  type BranchCrewMember,
  formatRupiah,
  type PaymentStatus,
  type StudioBranch,
} from "@/lib/studio-data";
import {
  fetchBookings,
  fetchBranchesWithStudios,
  fetchCrews,
  updateBookingPaymentStatus,
} from "@/lib/studio-db";

export default function AdminBookingPage() {
  const [bookings, setBookings] = useState<BookingRecord[] | null>(null);
  const [branches, setBranches] = useState<StudioBranch[]>([]);
  const [crews, setCrews] = useState<BranchCrewMember[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    text: string;
    rescheduleLink?: boolean;
  } | null>(null);

  // Search & Filter states
  const [query, setQuery] = useState<string>("");
  const [filterOpen, setFilterOpen] = useState<boolean>(false);
  const [branchFilter, setBranchFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | PaymentStatus>("ALL");
  const [methodFilter, setMethodFilter] = useState<
    "ALL" | BookingPaymentMethod
  >("ALL");
  const [softFileFilter, setSoftFileFilter] = useState<
    "ALL" | "free" | "paid"
  >("ALL");

  // Dropdown ACTION & Reschedule Modal states
  const [openActionId, setOpenActionId] = useState<string | null>(null);
  const [rescheduleTarget, setRescheduleTarget] =
    useState<BookingRecord | null>(null);
  const actionContainerRef = useRef<HTMLTableSectionElement>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [bookingRows, branchRows, crewRows] = await Promise.all([
          fetchBookings(),
          fetchBranchesWithStudios(false),
          fetchCrews(),
        ]);
        if (cancelled) return;
        setBookings(bookingRows);
        setBranches(branchRows);
        setCrews(crewRows);
      } catch (err) {
        if (cancelled) return;
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Gagal memuat daftar booking dari Supabase."
        );
        setBookings([]);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!openActionId) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpenActionId(null);
      }
    }

    function handlePointerDown(e: MouseEvent) {
      if (
        actionContainerRef.current &&
        !actionContainerRef.current.contains(e.target as Node)
      ) {
        setOpenActionId(null);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("mousedown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("mousedown", handlePointerDown);
    };
  }, [openActionId]);

  async function handleTogglePayment(record: BookingRecord) {
    setErrorMessage(null);
    try {
      const nextStatus: PaymentStatus =
        record.status === "PAID" ? "UNPAID" : "PAID";
      const updated = await updateBookingPaymentStatus(record.id, nextStatus);
      setBookings((prev) =>
        (prev ?? []).map((item) => (item.id === updated.id ? updated : item))
      );
      setOpenActionId(null);
      setFeedback({
        text: `Status invoice ${updated.invoiceNumber} diperbarui menjadi ${nextStatus}.`,
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Gagal memperbarui status pembayaran transaksi."
      );
    }
  }

  function resetAllFilters() {
    setQuery("");
    setBranchFilter("ALL");
    setStatusFilter("ALL");
    setMethodFilter("ALL");
    setSoftFileFilter("ALL");
  }

  const activeFilterCount = [
    branchFilter !== "ALL",
    statusFilter !== "ALL",
    methodFilter !== "ALL",
    softFileFilter !== "ALL",
  ].filter(Boolean).length;

  const filtered = (bookings ?? []).filter((item) => {
    if (branchFilter !== "ALL" && item.branchId !== branchFilter) return false;
    if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
    if (methodFilter !== "ALL" && item.paymentMethod !== methodFilter) {
      return false;
    }
    if (softFileFilter !== "ALL" && item.softFileType !== softFileFilter) {
      return false;
    }
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      return (
        item.invoiceNumber.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.customerName.toLowerCase().includes(q) ||
        item.customerWhatsapp.toLowerCase().includes(q) ||
        item.branchName.toLowerCase().includes(q) ||
        item.roomName.toLowerCase().includes(q) ||
        (item.voucherCode ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  const totalNominalFiltered = filtered.reduce(
    (sum, item) => sum + item.totalAmount,
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div>
          <p className="font-mono text-xs font-semibold text-[var(--accent-text)]">
            TRANSACTION / BOOKING LIST
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
            Booking List Studio
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Kelola seluruh invoice reservasi pelanggan dari Supabase, status
            pembayaran, dan proses reschedule jadwal.
          </p>
        </div>

        <Link
          href="/booking"
          className="inline-flex min-h-[44px] items-center rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
        >
          Tambah Transaksi Baru
        </Link>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-error-fg)] bg-[var(--status-error-bg)] p-4 text-sm font-medium text-[var(--status-error-fg)]"
        >
          {errorMessage}
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--status-paid-fg)] bg-[var(--status-paid-bg)] px-4 py-3 text-sm font-medium text-[var(--status-paid-fg)]"
        >
          <span>{feedback.text}</span>
          {feedback.rescheduleLink && (
            <Link
              href="/admin/reschedule"
              className="inline-flex min-h-[44px] items-center rounded-md border border-current px-3 py-1.5 text-xs font-semibold underline"
            >
              Lihat di Reschedule List
            </Link>
          )}
        </div>
      )}

      {/* Search Bar, Total Transaksi Info, & Filter Button */}
      <div className="liquid-glass-card space-y-4 rounded-2xl border p-4">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="flex-1">
            <label
              htmlFor="booking-list-search"
              className="block text-xs font-semibold text-[var(--text-primary)]"
            >
              Cari Transaksi (No. Invoice, Nama, Nomor HP, Cabang, atau Voucher)
            </label>
            <input
              id="booking-list-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ketik INV/..., nama customer, 0812..., atau kode voucher"
              className="mt-1.5 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3.5 py-2 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              aria-live="polite"
              className="flex min-h-[44px] items-center gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2"
            >
              <div>
                <span className="block text-[11px] font-medium text-[var(--text-secondary)]">
                  Total Transaksi
                </span>
                <span className="font-mono text-sm font-semibold">
                  {filtered.length} Invoice ({formatRupiah(totalNominalFiltered)})
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setFilterOpen((prev) => !prev)}
              aria-expanded={filterOpen}
              aria-controls="booking-filter-panel"
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-md border px-4 py-2 text-sm font-semibold transition-colors ${
                filterOpen || activeFilterCount > 0
                  ? "border-[var(--accent)] bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                  : "border-[var(--border-control)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>Filter</span>
              {activeFilterCount > 0 && (
                <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--accent)] px-1.5 font-mono text-xs text-[var(--accent-fg)]">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {filterOpen && (
          <div
            id="booking-filter-panel"
            className="grid gap-4 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div>
              <label
                htmlFor="filter-booking-branch"
                className="block text-xs font-semibold"
              >
                Cabang Studio
              </label>
              <select
                id="filter-booking-branch"
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-sm"
              >
                <option value="ALL">Semua Cabang</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name} ({branch.city})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-booking-status"
                className="block text-xs font-semibold"
              >
                Status Pembayaran
              </label>
              <select
                id="filter-booking-status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as "ALL" | PaymentStatus)
                }
                className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-sm"
              >
                <option value="ALL">Semua Status</option>
                <option value="PAID">PAID</option>
                <option value="UNPAID">UNPAID</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-booking-method"
                className="block text-xs font-semibold"
              >
                Metode Pembayaran
              </label>
              <select
                id="filter-booking-method"
                value={methodFilter}
                onChange={(e) =>
                  setMethodFilter(
                    e.target.value as "ALL" | BookingPaymentMethod
                  )
                }
                className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-sm"
              >
                <option value="ALL">Semua Metode</option>
                <option value="QRIS">QRIS</option>
                <option value="Transfer VA">Transfer VA</option>
                <option value="Tunai Kasir">Tunai Kasir</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-booking-softfile"
                className="block text-xs font-semibold"
              >
                Jenis Soft File
              </label>
              <select
                id="filter-booking-softfile"
                value={softFileFilter}
                onChange={(e) =>
                  setSoftFileFilter(
                    e.target.value as "ALL" | "free" | "paid"
                  )
                }
                className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-sm"
              >
                <option value="ALL">Semua Paket Soft File</option>
                <option value="free">Free Soft File</option>
                <option value="paid">Soft File Berbayar</option>
              </select>
            </div>

            {activeFilterCount > 0 && (
              <div className="sm:col-span-2 lg:col-span-4">
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[var(--border-control)] px-3.5 py-2 text-xs font-semibold hover:bg-[var(--bg-subtle)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset Semua Filter</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Booking Table */}
      {bookings === null ? (
        <div
          role="status"
          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-sm text-[var(--text-secondary)]"
        >
          Memuat daftar transaksi booking dari Supabase...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
          <p className="text-lg font-semibold tracking-tight">
            Tidak ada transaksi yang cocok dengan pencarian atau filter
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Coba kata kunci lain atau setel ulang parameter filter untuk melihat
            seluruh invoice.
          </p>
          <button
            type="button"
            onClick={resetAllFilters}
            className="mt-4 inline-flex min-h-[44px] items-center rounded-md border border-[var(--border-control)] px-4 py-2 text-sm font-semibold hover:bg-[var(--bg-subtle)]"
          >
            Tampilkan Semua Transaksi
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] pb-24">
          <table className="w-full min-w-[1040px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-primary)]">
                <th scope="col" className="px-4 py-3.5">
                  NO. INVOICE
                </th>
                <th scope="col" className="px-4 py-3.5">
                  CUSTOMER
                </th>
                <th scope="col" className="px-4 py-3.5">
                  BOOKING DETAIL
                </th>
                <th scope="col" className="px-4 py-3.5">
                  PRODUCT ADDON
                </th>
                <th scope="col" className="px-4 py-3.5">
                  VOUCHER CODE
                </th>
                <th scope="col" className="px-4 py-3.5">
                  PAYMENT METHOD
                </th>
                <th scope="col" className="px-4 py-3.5 text-right">
                  ACTION
                </th>
              </tr>
            </thead>
            <tbody
              ref={actionContainerRef}
              className="divide-y divide-[var(--border-subtle)]"
            >
              {filtered.map((item) => {
                const isMenuOpen = openActionId === item.id;
                return (
                  <tr
                    key={item.id}
                    className="align-top transition-colors hover:bg-[var(--bg-page)]"
                  >
                    <td className="px-4 py-4">
                      <p className="font-mono text-xs font-semibold text-[var(--accent-text)]">
                        {item.invoiceNumber}
                      </p>
                      <p className="mt-1.5 font-mono text-xs font-semibold">
                        {formatRupiah(item.totalAmount)}
                      </p>
                    </td>

                    <td className="px-4 py-4">
                      <p className="font-semibold">{item.customerName}</p>
                      <p className="mt-0.5 font-mono text-xs text-[var(--text-secondary)]">
                        {item.customerWhatsapp}
                      </p>
                      <span className="mt-1.5 inline-flex rounded-full border border-[var(--border-control)] bg-[var(--bg-subtle)] px-2.5 py-0.5 font-mono text-[11px] font-semibold">
                        Total Customer: {item.participants}
                      </span>
                    </td>

                    <td className="px-4 py-4">
                      <p className="font-semibold">{item.roomName}</p>
                      <p className="mt-0.5 font-mono text-xs text-[var(--text-secondary)]">
                        {item.date} | {item.timeSlot} WIB
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <span className="inline-flex rounded-md border border-[var(--border-control)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-semibold">
                          {item.branchName}
                        </span>
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            item.softFileType === "paid"
                              ? "bg-[var(--status-paid-bg)] text-[var(--status-paid-fg)]"
                              : "border border-[var(--border-control)] bg-[var(--bg-page)] text-[var(--text-primary)]"
                          }`}
                        >
                          {item.softFileType === "paid"
                            ? "Soft File Berbayar"
                            : "Free Soft File"}
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex max-w-[230px] flex-wrap gap-1.5">
                        <span className="inline-flex rounded-md border border-[var(--border-control)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium">
                          BG: {item.backgroundName}
                        </span>
                        {item.propNames.length > 0 ? (
                          item.propNames.map((propName) => (
                            <span
                              key={propName}
                              className="inline-flex rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]"
                            >
                              {propName}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-[var(--text-secondary)]">
                            Tanpa properti ekstra
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-4">
                      {item.voucherCode ? (
                        <div>
                          <span className="inline-flex rounded-md border border-[var(--border-control)] bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-xs font-semibold">
                            {item.voucherCode}
                          </span>
                          {item.discountAmount > 0 && (
                            <span className="mt-1 block font-mono text-[11px] text-[var(--status-paid-fg)]">
                              -{formatRupiah(item.discountAmount)}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="font-mono text-xs text-[var(--text-secondary)]">
                          -
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-4">
                      <p className="text-xs font-semibold">
                        {item.paymentMethod}
                      </p>
                      <span
                        className={`mt-1.5 inline-flex rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                          item.status === "PAID"
                            ? "bg-[var(--status-paid-bg)] text-[var(--status-paid-fg)]"
                            : "bg-[var(--status-unpaid-bg)] text-[var(--status-unpaid-fg)]"
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>

                    <td className="relative px-4 py-4 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenActionId((curr) =>
                            curr === item.id ? null : item.id
                          )
                        }
                        aria-haspopup="menu"
                        aria-expanded={isMenuOpen}
                        aria-label={`Menu aksi untuk invoice ${item.invoiceNumber}`}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-xs font-semibold hover:bg-[var(--bg-subtle)]"
                      >
                        <span>Action</span>
                        <ChevronDown
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      </button>

                      {isMenuOpen && (
                        <div
                          role="menu"
                          aria-label={`Daftar aksi ${item.invoiceNumber}`}
                          className="absolute right-4 top-14 z-30 w-52 rounded-lg border border-[var(--border-control)] bg-[var(--bg-surface)] p-1.5 text-left shadow-lg"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenActionId(null);
                              setRescheduleTarget(item);
                            }}
                            className="flex min-h-[44px] w-full items-center gap-2.5 rounded-md px-3 py-2 text-xs font-semibold hover:bg-[var(--bg-subtle)]"
                          >
                            <CalendarClock
                              className="h-4 w-4 text-[var(--accent-text)]"
                              aria-hidden="true"
                            />
                            <span>Reschedule Jadwal</span>
                          </button>

                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              void handleTogglePayment(item);
                            }}
                            className="flex min-h-[44px] w-full items-center gap-2.5 rounded-md px-3 py-2 text-xs font-medium hover:bg-[var(--bg-subtle)]"
                          >
                            <CheckCircle2
                              className="h-4 w-4 text-[var(--status-paid-fg)]"
                              aria-hidden="true"
                            />
                            <span>
                              {item.status === "PAID"
                                ? "Ubah ke UNPAID"
                                : "Konfirmasi PAID"}
                            </span>
                          </button>

                          <Link
                            role="menuitem"
                            href={`/booking/checkout?id=${encodeURIComponent(item.id)}`}
                            onClick={() => setOpenActionId(null)}
                            className="flex min-h-[44px] w-full items-center gap-2.5 rounded-md px-3 py-2 text-xs font-medium hover:bg-[var(--bg-subtle)]"
                          >
                            <ExternalLink
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                            <span>Buka Struk & QRIS</span>
                          </Link>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <RescheduleModal
        open={rescheduleTarget !== null}
        branches={branches}
        crews={crews}
        bookings={bookings ?? []}
        initialBooking={rescheduleTarget}
        onClose={() => setRescheduleTarget(null)}
        onSuccess={({ updatedBooking, rescheduleRecord }) => {
          setBookings((prev) =>
            (prev ?? []).map((item) =>
              item.id === updatedBooking.id ? updatedBooking : item
            )
          );
          setRescheduleTarget(null);
          setFeedback({
            text: `Reschedule untuk invoice ${rescheduleRecord.invoiceNumber} berhasil diproses (${
              rescheduleRecord.hasBill
                ? `HAS BILL +${formatRupiah(rescheduleRecord.additionalAmount)}`
                : "No Bill"
            }).`,
            rescheduleLink: true,
          });
        }}
      />
    </div>
  );
}
