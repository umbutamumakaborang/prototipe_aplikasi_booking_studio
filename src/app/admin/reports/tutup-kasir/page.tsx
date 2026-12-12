"use client";

import { useEffect, useState } from "react";
import {
  type CashierShiftLog,
  formatRupiah,
  type OtsEntry,
  type StudioBranch,
} from "@/lib/studio-data";
import {
  closeCashierShiftInDb,
  fetchBranchesWithStudios,
  fetchCashierLogs,
  fetchOtsTransactions,
} from "@/lib/studio-db";

export default function TutupKasirPage() {
  const [branches, setBranches] = useState<StudioBranch[]>([]);
  const [branchId, setBranchId] = useState<string>("");
  const [otsEntries, setOtsEntries] = useState<OtsEntry[] | null>(null);
  const [branchShifts, setBranchShifts] = useState<CashierShiftLog[]>([]);

  const [dateScope, setDateScope] = useState<string>("");
  const [openingCash, setOpeningCash] = useState<number>(300000);
  const [physicalCashInput, setPhysicalCashInput] = useState<string>("340000");
  const [cashierName, setCashierName] = useState<string>("");
  const [shiftClosedAt, setShiftClosedAt] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadInitial() {
      try {
        const [branchRows, otsRows] = await Promise.all([
          fetchBranchesWithStudios(false),
          fetchOtsTransactions(),
        ]);
        if (cancelled) return;
        setBranches(branchRows);
        setOtsEntries(otsRows);
        if (branchRows.length > 0) {
          setBranchId(branchRows[0].id);
        }
      } catch (err) {
        if (cancelled) return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Gagal memuat data rekonsiliasi dari Supabase."
        );
        setOtsEntries([]);
      }
    }
    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!branchId) return;
    let cancelled = false;
    async function loadShifts() {
      try {
        const logs = await fetchCashierLogs(branchId);
        if (cancelled) return;
        setBranchShifts(logs);
      } catch {
        if (!cancelled) {
          setBranchShifts([]);
        }
      }
    }
    void loadShifts();
    return () => {
      cancelled = true;
    };
  }, [branchId]);

  const selectedBranch =
    branches.find((b) => b.id === branchId) ?? branches[0] ?? null;
  const openShift = branchShifts.find((s) => s.closedAt === null) ?? null;

  const scopedOts = (otsEntries ?? []).filter((item) => {
    if (selectedBranch && item.branchId !== selectedBranch.id) return false;
    if (dateScope && item.date !== dateScope) return false;
    return true;
  });

  const cashIncome = scopedOts
    .filter((item) => item.type === "INCOME" && item.method === "Tunai")
    .reduce((sum, item) => sum + item.amount, 0);

  const nonCashIncome = scopedOts
    .filter((item) => item.type === "INCOME" && item.method !== "Tunai")
    .reduce((sum, item) => sum + item.amount, 0);

  const cashExpense = scopedOts
    .filter((item) => item.type === "EXPENSE" && item.method === "Tunai")
    .reduce((sum, item) => sum + item.amount, 0);

  const expectedDrawerCash = openingCash + cashIncome - cashExpense;
  const physicalCount = Number(physicalCashInput) || 0;
  const difference = physicalCount - expectedDrawerCash;

  async function handleCloseShift(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const responsibleName =
      cashierName.trim() || openShift?.crewName || "";
    if (!responsibleName) {
      setErrorMsg("Nama kasir penanggung jawab shift wajib diisi.");
      return;
    }
    if (physicalCashInput.trim() === "" || Number(physicalCashInput) < 0) {
      setErrorMsg("Masukkan hasil hitung uang fisik yang valid.");
      return;
    }

    setSubmitting(true);
    try {
      if (openShift) {
        await closeCashierShiftInDb(openShift.id);
        const refreshed = await fetchCashierLogs(branchId);
        setBranchShifts(refreshed);
      }
      setCashierName(responsibleName);
      setShiftClosedAt(new Date().toLocaleTimeString("id-ID"));
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Gagal menutup shift kasir di Supabase."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-subtle)] pb-5">
        <p className="font-mono text-xs font-medium text-[var(--accent-text)]">
          REPORTS / TUTUP KASIR
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
          Rekonsiliasi Tutup Kasir Akhir Shift
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Cocokkan saldo tunai menurut transaksi OTS di Supabase dengan
          perhitungan fisik uang di laci sebelum mengesahkan penutupan shift.
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-error-fg)] bg-[var(--status-error-bg)] p-4 text-sm font-medium text-[var(--status-error-fg)]"
        >
          {errorMsg}
        </div>
      )}

      {shiftClosedAt && selectedBranch && (
        <div
          role="status"
          className="rounded-lg border border-[var(--status-paid-fg)] bg-[var(--status-paid-bg)] p-4 text-sm text-[var(--status-paid-fg)]"
        >
          <p className="font-semibold">
            Berita acara tutup kasir {selectedBranch.name} tersimpan pukul{" "}
            {shiftClosedAt}
          </p>
          <p className="mt-1">
            Penanggung jawab: {cashierName} | Selisih laci:{" "}
            {formatRupiah(Math.abs(difference))}{" "}
            {difference === 0
              ? "(Sesuai)"
              : difference > 0
                ? "(Lebih)"
                : "(Kurang)"}
          </p>
        </div>
      )}

      {otsEntries === null ? (
        <div
          role="status"
          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-sm text-[var(--text-secondary)]"
        >
          Memuat transaksi OTS dan status shift kasir dari Supabase...
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleCloseShift}
            className="liquid-glass-card space-y-4 rounded-2xl border p-5"
          >
            <h2 className="text-lg font-semibold tracking-tight">
              Input Hitung Fisik Laci
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="tutup-branch"
                  className="block text-xs font-semibold"
                >
                  Pilih Cabang Studio
                </label>
                <select
                  id="tutup-branch"
                  value={selectedBranch?.id ?? ""}
                  onChange={(e) => {
                    setBranchId(e.target.value);
                    setShiftClosedAt(null);
                  }}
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
                  htmlFor="tutup-date-scope"
                  className="block text-xs font-semibold"
                >
                  Filter Tanggal Transaksi OTS (Opsional)
                </label>
                <input
                  id="tutup-date-scope"
                  type="date"
                  value={dateScope}
                  onChange={(e) => setDateScope(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                />
              </div>
            </div>

            {openShift && (
              <div className="rounded-md border border-[var(--border-control)] bg-[var(--bg-subtle)] p-3 text-xs">
                <p className="font-semibold">
                  Shift Aktif Terbuka: {openShift.crewName}
                </p>
                <p className="mt-0.5 text-[var(--text-secondary)]">
                  Menekan tombol sahkan akan sekaligus menutup log shift terbuka
                  ini di database Supabase.
                </p>
              </div>
            )}

            <div>
              <label
                htmlFor="tutup-opening"
                className="block text-xs font-semibold"
              >
                Modal Awal Laci (Rp)
              </label>
              <input
                id="tutup-opening"
                type="number"
                min={0}
                step={5000}
                value={openingCash}
                onChange={(e) => setOpeningCash(Number(e.target.value) || 0)}
                className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 font-mono text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="tutup-physical"
                className="block text-xs font-semibold"
              >
                Uang Tunai Fisik Terhitung di Laci (Rp)
              </label>
              <input
                id="tutup-physical"
                type="number"
                min={0}
                step={1000}
                value={physicalCashInput}
                onChange={(e) => setPhysicalCashInput(e.target.value)}
                placeholder="Masukkan total lembar & koin tunai"
                className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 font-mono text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="tutup-cashier"
                className="block text-xs font-semibold"
              >
                Nama Kasir Bertugas
              </label>
              <input
                id="tutup-cashier"
                type="text"
                value={cashierName}
                onChange={(e) => setCashierName(e.target.value)}
                placeholder={
                  openShift?.crewName || "Ketik nama petugas shift"
                }
                className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !selectedBranch}
              className="min-h-[44px] w-full rounded-md bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {submitting ? "Mengesahkan..." : "Sahkan Tutup Kasir Shift"}
            </button>
          </form>

          <section
            aria-labelledby="rekon-summary-heading"
            className="liquid-glass-card space-y-4 rounded-2xl border p-5"
          >
            <h2
              id="rekon-summary-heading"
              className="text-lg font-semibold tracking-tight"
            >
              Rincian Perhitungan Sistem ({selectedBranch?.name ?? "-"})
            </h2>

            <dl className="space-y-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-[var(--text-secondary)]">
                  Modal Awal Laci
                </dt>
                <dd className="font-mono font-medium">
                  {formatRupiah(openingCash)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--text-secondary)]">
                  Pendapatan OTS Tunai (+)
                </dt>
                <dd className="font-mono font-medium">
                  {formatRupiah(cashIncome)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--text-secondary)]">
                  Pengeluaran OTS Tunai (-)
                </dt>
                <dd className="font-mono font-medium">
                  {formatRupiah(cashExpense)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-[var(--border-subtle)] pt-3 font-semibold">
                <dt>Saldo Tunai Seharusnya di Laci</dt>
                <dd className="font-mono">{formatRupiah(expectedDrawerCash)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--text-secondary)]">
                  Uang Fisik Dihitung Kasir
                </dt>
                <dd className="font-mono font-semibold">
                  {formatRupiah(physicalCount)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-[var(--border-subtle)] pt-3">
                <dt className="font-semibold">Status Selisih</dt>
                <dd
                  className={`font-mono font-semibold ${
                    difference === 0
                      ? "text-[var(--status-paid-fg)]"
                      : "text-[var(--status-error-fg)]"
                  }`}
                >
                  {difference === 0
                    ? "Rp 0 (Klop / Sesuai)"
                    : `${difference > 0 ? "+" : "-"}${formatRupiah(
                        Math.abs(difference)
                      )}`}
                </dd>
              </div>
            </dl>

            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-xs text-[var(--text-secondary)]">
              <p className="font-semibold text-[var(--text-primary)]">
                Catatan Non-Tunai OTS (QRIS / Transfer VA):{" "}
                {formatRupiah(nonCashIncome)}
              </p>
              <p className="mt-1">
                Dihitung langsung dari {scopedOts.length} transaksi OTS pada
                database Supabase{" "}
                {dateScope ? `tanggal ${dateScope}` : "(semua tanggal)"}.
              </p>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
