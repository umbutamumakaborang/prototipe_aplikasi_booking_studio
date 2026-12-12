"use client";

import { ArrowRight, RotateCcw, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { RescheduleModal } from "@/components/admin/RescheduleModal";
import {
  type BookingRecord,
  type BranchCrewMember,
  formatRupiah,
  type PaymentStatus,
  type RescheduleRecord,
  type StudioBranch,
} from "@/lib/studio-data";
import {
  fetchBookings,
  fetchBranchesWithStudios,
  fetchCrews,
  fetchReschedules,
  updateRescheduleBillStatusInDb,
} from "@/lib/studio-db";

function formatProcessedDate(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  const datePart = d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const timePart = d.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${datePart}, ${timePart} WIB`;
}

export default function AdminReschedulePage() {
  const [reschedules, setReschedules] = useState<RescheduleRecord[] | null>(
    null
  );
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [branches, setBranches] = useState<StudioBranch[]>([]);
  const [crews, setCrews] = useState<BranchCrewMember[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Search & Filter states
  const [query, setQuery] = useState<string>("");
  const [filterOpen, setFilterOpen] = useState<boolean>(false);
  const [billTypeFilter, setBillTypeFilter] = useState<
    "ALL" | "NO_BILL" | "HAS_BILL"
  >("ALL");
  const [billPaymentFilter, setBillPaymentFilter] = useState<
    "ALL" | PaymentStatus
  >("ALL");
  const [branchFilter, setBranchFilter] = useState<string>("ALL");

  const [modalOpen, setModalOpen] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [rscRows, bookingRows, branchRows, crewRows] = await Promise.all([
          fetchReschedules(),
          fetchBookings(),
          fetchBranchesWithStudios(false),
          fetchCrews(),
        ]);
        if (cancelled) return;
        setReschedules(rscRows);
        setBookings(bookingRows);
        setBranches(branchRows);
        setCrews(crewRows);
      } catch (err) {
        if (cancelled) return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Gagal memuat riwayat reschedule dari Supabase."
        );
        setReschedules([]);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleToggleBillPayment(record: RescheduleRecord) {
    setErrorMsg(null);
    try {
      const nextStatus: PaymentStatus =
        record.billStatus === "PAID" ? "UNPAID" : "PAID";
      await updateRescheduleBillStatusInDb(record.id, nextStatus);
      setReschedules((prev) =>
        (prev ?? []).map((item) =>
          item.id === record.id ? { ...item, billStatus: nextStatus } : item
        )
      );
      setStatusMsg(
        `Status pembayaran selisih tagihan (${record.invoiceNumber}) diubah menjadi ${nextStatus}.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Gagal memperbarui status pembayaran tagihan reschedule."
      );
    }
  }

  function resetFilters() {
    setQuery("");
    setBillTypeFilter("ALL");
    setBillPaymentFilter("ALL");
    setBranchFilter("ALL");
  }

  const activeFilterCount = [
    billTypeFilter !== "ALL",
    billPaymentFilter !== "ALL",
    branchFilter !== "ALL",
  ].filter(Boolean).length;

  const filtered = (reschedules ?? []).filter((item) => {
    if (billTypeFilter === "NO_BILL" && item.hasBill) return false;
    if (billTypeFilter === "HAS_BILL" && !item.hasBill) return false;
    if (billPaymentFilter !== "ALL") {
      if (!item.hasBill && billPaymentFilter === "UNPAID") return false;
      if (item.billStatus !== billPaymentFilter) return false;
    }
    if (
      branchFilter !== "ALL" &&
      item.from.branchId !== branchFilter &&
      item.to.branchId !== branchFilter
    ) {
      return false;
    }
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      return (
        item.id.toLowerCase().includes(q) ||
        item.invoiceNumber.toLowerCase().includes(q) ||
        item.customerName.toLowerCase().includes(q) ||
        item.from.branchName.toLowerCase().includes(q) ||
        item.to.branchName.toLowerCase().includes(q) ||
        item.from.roomName.toLowerCase().includes(q) ||
        item.to.roomName.toLowerCase().includes(q) ||
        item.crewName.toLowerCase().includes(q) ||
        item.note.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div>
          <p className="font-mono text-xs font-medium text-[var(--accent-text)]">
            TRANSACTION / RESCHEDULE LIST
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
            Transaction Reschedule List
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Log perubahan jadwal dan studio (From vs To), status tagihan
            tambahan, serta Crew pemroses langsung dari Supabase.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/admin/booking"
            className="inline-flex min-h-[44px] items-center rounded-md border border-[var(--border-control)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-semibold hover:bg-[var(--bg-subtle)]"
          >
            Buka Booking List
          </Link>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            disabled={bookings.length === 0 || branches.length === 0}
            className="inline-flex min-h-[44px] items-center rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
          >
            Proses Reschedule Baru
          </button>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-error-fg)] bg-[var(--status-error-bg)] p-4 text-sm font-medium text-[var(--status-error-fg)]"
        >
          {errorMsg}
        </div>
      )}

      {statusMsg && (
        <div
          role="status"
          className="rounded-lg border border-[var(--status-paid-fg)] bg-[var(--status-paid-bg)] px-4 py-3 text-sm font-medium text-[var(--status-paid-fg)]"
        >
          {statusMsg}
        </div>
      )}

      {/* Search Input & Filter Button */}
      <div className="liquid-glass-card space-y-4 rounded-2xl border p-4">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label
              htmlFor="reschedule-list-search"
              className="block text-xs font-semibold text-[var(--text-primary)]"
            >
              Cari Reschedule (ID Reschedule, No. Invoice, Cabang, atau Nama
              Crew)
            </label>
            <input
              id="reschedule-list-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ketik ID, INV/..., nama studio, atau nama Crew"
              className="mt-1.5 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3.5 py-2 text-sm"
            />
          </div>

          <button
            type="button"
            onClick={() => setFilterOpen((prev) => !prev)}
            aria-expanded={filterOpen}
            aria-controls="reschedule-filter-panel"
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

        {filterOpen && (
          <div
            id="reschedule-filter-panel"
            className="grid gap-4 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-3"
          >
            <div>
              <label
                htmlFor="filter-reschedule-bill"
                className="block text-xs font-semibold"
              >
                Jenis Tagihan Tambahan
              </label>
              <select
                id="filter-reschedule-bill"
                value={billTypeFilter}
                onChange={(e) =>
                  setBillTypeFilter(
                    e.target.value as "ALL" | "NO_BILL" | "HAS_BILL"
                  )
                }
                className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-sm"
              >
                <option value="ALL">Semua (No Bill & HAS BILL)</option>
                <option value="NO_BILL">No Bill (Bebas Biaya)</option>
                <option value="HAS_BILL">HAS BILL (Ada Selisih)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-reschedule-paystatus"
                className="block text-xs font-semibold"
              >
                Status Bayar Tagihan
              </label>
              <select
                id="filter-reschedule-paystatus"
                value={billPaymentFilter}
                onChange={(e) =>
                  setBillPaymentFilter(e.target.value as "ALL" | PaymentStatus)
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
                htmlFor="filter-reschedule-branch"
                className="block text-xs font-semibold"
              >
                Cabang Terkait
              </label>
              <select
                id="filter-reschedule-branch"
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-sm"
              >
                <option value="ALL">Semua Cabang</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.city})
                  </option>
                ))}
              </select>
            </div>

            {activeFilterCount > 0 && (
              <div className="sm:col-span-3">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[var(--border-control)] px-3.5 py-2 text-xs font-semibold hover:bg-[var(--bg-subtle)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset Filter Reschedule</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Reschedule Comparison Table */}
      {reschedules === null ? (
        <div
          role="status"
          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-sm text-[var(--text-secondary)]"
        >
          Memuat daftar riwayat reschedule dari Supabase...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
          <p className="text-lg font-semibold tracking-tight">
            Tidak ada catatan reschedule yang cocok
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Ubah kata kunci pencarian, setel ulang filter, atau proses
            reschedule dari menu Action di halaman Booking List.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex min-h-[44px] items-center rounded-md border border-[var(--border-control)] px-4 py-2 text-sm font-semibold hover:bg-[var(--bg-subtle)]"
            >
              Setel Ulang Filter
            </button>
            <Link
              href="/admin/booking"
              className="inline-flex min-h-[44px] items-center rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
            >
              Pilih dari Booking List
            </Link>
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <table className="w-full min-w-[980px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-primary)]">
                <th scope="col" className="px-4 py-3.5">
                  RESCHEDULE ID
                </th>
                <th scope="col" className="px-4 py-3.5">
                  DETAIL RESCHEDULE
                </th>
                <th scope="col" className="px-4 py-3.5">
                  DETAIL TAGIHAN
                </th>
                <th scope="col" className="px-4 py-3.5">
                  RESCHEDULE INFO
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filtered.map((item) => (
                <tr
                  key={item.id}
                  className="align-top transition-colors hover:bg-[var(--bg-page)]"
                >
                  <td className="px-4 py-4">
                    <p className="font-mono text-xs font-semibold text-[var(--accent-text)]">
                      {item.id.slice(0, 8).toUpperCase()}
                    </p>
                    <p className="mt-1 font-mono text-xs font-medium">
                      {item.invoiceNumber}
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      {item.customerName}
                    </p>
                  </td>

                  <td className="px-4 py-4">
                    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5">
                      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] p-2.5 text-xs">
                        <span className="font-mono text-[11px] font-semibold text-[var(--text-secondary)]">
                          From
                        </span>
                        <p className="mt-1 font-semibold">
                          {item.from.branchName}
                        </p>
                        <p className="text-[var(--text-secondary)]">
                          {item.from.roomName}
                        </p>
                        <p className="mt-1 font-mono font-medium">
                          {item.from.date} | {item.from.timeSlot}
                        </p>
                      </div>

                      <ArrowRight
                        className="h-4 w-4 shrink-0 text-[var(--accent-text)]"
                        aria-hidden="true"
                      />

                      <div className="rounded-md border border-[var(--border-control)] bg-[var(--bg-subtle)] p-2.5 text-xs">
                        <span className="font-mono text-[11px] font-semibold text-[var(--accent-text)]">
                          To
                        </span>
                        <p className="mt-1 font-semibold">
                          {item.to.branchName}
                        </p>
                        <p className="text-[var(--text-primary)]">
                          {item.to.roomName}
                        </p>
                        <p className="mt-1 font-mono font-semibold">
                          {item.to.date} | {item.to.timeSlot}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="px-4 py-4">
                    {!item.hasBill ? (
                      <div>
                        <span className="inline-flex rounded-full border border-[var(--border-control)] bg-[var(--bg-subtle)] px-2.5 py-0.5 font-mono text-xs font-semibold">
                          No Bill
                        </span>
                        <p className="mt-1 font-mono text-xs text-[var(--text-secondary)]">
                          Rp 0 (Tanpa selisih)
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex rounded-full bg-[var(--status-unpaid-bg)] px-2.5 py-0.5 font-mono text-xs font-semibold text-[var(--status-unpaid-fg)]">
                            HAS BILL
                          </span>
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                              item.billStatus === "PAID"
                                ? "bg-[var(--status-paid-bg)] text-[var(--status-paid-fg)]"
                                : "bg-[var(--status-error-bg)] text-[var(--status-error-fg)]"
                            }`}
                          >
                            {item.billStatus}
                          </span>
                        </div>
                        <p className="font-mono text-xs font-semibold">
                          +{formatRupiah(item.additionalAmount)}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            void handleToggleBillPayment(item);
                          }}
                          className="inline-flex min-h-[44px] items-center rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--bg-subtle)]"
                        >
                          {item.billStatus === "PAID"
                            ? "Ubah ke UNPAID"
                            : "Lunasi Tagihan"}
                        </button>
                      </div>
                    )}
                  </td>

                  <td className="max-w-[260px] px-4 py-4 text-xs">
                    <p className="font-medium text-[var(--text-primary)]">
                      {item.note}
                    </p>
                    <p className="mt-1.5 font-mono text-[11px] text-[var(--text-secondary)]">
                      Diproses: {formatProcessedDate(item.processedAt)}
                    </p>
                    <p className="mt-0.5 font-semibold text-[var(--accent-text)]">
                      Oleh: {item.crewName}
                    </p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <RescheduleModal
        open={modalOpen}
        branches={branches}
        crews={crews}
        bookings={bookings}
        initialBooking={null}
        onClose={() => setModalOpen(false)}
        onSuccess={({ updatedBooking, rescheduleRecord }) => {
          setBookings((prev) =>
            prev.map((b) => (b.id === updatedBooking.id ? updatedBooking : b))
          );
          setReschedules((prev) => [rescheduleRecord, ...(prev ?? [])]);
          setModalOpen(false);
          setStatusMsg(
            `Reschedule baru untuk invoice ${rescheduleRecord.invoiceNumber} berhasil disimpan ke Supabase.`
          );
        }}
      />
    </div>
  );
}
