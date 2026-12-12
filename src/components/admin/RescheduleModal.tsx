"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  type BookingRecord,
  type BranchCrewMember,
  calculateRescheduleBilling,
  formatRupiah,
  type PaymentStatus,
  type RescheduleRecord,
  type StudioBranch,
  TIME_SLOTS,
} from "@/lib/studio-data";
import {
  fetchOccupiedTimeSlots,
  processBookingRescheduleInDb,
} from "@/lib/studio-db";

interface RescheduleModalProps {
  open: boolean;
  branches: StudioBranch[];
  crews: BranchCrewMember[];
  bookings: BookingRecord[];
  initialBooking: BookingRecord | null;
  onClose: () => void;
  onSuccess: (result: {
    updatedBooking: BookingRecord;
    rescheduleRecord: RescheduleRecord;
  }) => void;
}

export function RescheduleModal(props: RescheduleModalProps) {
  if (!props.open) return null;
  const formKey = props.initialBooking?.id ?? "picker";
  return <RescheduleModalInner key={formKey} {...props} />;
}

function RescheduleModalInner({
  branches,
  crews,
  bookings,
  initialBooking,
  onClose,
  onSuccess,
}: RescheduleModalProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const firstBooking = initialBooking ?? bookings[0] ?? null;

  const [selectedBookingId, setSelectedBookingId] = useState<string>(
    firstBooking?.id ?? ""
  );
  const [targetBranchId, setTargetBranchId] = useState<string>(
    firstBooking?.branchId ?? branches[0]?.id ?? ""
  );
  const [targetRoomId, setTargetRoomId] = useState<string>(
    firstBooking?.roomId ?? branches[0]?.rooms[0]?.id ?? ""
  );
  const [targetDate, setTargetDate] = useState<string>(
    firstBooking?.date ?? ""
  );
  const [targetSlot, setTargetSlot] = useState<string>("");
  const [adminFeeInput, setAdminFeeInput] = useState<string>("0");
  const [billStatus, setBillStatus] = useState<PaymentStatus>("UNPAID");

  const activeCrews = crews.filter((c) => c.active);
  const [selectedCrewId, setSelectedCrewId] = useState<string>(
    activeCrews[0]?.id ?? ""
  );
  const [note, setNote] = useState<string>("");

  const [occupiedSlots, setOccupiedSlots] = useState<Set<string>>(
    () => new Set()
  );
  const [loadingSlots, setLoadingSlots] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeBooking =
    bookings.find((b) => b.id === selectedBookingId) ?? firstBooking;

  const targetBranch =
    branches.find((b) => b.id === targetBranchId) ?? branches[0];
  const targetRoom =
    targetBranch?.rooms.find((r) => r.id === targetRoomId) ??
    targetBranch?.rooms[0];

  const activeBookingId = activeBooking?.id;
  const activeRoomId = targetRoom?.id;

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    const timer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 30);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.clearTimeout(timer);
    };
  }, [onClose]);

  useEffect(() => {
    if (!activeRoomId || !targetDate) return;
    let cancelled = false;

    async function loadSlots() {
      setLoadingSlots(true);
      try {
        const occupied = await fetchOccupiedTimeSlots(
          activeRoomId as string,
          targetDate,
          activeBookingId
        );
        if (!cancelled) {
          setOccupiedSlots(occupied);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : "Gagal memeriksa ketersediaan slot studio."
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingSlots(false);
        }
      }
    }

    void loadSlots();
    return () => {
      cancelled = true;
    };
  }, [activeRoomId, targetDate, activeBookingId]);

  if (!activeBooking || !targetBranch || !targetRoom) {
    return null;
  }

  const effectiveTargetSlot = occupiedSlots.has(targetSlot) ? "" : targetSlot;
  const parsedFee = Math.max(0, Number(adminFeeInput) || 0);
  const billing = calculateRescheduleBilling({
    currentBooking: activeBooking,
    targetRoom,
    adminFee: parsedFee,
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!activeBooking || !targetBranch || !targetRoom) return;

    if (activeBooking.participants > targetRoom.maxPax) {
      setErrorMsg(
        `Kapasitas maksimal ${targetRoom.name} adalah ${targetRoom.maxPax} orang, sedangkan pesanan ini memiliki ${activeBooking.participants} peserta.`
      );
      return;
    }

    if (!targetDate) {
      setErrorMsg("Pilih tanggal sesi tujuan.");
      return;
    }

    if (!effectiveTargetSlot) {
      setErrorMsg("Pilih slot jam baru yang masih tersedia.");
      return;
    }

    const isUnchanged =
      targetBranch.id === activeBooking.branchId &&
      targetRoom.id === activeBooking.roomId &&
      targetDate === activeBooking.date &&
      effectiveTargetSlot === activeBooking.timeSlot;

    if (isUnchanged) {
      setErrorMsg(
        "Jadwal tujuan masih sama persis dengan jadwal semula. Ubah tanggal, jam, studio, atau cabang."
      );
      return;
    }

    if (!note.trim()) {
      setErrorMsg("Isi catatan alasan reschedule.");
      return;
    }

    setSubmitting(true);
    try {
      const freshOccupied = await fetchOccupiedTimeSlots(
        targetRoom.id,
        targetDate,
        activeBooking.id
      );
      if (freshOccupied.has(effectiveTargetSlot)) {
        setOccupiedSlots(freshOccupied);
        setTargetSlot("");
        setErrorMsg(
          "Slot jam tujuan baru saja terisi oleh reservasi lain. Pilih jam lain."
        );
        return;
      }

      const result = await processBookingRescheduleInDb({
        booking: activeBooking,
        targetBranch,
        targetRoom,
        targetDate,
        targetTimeSlot: effectiveTargetSlot,
        hasBill: billing.hasBill,
        additionalAmount: billing.additionalAmount,
        targetExtraPaxTotal: billing.targetExtraPaxTotal,
        billStatus,
        crewId: selectedCrewId || null,
        note,
      });

      onSuccess(result);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Gagal memproses perubahan jadwal di Supabase."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reschedule-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="liquid-glass-modal relative z-10 flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border text-[var(--text-primary)]">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4">
          <div>
            <p className="font-mono text-xs font-semibold text-[var(--accent-text)]">
              PROSES RESCHEDULE TRANSAKSI
            </p>
            <h2
              id="reschedule-modal-title"
              className="text-lg font-semibold tracking-tight sm:text-xl"
            >
              Ubah Jadwal & Studio ({activeBooking.invoiceNumber})
            </h2>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog reschedule"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 overflow-y-auto p-5">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-md border border-[var(--status-error-fg)] bg-[var(--status-error-bg)] p-3.5 text-xs font-semibold text-[var(--status-error-fg)]"
            >
              {errorMsg}
            </div>
          )}

          {!initialBooking && (
            <div>
              <label
                htmlFor="modal-reschedule-booking"
                className="block text-xs font-semibold"
              >
                Pilih Nomor Invoice Transaksi
              </label>
              <select
                id="modal-reschedule-booking"
                value={activeBooking.id}
                onChange={(e) => {
                  const found = bookings.find((b) => b.id === e.target.value);
                  if (found) {
                    setSelectedBookingId(found.id);
                    setTargetBranchId(found.branchId);
                    setTargetRoomId(found.roomId);
                    setTargetDate(found.date);
                    setTargetSlot("");
                  }
                }}
                className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-sm"
              >
                {bookings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.invoiceNumber} - {b.customerName} ({b.branchName},{" "}
                    {b.date} {b.timeSlot})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* From Summary */}
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 text-xs">
            <p className="font-mono font-semibold text-[var(--accent-text)]">
              JADWAL ASAL (FROM)
            </p>
            <div className="mt-1.5 grid gap-1 sm:grid-cols-2">
              <p>
                <span className="text-[var(--text-secondary)]">Pelanggan:</span>{" "}
                <span className="font-semibold">
                  {activeBooking.customerName} ({activeBooking.participants}{" "}
                  orang)
                </span>
              </p>
              <p>
                <span className="text-[var(--text-secondary)]">Cabang:</span>{" "}
                <span className="font-semibold">
                  {activeBooking.branchName} ({activeBooking.city})
                </span>
              </p>
              <p>
                <span className="text-[var(--text-secondary)]">Studio:</span>{" "}
                <span className="font-semibold">{activeBooking.roomName}</span>
              </p>
              <p>
                <span className="text-[var(--text-secondary)]">Waktu:</span>{" "}
                <span className="font-mono font-semibold">
                  {activeBooking.date} | {activeBooking.timeSlot}
                </span>
              </p>
            </div>
          </div>

          {/* To Selection */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="modal-target-branch"
                className="block text-xs font-semibold"
              >
                Cabang Tujuan (To)
              </label>
              <select
                id="modal-target-branch"
                value={targetBranch.id}
                onChange={(e) => {
                  const nextB =
                    branches.find((b) => b.id === e.target.value) ??
                    branches[0];
                  setTargetBranchId(nextB.id);
                  if (!nextB.rooms.some((r) => r.id === targetRoomId)) {
                    setTargetRoomId(nextB.rooms[0]?.id ?? "");
                  }
                  setTargetSlot("");
                }}
                className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-sm"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.city} - {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="modal-target-room"
                className="block text-xs font-semibold"
              >
                Studio Tujuan (To)
              </label>
              <select
                id="modal-target-room"
                value={targetRoom.id}
                onChange={(e) => {
                  setTargetRoomId(e.target.value);
                  setTargetSlot("");
                }}
                className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-sm"
              >
                {targetBranch.rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({formatRupiah(r.basePrice)}, maks {r.maxPax} org)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="modal-target-date"
                className="block text-xs font-semibold"
              >
                Tanggal Sesi Baru
              </label>
              <input
                id="modal-target-date"
                type="date"
                value={targetDate}
                onChange={(e) => {
                  setTargetDate(e.target.value);
                  setTargetSlot("");
                }}
                className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="modal-admin-fee"
                className="block text-xs font-semibold"
              >
                Biaya Admin Reschedule Tambahan (Rp)
              </label>
              <input
                id="modal-admin-fee"
                type="number"
                min={0}
                step={5000}
                value={adminFeeInput}
                onChange={(e) => setAdminFeeInput(e.target.value)}
                placeholder="0 jika bebas biaya"
                className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>

          <fieldset>
            <legend className="block text-xs font-semibold">
              Pilih Slot Jam Baru{" "}
              {loadingSlots
                ? "(Memeriksa jadwal real-time...)"
                : "(Slot penuh dikunci otomatis)"}
            </legend>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
              {TIME_SLOTS.map((slot) => {
                const isTaken = occupiedSlots.has(slot);
                const isPicked = effectiveTargetSlot === slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    disabled={isTaken || loadingSlots}
                    onClick={() => setTargetSlot(slot)}
                    aria-pressed={isPicked}
                    className={`flex min-h-[46px] flex-col items-center justify-center rounded-md border px-2 py-1 font-mono text-xs transition-colors ${
                      isTaken
                        ? "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] line-through opacity-75"
                        : isPicked
                          ? "border-[var(--accent)] bg-[var(--accent)] font-semibold text-[var(--accent-fg)]"
                          : "border-[var(--border-control)] bg-[var(--bg-page)] font-medium hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    <span>{slot}</span>
                    <span className="text-[10px]">
                      {isTaken ? "Terisi" : "Tersedia"}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Detail Tagihan Preview */}
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">Status Tagihan Reschedule:</span>
              {billing.hasBill ? (
                <span className="inline-flex rounded-full bg-[var(--status-unpaid-bg)] px-2.5 py-1 font-mono text-xs font-semibold text-[var(--status-unpaid-fg)]">
                  HAS BILL (+{formatRupiah(billing.additionalAmount)})
                </span>
              ) : (
                <span className="inline-flex rounded-full bg-[var(--status-paid-bg)] px-2.5 py-1 font-mono text-xs font-semibold text-[var(--status-paid-fg)]">
                  No Bill (Rp 0)
                </span>
              )}
            </div>

            {billing.hasBill && (
              <div className="mt-3 grid items-center gap-3 border-t border-[var(--border-subtle)] pt-3 sm:grid-cols-2">
                <p className="text-[var(--text-secondary)]">
                  Selisih ruang: {formatRupiah(billing.roomUpgradeDelta)} |
                  Biaya admin: {formatRupiah(billing.adminFee)}
                </p>
                <div>
                  <label
                    htmlFor="modal-bill-status"
                    className="block text-xs font-semibold"
                  >
                    Status Bayar Tagihan Tambahan
                  </label>
                  <select
                    id="modal-bill-status"
                    value={billStatus}
                    onChange={(e) =>
                      setBillStatus(e.target.value as PaymentStatus)
                    }
                    className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold"
                  >
                    <option value="UNPAID">UNPAID (Belum Lunas)</option>
                    <option value="PAID">PAID (Lunas Dibayar)</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="modal-crew-select"
                className="block text-xs font-semibold"
              >
                Crew Pemroses
              </label>
              <select
                id="modal-crew-select"
                value={selectedCrewId}
                onChange={(e) => setSelectedCrewId(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-sm"
              >
                <option value="">Tanpa Crew Spesifik (Admin)</option>
                {activeCrews.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="modal-reschedule-note"
                className="block text-xs font-semibold"
              >
                Catatan Perubahan
              </label>
              <input
                id="modal-reschedule-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Contoh: Geser sesi karena jadwal kuliah"
                className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[var(--border-subtle)] pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="inline-flex min-h-[44px] items-center rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-4 py-2 text-sm font-semibold hover:bg-[var(--bg-subtle)]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting || loadingSlots}
              className="inline-flex min-h-[44px] items-center rounded-md bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {submitting ? "Menyimpan..." : "Simpan & Proses Reschedule"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
