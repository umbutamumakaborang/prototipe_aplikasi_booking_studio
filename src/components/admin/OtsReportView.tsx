"use client";

import {
  ChevronDown,
  FileText,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  filterOtsEntries,
  formatRupiah,
  generateRefCode,
  getTodayIsoDate,
  type OtsEntry,
  type StudioBranch,
} from "@/lib/studio-data";
import {
  createOtsTransactionInDb,
  deleteOtsTransactionInDb,
  fetchBranchesWithStudios,
  fetchOtsTransactions,
} from "@/lib/studio-db";

interface OtsReportViewProps {
  kind: "income" | "expense";
}

export function OtsReportView({ kind }: OtsReportViewProps) {
  const isIncome = kind === "income";
  const otsType = isIncome ? "INCOME" : "EXPENSE";

  const [entries, setEntries] = useState<OtsEntry[] | null>(null);
  const [branches, setBranches] = useState<StudioBranch[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [mutating, setMutating] = useState<boolean>(false);

  // Filter controls: Branch, Tanggal Penjualan Start, Tanggal Penjualan End
  const [branchFilter, setBranchFilter] = useState<string>("ALL");
  const [startDate, setStartDate] = useState<string>("2026-12-01");
  const [endDate, setEndDate] = useState<string>("2026-12-31");

  // Dropdown ACTION & Modals
  const [openActionId, setOpenActionId] = useState<string | null>(null);
  const [detailTarget, setDetailTarget] = useState<OtsEntry | null>(null);
  const [createOpen, setCreateOpen] = useState<boolean>(false);

  // New OTS Form State
  const [newBranchId, setNewBranchId] = useState<string>("");
  const [newCustomer, setNewCustomer] = useState<string>("");
  const [newMethod, setNewMethod] = useState<"QRIS" | "Tunai" | "Transfer VA">(
    isIncome ? "QRIS" : "Tunai"
  );
  const [newDate, setNewDate] = useState<string>(() => getTodayIsoDate());
  const [newAmount, setNewAmount] = useState<string>("");
  const [formError, setFormError] = useState<string | null>(null);

  const tableBodyRef = useRef<HTMLTableSectionElement>(null);
  const closeDetailRef = useRef<HTMLButtonElement>(null);
  const closeCreateRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [otsRows, branchRows] = await Promise.all([
          fetchOtsTransactions({ type: otsType }),
          fetchBranchesWithStudios(false),
        ]);
        if (cancelled) return;
        setEntries(otsRows);
        setBranches(branchRows);
        if (branchRows.length > 0) {
          setNewBranchId(branchRows[0].id);
        }
      } catch (err) {
        if (cancelled) return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Gagal memuat transaksi OTS dari Supabase."
        );
        setEntries([]);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [otsType]);

  useEffect(() => {
    if (!openActionId) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpenActionId(null);
    }
    function onMouseDown(e: MouseEvent) {
      if (
        tableBodyRef.current &&
        !tableBodyRef.current.contains(e.target as Node)
      ) {
        setOpenActionId(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onMouseDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onMouseDown);
    };
  }, [openActionId]);

  useEffect(() => {
    if (!detailTarget && !createOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setDetailTarget(null);
        setCreateOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    const timer = window.setTimeout(() => {
      if (detailTarget) closeDetailRef.current?.focus();
      if (createOpen) closeCreateRef.current?.focus();
    }, 30);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.clearTimeout(timer);
    };
  }, [detailTarget, createOpen]);

  function handleResetFilter() {
    setBranchFilter("ALL");
    setStartDate("");
    setEndDate("");
  }

  async function handleDeleteEntry(target: OtsEntry) {
    setErrorMsg(null);
    setMutating(true);
    try {
      await deleteOtsTransactionInDb(target.id);
      setEntries((prev) => (prev ?? []).filter((item) => item.id !== target.id));
      setOpenActionId(null);
      setFeedbackMsg(
        `Transaksi ${target.reffInvoice} telah dihapus dari database.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal menghapus transaksi OTS."
      );
    } finally {
      setMutating(false);
    }
  }

  async function handleCreateEntry(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const amountVal = Number(newAmount);
    if (!newBranchId) {
      setFormError("Pilih cabang outlet terlebih dahulu.");
      return;
    }
    if (!newCustomer.trim()) {
      setFormError(
        isIncome
          ? "Nama pelanggan walk-in wajib diisi."
          : "Nama vendor atau penerima pengeluaran wajib diisi."
      );
      return;
    }
    if (!newDate) {
      setFormError("Tanggal transaksi wajib diisi.");
      return;
    }
    if (!Number.isFinite(amountVal) || amountVal <= 0) {
      setFormError("Masukkan nominal transaksi lebih besar dari Rp 0.");
      return;
    }

    const prefix = isIncome ? "IN" : "OUT";
    const compactDate = newDate.replace(/-/g, "");
    const suffix = generateRefCode("OTS").split("-")[1] ?? "0001";
    const reffInvoice = `INV/OTS-${prefix}/${compactDate}/${suffix}`;

    setMutating(true);
    try {
      const now = new Date();
      const timePart = `${String(now.getHours()).padStart(2, "0")}:${String(
        now.getMinutes()
      ).padStart(2, "0")}:00`;
      const created = await createOtsTransactionInDb({
        branchId: newBranchId,
        reffInvoice,
        type: otsType,
        customerName: newCustomer.trim(),
        amount: Math.round(amountVal),
        paymentMethod: newMethod,
        saleDateIso: `${newDate}T${timePart}`,
      });

      setEntries((prev) => [created, ...(prev ?? [])]);
      setCreateOpen(false);
      setNewCustomer("");
      setNewAmount("");
      setFeedbackMsg(
        `Catatan ${created.reffInvoice} sebesar ${formatRupiah(created.amount)} berhasil disimpan ke Supabase.`
      );
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan transaksi OTS ke Supabase."
      );
    } finally {
      setMutating(false);
    }
  }

  const invalidDateOrder =
    Boolean(startDate && endDate) && startDate > endDate;

  const filtered = invalidDateOrder
    ? []
    : filterOtsEntries(entries ?? [], {
        branchId: branchFilter,
        startDate,
        endDate,
      });

  const totalAmount = filtered.reduce((sum, item) => sum + item.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div>
          <p className="font-mono text-xs font-medium text-[var(--accent-text)]">
            {isIncome
              ? "REPORTS / PENDAPATAN OTS"
              : "REPORTS / PENGELUARAN OTS"}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
            {isIncome
              ? "Laporan Pendapatan On-The-Spot (OTS)"
              : "Laporan Pengeluaran On-The-Spot (OTS)"}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {isIncome
              ? "Daftar penjualan langsung di outlet (walk-in, cetak ekstra, dan bingkai) tersinkronisasi dengan database Supabase."
              : "Daftar pengeluaran operasional langsung di outlet tersinkronisasi dengan database Supabase."}
          </p>
        </div>

        <button
          type="button"
          disabled={branches.length === 0}
          onClick={() => {
            setFormError(null);
            setCreateOpen(true);
          }}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>
            {isIncome ? "+ Catat Pendapatan OTS" : "+ Catat Pengeluaran OTS"}
          </span>
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-error-fg)] bg-[var(--status-error-bg)] p-4 text-sm font-medium text-[var(--status-error-fg)]"
        >
          {errorMsg}
        </div>
      )}

      {invalidDateOrder && (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-error-fg)] bg-[var(--status-error-bg)] p-4 text-sm font-medium text-[var(--status-error-fg)]"
        >
          Tanggal Penjualan Start ({startDate}) tidak boleh melampaui Tanggal
          Penjualan End ({endDate}). Sesuaikan rentang tanggal filter.
        </div>
      )}

      {feedbackMsg && (
        <div
          role="status"
          className="rounded-lg border border-[var(--status-paid-fg)] bg-[var(--status-paid-bg)] px-4 py-3 text-sm font-medium text-[var(--status-paid-fg)]"
        >
          {feedbackMsg}
        </div>
      )}

      {/* Filter Bar: Branch, Tanggal Penjualan Start, Tanggal Penjualan End */}
      <div className="liquid-glass-card space-y-4 rounded-2xl border p-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor={`ots-${kind}-branch`}
              className="block text-xs font-semibold"
            >
              Branch
            </label>
            <select
              id={`ots-${kind}-branch`}
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-sm"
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
              htmlFor={`ots-${kind}-start-date`}
              className="block text-xs font-semibold"
            >
              Tanggal Penjualan Start
            </label>
            <input
              id={`ots-${kind}-start-date`}
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor={`ots-${kind}-end-date`}
              className="block text-xs font-semibold"
            >
              Tanggal Penjualan End
            </label>
            <input
              id={`ots-${kind}-end-date`}
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-sm"
            />
          </div>

          <div className="flex flex-col justify-end">
            <div className="flex items-center justify-between gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2">
              <div>
                <span className="block text-[11px] text-[var(--text-secondary)]">
                  Total ({filtered.length} Transaksi)
                </span>
                <span className="font-mono text-sm font-semibold">
                  {formatRupiah(totalAmount)}
                </span>
              </div>
              {(branchFilter !== "ALL" || startDate || endDate) && (
                <button
                  type="button"
                  onClick={handleResetFilter}
                  aria-label="Setel ulang filter cabang dan tanggal"
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-[var(--border-control)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-semibold hover:bg-[var(--bg-page)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* OTS Table */}
      {entries === null ? (
        <div
          role="status"
          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-sm text-[var(--text-secondary)]"
        >
          Memuat tabel transaksi OTS dari Supabase...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
          <p className="text-lg font-semibold tracking-tight">
            Tidak ada transaksi OTS pada filter cabang dan rentang tanggal ini
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Perluas rentang Tanggal Penjualan Start/End atau tampilkan semua
            cabang studio.
          </p>
          <button
            type="button"
            onClick={handleResetFilter}
            className="mt-4 inline-flex min-h-[44px] items-center rounded-md border border-[var(--border-control)] px-4 py-2 text-sm font-semibold hover:bg-[var(--bg-subtle)]"
          >
            Tampilkan Semua Tanggal & Cabang
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] pb-20">
          <table className="w-full min-w-[920px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold">
                <th scope="col" className="px-4 py-3.5">
                  SALE ID
                </th>
                <th scope="col" className="px-4 py-3.5">
                  REFF INVOICE
                </th>
                <th scope="col" className="px-4 py-3.5">
                  CUSTOMER
                </th>
                <th scope="col" className="px-4 py-3.5">
                  PAYMENT METHOD
                </th>
                <th scope="col" className="px-4 py-3.5">
                  SALE DATE
                </th>
                <th scope="col" className="px-4 py-3.5 text-right">
                  ACTION
                </th>
              </tr>
            </thead>
            <tbody
              ref={tableBodyRef}
              className="divide-y divide-[var(--border-subtle)]"
            >
              {filtered.map((item) => {
                const menuOpen = openActionId === item.id;
                return (
                  <tr
                    key={item.id}
                    className="align-top transition-colors hover:bg-[var(--bg-page)]"
                  >
                    <td className="px-4 py-4">
                      <p className="font-mono text-xs font-semibold text-[var(--accent-text)]">
                        {item.id.slice(0, 8).toUpperCase()}
                      </p>
                      <span className="mt-1 inline-flex rounded-md border border-[var(--border-control)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium">
                        {item.branchName}
                      </span>
                      <p
                        className={`mt-1.5 font-mono text-xs font-semibold ${
                          isIncome
                            ? "text-[var(--status-paid-fg)]"
                            : "text-[var(--status-error-fg)]"
                        }`}
                      >
                        {isIncome ? "+" : "-"}
                        {formatRupiah(item.amount)}
                      </p>
                    </td>

                    <td className="px-4 py-4">
                      <p className="font-mono text-xs font-semibold">
                        {item.reffInvoice}
                      </p>
                    </td>

                    <td className="max-w-[260px] px-4 py-4">
                      <p className="font-semibold">{item.customer}</p>
                    </td>

                    <td className="px-4 py-4">
                      <p className="text-xs font-semibold">{item.method}</p>
                      <span className="mt-1 inline-flex rounded-full bg-[var(--status-paid-bg)] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--status-paid-fg)]">
                        PAID
                      </span>
                    </td>

                    <td className="px-4 py-4 font-mono text-xs">
                      <p className="font-semibold">{item.date}</p>
                      <p className="mt-0.5 text-[var(--text-secondary)]">
                        {item.time} WIB
                      </p>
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
                        aria-expanded={menuOpen}
                        aria-label={`Menu aksi untuk ${item.reffInvoice}`}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-xs font-semibold hover:bg-[var(--bg-subtle)]"
                      >
                        <span>Action</span>
                        <ChevronDown
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      </button>

                      {menuOpen && (
                        <div
                          role="menu"
                          aria-label={`Aksi transaksi ${item.reffInvoice}`}
                          className="absolute right-4 top-14 z-30 w-48 rounded-lg border border-[var(--border-control)] bg-[var(--bg-surface)] p-1.5 text-left shadow-lg"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenActionId(null);
                              setDetailTarget(item);
                            }}
                            className="flex min-h-[44px] w-full items-center gap-2 rounded-md px-3 py-2 text-xs font-semibold hover:bg-[var(--bg-subtle)]"
                          >
                            <FileText className="h-4 w-4" aria-hidden="true" />
                            <span>Lihat Detail Nota</span>
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            disabled={mutating}
                            onClick={() => {
                              void handleDeleteEntry(item);
                            }}
                            className="flex min-h-[44px] w-full items-center gap-2 rounded-md px-3 py-2 text-xs font-semibold text-[var(--status-error-fg)] hover:bg-[var(--bg-subtle)] disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                            <span>Hapus Catatan</span>
                          </button>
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

      {/* Detail Receipt Modal */}
      {detailTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ots-detail-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setDetailTarget(null)}
            aria-hidden="true"
          />
          <div className="liquid-glass-modal relative z-10 w-full max-w-md rounded-2xl border p-5">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div>
                <p className="font-mono text-xs font-semibold text-[var(--accent-text)]">
                  {detailTarget.id.slice(0, 8).toUpperCase()}
                </p>
                <h2
                  id="ots-detail-modal-title"
                  className="text-lg font-semibold tracking-tight"
                >
                  Rincian Nota OTS
                </h2>
              </div>
              <button
                ref={closeDetailRef}
                type="button"
                onClick={() => setDetailTarget(null)}
                aria-label="Tutup rincian nota"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--text-secondary)]">Reff Invoice</dt>
                <dd className="font-mono font-semibold">
                  {detailTarget.reffInvoice}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--text-secondary)]">Cabang</dt>
                <dd className="font-medium">{detailTarget.branchName}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--text-secondary)]">Customer</dt>
                <dd className="text-right font-medium">
                  {detailTarget.customer}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--text-secondary)]">Metode Bayar</dt>
                <dd className="font-semibold">{detailTarget.method}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--text-secondary)]">Tanggal & Jam</dt>
                <dd className="font-mono">
                  {detailTarget.date} {detailTarget.time} WIB
                </dd>
              </div>
              <div className="flex justify-between border-t border-[var(--border-subtle)] pt-2.5 text-base font-semibold">
                <dt>Nominal</dt>
                <dd className="font-mono">{formatRupiah(detailTarget.amount)}</dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      {/* Create New OTS Modal */}
      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ots-create-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setCreateOpen(false)}
            aria-hidden="true"
          />
          <div className="liquid-glass-modal relative z-10 max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border p-5">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h2
                id="ots-create-modal-title"
                className="text-lg font-semibold tracking-tight"
              >
                {isIncome
                  ? "Catat Transaksi Pendapatan OTS"
                  : "Catat Transaksi Pengeluaran OTS"}
              </h2>
              <button
                ref={closeCreateRef}
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Tutup formulir OTS"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleCreateEntry} className="mt-4 space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="rounded-md border border-[var(--status-error-fg)] bg-[var(--status-error-bg)] p-3 text-xs font-semibold text-[var(--status-error-fg)]"
                >
                  {formError}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="ots-new-branch"
                    className="block text-xs font-semibold"
                  >
                    Cabang Outlet
                  </label>
                  <select
                    id="ots-new-branch"
                    value={newBranchId}
                    onChange={(e) => setNewBranchId(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="ots-new-date"
                    className="block text-xs font-semibold"
                  >
                    Sale Date
                  </label>
                  <input
                    id="ots-new-date"
                    type="date"
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="ots-new-customer"
                  className="block text-xs font-semibold"
                >
                  {isIncome
                    ? "Nama Customer Walk-in / Rincian"
                    : "Nama Vendor / Penerima"}
                </label>
                <input
                  id="ots-new-customer"
                  type="text"
                  value={newCustomer}
                  onChange={(e) => setNewCustomer(e.target.value)}
                  placeholder={
                    isIncome
                      ? "Ketik nama pelanggan walk-in"
                      : "Contoh: Toko Kertas Foto Cabang"
                  }
                  className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="ots-new-method"
                    className="block text-xs font-semibold"
                  >
                    Payment Method
                  </label>
                  <select
                    id="ots-new-method"
                    value={newMethod}
                    onChange={(e) =>
                      setNewMethod(
                        e.target.value as "QRIS" | "Tunai" | "Transfer VA"
                      )
                    }
                    className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                  >
                    <option value="QRIS">QRIS</option>
                    <option value="Tunai">Tunai</option>
                    <option value="Transfer VA">Transfer VA</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="ots-new-amount"
                    className="block text-xs font-semibold"
                  >
                    Nominal (Rp)
                  </label>
                  <input
                    id="ots-new-amount"
                    type="number"
                    min={1000}
                    step={500}
                    value={newAmount}
                    onChange={(e) => setNewAmount(e.target.value)}
                    placeholder="Contoh: 50000"
                    className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 font-mono text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 border-t border-[var(--border-subtle)] pt-4">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="inline-flex min-h-[44px] items-center rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-4 py-2 text-sm font-semibold hover:bg-[var(--bg-subtle)]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={mutating}
                  className="inline-flex min-h-[44px] items-center rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  {mutating ? "Menyimpan..." : "Simpan Transaksi OTS"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
