"use client";

import { Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  type BranchCrewMember,
  type CashierShiftLog,
  type StudioBranch,
} from "@/lib/studio-data";
import {
  closeCashierShiftInDb,
  fetchBranchesWithStudios,
  fetchCashierLogs,
  fetchCrews,
  openCashierShiftInDb,
  updateBranchActiveStatus,
  updateCrewActiveStatus,
} from "@/lib/studio-db";

function formatShiftTimestamp(isoString: string): string {
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return isoString;
  const datePart = dt.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const timePart = dt.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${datePart}, ${timePart} WIB`;
}

export default function AdminKasirPosBranchPage() {
  const [branches, setBranches] = useState<StudioBranch[] | null>(null);
  const [selectedBranchId, setSelectedBranchId] = useState<string>("");
  const [crews, setCrews] = useState<BranchCrewMember[]>([]);
  const [shifts, setShifts] = useState<CashierShiftLog[]>([]);
  const [loadingBranchData, setLoadingBranchData] = useState<boolean>(false);
  const [mutating, setMutating] = useState<boolean>(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Modal "+ Buka Kasir" states
  const [openModal, setOpenModal] = useState<boolean>(false);
  const [selectedCrewId, setSelectedCrewId] = useState<string>("");
  const [modalError, setModalError] = useState<string | null>(null);
  const closeModalBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadBranches() {
      try {
        const list = await fetchBranchesWithStudios(false);
        if (cancelled) return;
        setBranches(list);
        if (list.length > 0) {
          setSelectedBranchId(list[0].id);
        }
      } catch (err) {
        if (cancelled) return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Gagal memuat daftar cabang dari Supabase."
        );
        setBranches([]);
      }
    }
    void loadBranches();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!selectedBranchId) return;
    let cancelled = false;

    async function loadBranchDetails() {
      setLoadingBranchData(true);
      try {
        const [crewRows, shiftRows] = await Promise.all([
          fetchCrews(selectedBranchId),
          fetchCashierLogs(selectedBranchId),
        ]);
        if (cancelled) return;
        setCrews(crewRows);
        setShifts(shiftRows);
      } catch (err) {
        if (cancelled) return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Gagal memuat crew outlet dan log kasir cabang."
        );
      } finally {
        if (!cancelled) {
          setLoadingBranchData(false);
        }
      }
    }

    void loadBranchDetails();
    return () => {
      cancelled = true;
    };
  }, [selectedBranchId]);

  useEffect(() => {
    if (!openModal) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpenModal(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    const timer = window.setTimeout(() => closeModalBtnRef.current?.focus(), 30);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.clearTimeout(timer);
    };
  }, [openModal]);

  const branchList = branches ?? [];
  const selectedBranch =
    branchList.find((b) => b.id === selectedBranchId) ?? branchList[0] ?? null;
  const activeBranchCrews = crews.filter((c) => c.active);

  async function handleToggleBranchStatus() {
    if (!selectedBranch) return;
    setErrorMsg(null);
    setMutating(true);
    try {
      const nextVal = !selectedBranch.isActive;
      await updateBranchActiveStatus(selectedBranch.id, nextVal);
      setBranches((prev) =>
        (prev ?? []).map((b) =>
          b.id === selectedBranch.id ? { ...b, isActive: nextVal } : b
        )
      );
      setFeedbackMsg(
        `Status operasional ${selectedBranch.name} diperbarui menjadi ${
          nextVal ? "Aktif" : "Non-Aktif"
        }.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Gagal memperbarui status cabang."
      );
    } finally {
      setMutating(false);
    }
  }

  async function handleToggleCrewStatus(crew: BranchCrewMember) {
    setErrorMsg(null);
    setMutating(true);
    try {
      const nextActive = !crew.active;
      await updateCrewActiveStatus(crew.id, nextActive);
      setCrews((prev) =>
        prev.map((c) => (c.id === crew.id ? { ...c, active: nextActive } : c))
      );
      setFeedbackMsg(
        `Status ${crew.name} diperbarui menjadi ${
          nextActive ? "Aktif" : "Non-Aktif"
        }.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal memperbarui status crew."
      );
    } finally {
      setMutating(false);
    }
  }

  function handleOpenShiftModal() {
    setModalError(null);
    setSelectedCrewId(activeBranchCrews[0]?.id ?? "");
    setOpenModal(true);
  }

  async function handleCreateShift(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBranch) return;
    setModalError(null);

    if (!selectedBranch.isActive) {
      setModalError(
        "Status cabang sedang Non-Aktif. Aktifkan status cabang terlebih dahulu sebelum membuka kasir."
      );
      return;
    }

    if (!selectedCrewId) {
      setModalError(
        "Pilih Crew berstatus Aktif yang bertugas membuka kasir pada cabang ini."
      );
      return;
    }

    setMutating(true);
    try {
      const created = await openCashierShiftInDb(
        selectedBranch.id,
        selectedCrewId
      );
      setShifts((prev) => [created, ...prev]);
      setOpenModal(false);
      setFeedbackMsg(
        `Shift kasir baru berhasil dibuka oleh ${created.crewName} di ${selectedBranch.name}.`
      );
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : "Gagal membuka shift kasir."
      );
    } finally {
      setMutating(false);
    }
  }

  async function handleCloseRunningShift(shiftId: string) {
    setErrorMsg(null);
    setMutating(true);
    try {
      await closeCashierShiftInDb(shiftId);
      const updatedLogs = await fetchCashierLogs(selectedBranchId);
      setShifts(updatedLogs);
      setFeedbackMsg("Shift kasir berhasil ditutup dan dicatat ke Supabase.");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal menutup shift kasir."
      );
    } finally {
      setMutating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div>
          <p className="font-mono text-xs font-medium text-[var(--accent-text)]">
            POS SYSTEM / POS BRANCH
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
            Manajemen Outlet Kasir & Shift Crew
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Kelola informasi aktif cabang, kesiapan crew outlet, dan log waktu
            buka/tutup kasir per shift langsung dari database Supabase.
          </p>
        </div>

        <div className="w-full sm:w-72">
          <label
            htmlFor="pos-branch-selector"
            className="block text-xs font-semibold"
          >
            Pilih Cabang Outlet
          </label>
          <select
            id="pos-branch-selector"
            value={selectedBranch?.id ?? ""}
            disabled={branchList.length === 0}
            onChange={(e) => {
              setSelectedBranchId(e.target.value);
              setFeedbackMsg(null);
            }}
            className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 py-2 text-sm font-medium disabled:opacity-60"
          >
            {branchList.length === 0 ? (
              <option value="">Memuat cabang...</option>
            ) : (
              branchList.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.city} - {branch.name}
                </option>
              ))
            )}
          </select>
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

      {feedbackMsg && (
        <div
          role="status"
          className="rounded-lg border border-[var(--status-paid-fg)] bg-[var(--status-paid-bg)] px-4 py-3 text-sm font-medium text-[var(--status-paid-fg)]"
        >
          {feedbackMsg}
        </div>
      )}

      {branches === null ? (
        <div
          role="status"
          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-sm text-[var(--text-secondary)]"
        >
          Memuat data cabang, crew outlet, dan riwayat shift kasir...
        </div>
      ) : !selectedBranch ? (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-sm text-[var(--text-secondary)]">
          Belum ada cabang outlet yang terdaftar di tabel branches Supabase.
        </div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-12">
          {/* KOLOM KIRI: Detail Cabang & Daftar Crew Outlet */}
          <div className="space-y-6 lg:col-span-5">
            <section
              aria-labelledby="branch-detail-heading"
              className="liquid-glass-card rounded-2xl border p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-3.5">
                <div>
                  <p className="font-mono text-xs font-semibold text-[var(--accent-text)]">
                    DETAIL CABANG ({selectedBranch.code})
                  </p>
                  <h2
                    id="branch-detail-heading"
                    className="mt-0.5 text-lg font-semibold tracking-tight"
                  >
                    {selectedBranch.name}
                  </h2>
                </div>

                <span
                  className={`inline-flex rounded-full px-3 py-1 font-mono text-xs font-semibold ${
                    selectedBranch.isActive
                      ? "bg-[var(--status-paid-bg)] text-[var(--status-paid-fg)]"
                      : "bg-[var(--status-error-bg)] text-[var(--status-error-fg)]"
                  }`}
                >
                  {selectedBranch.isActive
                    ? "Status: Aktif"
                    : "Status: Non-Aktif"}
                </span>
              </div>

              <dl className="mt-4 space-y-3 text-sm">
                <div>
                  <dt className="text-xs font-semibold text-[var(--text-secondary)]">
                    Nama Cabang
                  </dt>
                  <dd className="mt-0.5 font-medium">
                    {selectedBranch.name} ({selectedBranch.city})
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-[var(--text-secondary)]">
                    Alamat
                  </dt>
                  <dd className="mt-0.5 text-[var(--text-primary)]">
                    {selectedBranch.address}
                  </dd>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <dt className="text-xs font-semibold text-[var(--text-secondary)]">
                      Telepon
                    </dt>
                    <dd className="mt-0.5 font-mono text-xs font-semibold">
                      {selectedBranch.whatsappDisplay}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-[var(--text-secondary)]">
                      Jam Operasional
                    </dt>
                    <dd className="mt-0.5 text-xs font-medium">
                      {selectedBranch.hours}
                    </dd>
                  </div>
                </div>
              </dl>

              <div className="mt-4 border-t border-[var(--border-subtle)] pt-3.5">
                <button
                  type="button"
                  disabled={mutating}
                  onClick={() => {
                    void handleToggleBranchStatus();
                  }}
                  className="inline-flex min-h-[44px] items-center rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3.5 py-2 text-xs font-semibold hover:bg-[var(--bg-subtle)] disabled:opacity-50"
                >
                  {selectedBranch.isActive
                    ? "Non-Aktifkan Sementara Cabang"
                    : "Aktifkan Kembali Cabang"}
                </button>
              </div>
            </section>

            {/* Tabel Daftar Crew Outlet */}
            <section
              aria-labelledby="crew-outlet-heading"
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-sm"
            >
              <div className="border-b border-[var(--border-subtle)] pb-3.5">
                <h2
                  id="crew-outlet-heading"
                  className="text-lg font-semibold tracking-tight"
                >
                  Daftar Crew Outlet
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Hanya crew berstatus Aktif yang dapat dipilih saat membuka
                  shift kasir baru.
                </p>
              </div>

              {loadingBranchData ? (
                <p className="py-6 text-xs text-[var(--text-secondary)]">
                  Memuat daftar crew outlet...
                </p>
              ) : crews.length === 0 ? (
                <p className="py-6 text-sm text-[var(--text-secondary)]">
                  Belum ada crew yang ditempatkan di outlet ini.
                </p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[380px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold">
                        <th scope="col" className="px-3 py-2.5">
                          NAMA CREW
                        </th>
                        <th scope="col" className="px-3 py-2.5">
                          STATUS
                        </th>
                        <th scope="col" className="px-3 py-2.5 text-right">
                          UBAH
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {crews.map((crew) => (
                        <tr key={crew.id}>
                          <td className="px-3 py-3">
                            <p className="font-semibold">{crew.name}</p>
                            <p className="font-mono text-[11px] text-[var(--text-secondary)]">
                              ID: {crew.id.slice(0, 8).toUpperCase()}
                            </p>
                          </td>
                          <td className="px-3 py-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold ${
                                crew.active
                                  ? "bg-[var(--status-paid-bg)] text-[var(--status-paid-fg)]"
                                  : "bg-[var(--status-error-bg)] text-[var(--status-error-fg)]"
                              }`}
                            >
                              {crew.active ? "Aktif" : "Non-Aktif"}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-right">
                            <button
                              type="button"
                              disabled={mutating}
                              onClick={() => {
                                void handleToggleCrewStatus(crew);
                              }}
                              className="inline-flex min-h-[44px] items-center rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--bg-subtle)] disabled:opacity-50"
                            >
                              {crew.active ? "Non-Aktifkan" : "Aktifkan"}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          {/* KOLOM KANAN: Tabel Log Buka/Tutup Kasir & Tombol "+ Buka Kasir" */}
          <section
            aria-labelledby="shift-log-heading"
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-sm lg:col-span-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
              <div>
                <p className="font-mono text-xs font-semibold text-[var(--accent-text)]">
                  RIWAYAT OPERASIONAL LACI
                </p>
                <h2
                  id="shift-log-heading"
                  className="mt-0.5 text-lg font-semibold tracking-tight"
                >
                  Log Buka/Tutup Kasir ({selectedBranch.name})
                </h2>
              </div>

              <button
                type="button"
                onClick={handleOpenShiftModal}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>+ Buka Kasir</span>
              </button>
            </div>

            {loadingBranchData ? (
              <p className="py-8 text-sm text-[var(--text-secondary)]">
                Memuat log buka/tutup kasir dari Supabase...
              </p>
            ) : shifts.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-base font-semibold tracking-tight">
                  Belum ada log buka/tutup kasir di cabang ini
                </p>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  Tekan tombol &ldquo;+ Buka Kasir&rdquo; di kanan atas untuk
                  mencatat dimulainya shift baru.
                </p>
              </div>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold">
                      <th scope="col" className="px-4 py-3">
                        NAMA CREW
                      </th>
                      <th scope="col" className="px-4 py-3">
                        JAM BUKA KASIR
                      </th>
                      <th scope="col" className="px-4 py-3">
                        JAM TUTUP KASIR
                      </th>
                      <th scope="col" className="px-4 py-3 text-right">
                        TINDAKAN
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {shifts.map((shift) => {
                      const isOpen = shift.closedAt === null;
                      return (
                        <tr key={shift.id} className="align-top">
                          <td className="px-4 py-3.5">
                            <p className="font-semibold">{shift.crewName}</p>
                            <p className="mt-0.5 font-mono text-xs text-[var(--text-secondary)]">
                              ID: {shift.id.slice(0, 8).toUpperCase()}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 font-mono text-xs font-medium">
                            {formatShiftTimestamp(shift.openedAt)}
                          </td>
                          <td className="px-4 py-3.5">
                            {shift.closedAt ? (
                              <span className="font-mono text-xs font-medium">
                                {formatShiftTimestamp(shift.closedAt)}
                              </span>
                            ) : (
                              <span className="inline-flex rounded-full bg-[var(--status-unpaid-bg)] px-2.5 py-0.5 font-mono text-xs font-semibold text-[var(--status-unpaid-fg)]">
                                Sedang Berjalan
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            {isOpen ? (
                              <button
                                type="button"
                                disabled={mutating}
                                onClick={() => {
                                  void handleCloseRunningShift(shift.id);
                                }}
                                className="inline-flex min-h-[44px] items-center rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--bg-subtle)] disabled:opacity-50"
                              >
                                Tutup Kasir
                              </button>
                            ) : (
                              <span className="inline-flex rounded-full bg-[var(--status-paid-bg)] px-2.5 py-0.5 font-mono text-xs font-semibold text-[var(--status-paid-fg)]">
                                Selesai
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Modal "+ Buka Kasir" */}
      {openModal && selectedBranch && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="open-cashier-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setOpenModal(false)}
            aria-hidden="true"
          />

          <div className="liquid-glass-modal relative z-10 max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border p-5">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3.5">
              <div>
                <p className="font-mono text-xs font-semibold text-[var(--accent-text)]">
                  SHIFT BARU ({selectedBranch.code})
                </p>
                <h2
                  id="open-cashier-modal-title"
                  className="text-lg font-semibold tracking-tight"
                >
                  Buka Kasir {selectedBranch.name}
                </h2>
              </div>

              <button
                ref={closeModalBtnRef}
                type="button"
                onClick={() => setOpenModal(false)}
                aria-label="Tutup dialog buka kasir"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleCreateShift} className="mt-4 space-y-4">
              {modalError && (
                <div
                  role="alert"
                  className="rounded-md border border-[var(--status-error-fg)] bg-[var(--status-error-bg)] p-3 text-xs font-semibold text-[var(--status-error-fg)]"
                >
                  {modalError}
                </div>
              )}

              <div>
                <label
                  htmlFor="shift-crew-select"
                  className="block text-xs font-semibold"
                >
                  Pilih Crew Outlet (Hanya Crew Aktif)
                </label>
                {activeBranchCrews.length === 0 ? (
                  <p className="mt-1.5 rounded-md border border-[var(--status-error-fg)] bg-[var(--status-error-bg)] p-2.5 text-xs text-[var(--status-error-fg)]">
                    Tidak ada crew berstatus Aktif di cabang ini. Aktifkan salah
                    satu crew pada tabel kiri terlebih dahulu.
                  </p>
                ) : (
                  <select
                    id="shift-crew-select"
                    value={selectedCrewId}
                    onChange={(e) => setSelectedCrewId(e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                  >
                    {activeBranchCrews.map((crew) => (
                      <option key={crew.id} value={crew.id}>
                        {crew.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex justify-end gap-2.5 border-t border-[var(--border-subtle)] pt-4">
                <button
                  type="button"
                  onClick={() => setOpenModal(false)}
                  className="inline-flex min-h-[44px] items-center rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-4 py-2 text-sm font-semibold hover:bg-[var(--bg-subtle)]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={activeBranchCrews.length === 0 || mutating}
                  className="inline-flex min-h-[44px] items-center rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  {mutating ? "Menyimpan..." : "Simpan & Buka Shift"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
