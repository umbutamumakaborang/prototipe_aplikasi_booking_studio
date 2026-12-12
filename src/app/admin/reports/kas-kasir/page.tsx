"use client";

import { useEffect, useState } from "react";
import {
  formatRupiah,
  generateRefCode,
  getTodayIsoDate,
  type OtsEntry,
  type StudioBranch,
} from "@/lib/studio-data";
import {
  createOtsTransactionInDb,
  fetchBranchesWithStudios,
  fetchOtsTransactions,
} from "@/lib/studio-db";

export default function KasKasirPage() {
  const [branches, setBranches] = useState<StudioBranch[]>([]);
  const [cashEntries, setCashEntries] = useState<OtsEntry[] | null>(null);
  const [branchFilter, setBranchFilter] = useState<string>("ALL");

  const [branchId, setBranchId] = useState<string>("");
  const [entryType, setEntryType] = useState<"MASUK" | "KELUAR">("MASUK");
  const [amountInput, setAmountInput] = useState<string>("");
  const [noteInput, setNoteInput] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [branchRows, otsRows] = await Promise.all([
          fetchBranchesWithStudios(false),
          fetchOtsTransactions(),
        ]);
        if (cancelled) return;
        setBranches(branchRows);
        if (branchRows.length > 0) {
          setBranchId(branchRows[0].id);
        }
        setCashEntries(otsRows.filter((item) => item.method === "Tunai"));
      } catch (err) {
        if (cancelled) return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Gagal memuat mutasi kas tunai dari Supabase."
        );
        setCashEntries([]);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleAddMutation(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    const parsed = Number(amountInput);
    if (!branchId) {
      setErrorMsg("Pilih cabang studio terlebih dahulu.");
      return;
    }
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setErrorMsg("Masukkan nominal kas lebih besar dari Rp 0.");
      return;
    }
    if (!noteInput.trim()) {
      setErrorMsg("Tuliskan keterangan mutasi kas laci.");
      return;
    }

    const otsType = entryType === "MASUK" ? "INCOME" : "EXPENSE";
    const prefix = entryType === "MASUK" ? "KAS-IN" : "KAS-OUT";
    const compactDate = getTodayIsoDate().replace(/-/g, "");
    const suffix = generateRefCode("KAS").split("-")[1] ?? "0001";
    const reffInvoice = `INV/${prefix}/${compactDate}/${suffix}`;

    setSubmitting(true);
    try {
      const created = await createOtsTransactionInDb({
        branchId,
        reffInvoice,
        type: otsType,
        customerName: noteInput.trim(),
        amount: Math.round(parsed),
        paymentMethod: "Tunai",
      });

      setCashEntries((prev) => [created, ...(prev ?? [])]);
      setAmountInput("");
      setNoteInput("");
      setStatusMsg(
        `Mutasi kas tunai ${created.reffInvoice} tersimpan dan tersinkron ke laporan OTS.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan mutasi kas tunai ke Supabase."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const visibleLogs = (cashEntries ?? []).filter(
    (item) => branchFilter === "ALL" || item.branchId === branchFilter
  );

  const runningBalance = visibleLogs.reduce((sum, item) => {
    if (item.type === "EXPENSE") return sum - item.amount;
    return sum + item.amount;
  }, 0);

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-subtle)] pb-5">
        <p className="font-mono text-xs font-medium text-[var(--accent-text)]">
          REPORTS / KAS KASIR
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
          Mutasi Kas Laci Kasir (Tunai)
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Buku kas tunai harian per cabang yang tersinkronisasi langsung dengan
          transaksi OTS Tunai pada tabel ots_transactions Supabase.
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

      {statusMsg && (
        <div
          role="status"
          className="rounded-lg border border-[var(--status-paid-fg)] bg-[var(--status-paid-bg)] px-4 py-3 text-sm font-medium text-[var(--status-paid-fg)]"
        >
          {statusMsg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleAddMutation}
          className="liquid-glass-card space-y-4 rounded-2xl border p-5"
        >
          <h2 className="text-lg font-semibold tracking-tight">
            Catat Mutasi Kas Laci
          </h2>

          <div>
            <label
              htmlFor="kas-branch"
              className="block text-xs font-semibold"
            >
              Cabang Studio
            </label>
            <select
              id="kas-branch"
              value={branchId}
              disabled={branches.length === 0}
              onChange={(e) => setBranchId(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-sm"
            >
              {branches.length === 0 ? (
                <option value="">Memuat cabang...</option>
              ) : (
                branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label htmlFor="kas-type" className="block text-xs font-semibold">
              Jenis Mutasi
            </label>
            <select
              id="kas-type"
              value={entryType}
              onChange={(e) =>
                setEntryType(e.target.value as "MASUK" | "KELUAR")
              }
              className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-sm"
            >
              <option value="MASUK">Kas Masuk (+)</option>
              <option value="KELUAR">Kas Keluar (-)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="kas-amount"
              className="block text-xs font-semibold"
            >
              Nominal Tunai (Rp)
            </label>
            <input
              id="kas-amount"
              type="number"
              min={1000}
              step={500}
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="Contoh: 50000"
              className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 font-mono text-sm"
            />
          </div>

          <div>
            <label htmlFor="kas-note" className="block text-xs font-semibold">
              Keterangan Kas
            </label>
            <input
              id="kas-note"
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Contoh: Tambahan uang pecahan kembalian"
              className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || branches.length === 0}
            className="min-h-[44px] w-full rounded-md bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
          >
            {submitting ? "Menyimpan..." : "Tambahkan Catatan Kas"}
          </button>
        </form>

        <section
          aria-labelledby="kas-table-heading"
          className="space-y-4 lg:col-span-2"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div>
              <p className="text-xs text-[var(--text-secondary)]">
                Arus Kas Tunai Terhitung pada Filter Ini
              </p>
              <p
                id="kas-table-heading"
                className="mt-0.5 font-mono text-xl font-semibold"
              >
                {runningBalance < 0
                  ? `-${formatRupiah(Math.abs(runningBalance))}`
                  : formatRupiah(runningBalance)}
              </p>
            </div>

            <div className="min-w-[220px]">
              <label
                htmlFor="kas-filter-branch"
                className="block text-xs font-semibold"
              >
                Filter Cabang
              </label>
              <select
                id="kas-filter-branch"
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-sm"
              >
                <option value="ALL">Semua Cabang</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {cashEntries === null ? (
            <div
              role="status"
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-sm text-[var(--text-secondary)]"
            >
              Memuat catatan mutasi kas tunai dari Supabase...
            </div>
          ) : visibleLogs.length === 0 ? (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-sm text-[var(--text-secondary)]">
              Belum ada mutasi kas tunai untuk cabang terpilih. Catat mutasi
              baru melalui formulir di samping atau tampilkan semua cabang.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold">
                    <th className="px-4 py-3">Reff Invoice & Waktu</th>
                    <th className="px-4 py-3">Cabang</th>
                    <th className="px-4 py-3">Keterangan / Customer</th>
                    <th className="px-4 py-3">Tipe</th>
                    <th className="px-4 py-3 text-right">Nominal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {visibleLogs.map((row) => (
                    <tr key={row.id}>
                      <td className="px-4 py-3 font-mono text-xs">
                        {row.reffInvoice}
                        <span className="block text-[var(--text-secondary)]">
                          {row.date} ({row.time})
                        </span>
                      </td>
                      <td className="px-4 py-3 font-medium">
                        {row.branchName}
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">
                        {row.customer}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold ${
                            row.type === "EXPENSE"
                              ? "bg-[var(--status-error-bg)] text-[var(--status-error-fg)]"
                              : "bg-[var(--status-paid-bg)] text-[var(--status-paid-fg)]"
                          }`}
                        >
                          {row.type === "EXPENSE" ? "KELUAR" : "MASUK"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold">
                        {row.type === "EXPENSE" ? "-" : "+"}
                        {formatRupiah(row.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
