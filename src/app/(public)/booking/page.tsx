"use client";

import { Check, Minus, Plus } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  BACKGROUND_OPTIONS,
  buildInvoiceNumber,
  calculateOrderPricing,
  formatRupiah,
  generateRefCode,
  getSharedPhysicalStudioIds,
  getTodayIsoDate,
  PROP_ADDONS,
  sanitizePhone,
  SOFT_FILE_OPTIONS,
  type StudioBranch,
  TIME_SLOTS,
} from "@/lib/studio-data";
import {
  createBooking,
  fetchBranchesWithStudios,
  fetchOccupiedTimeSlots,
} from "@/lib/studio-db";

const STEP_LABELS = [
  { step: 1, title: "Cabang & Ruang" },
  { step: 2, title: "Tanggal & Jam" },
  { step: 3, title: "Peserta & Pemesan" },
  { step: 4, title: "Product Add-on" },
] as const;

function BookingWizardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const branchParam = searchParams.get("branch");
  const roomParam = searchParams.get("room");

  const [branches, setBranches] = useState<StudioBranch[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [branchId, setBranchId] = useState<string>("");
  const [roomId, setRoomId] = useState<string>("");
  const [date, setDate] = useState<string>(() => getTodayIsoDate());
  const [timeSlot, setTimeSlot] = useState<string>("");
  const [participants, setParticipants] = useState<number>(2);
  const [customerName, setCustomerName] = useState<string>("");
  const [customerWhatsapp, setCustomerWhatsapp] = useState<string>("");
  const [backgroundId, setBackgroundId] = useState<string>(
    BACKGROUND_OPTIONS[0].id
  );
  const [propIds, setPropIds] = useState<string[]>([]);
  const [softFileType, setSoftFileType] = useState<"free" | "paid">("free");

  const [occupiedSlots, setOccupiedSlots] = useState<Set<string>>(
    () => new Set()
  );
  const [loadingSlots, setLoadingSlots] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [stepError, setStepError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const list = await fetchBranchesWithStudios(true);
        if (cancelled) return;
        setBranches(list);

        if (list.length > 0) {
          let targetBranch = list[0];
          if (branchParam) {
            const matched = list.find((b) => b.id === branchParam);
            if (matched) targetBranch = matched;
          } else if (roomParam) {
            const withRoom = list.find((b) =>
              b.rooms.some((r) => r.id === roomParam)
            );
            if (withRoom) targetBranch = withRoom;
          }

          setBranchId(targetBranch.id);
          const matchedRoom = roomParam
            ? targetBranch.rooms.find((r) => r.id === roomParam)
            : undefined;
          setRoomId(matchedRoom?.id ?? targetBranch.rooms[0]?.id ?? "");
        }
      } catch (err) {
        if (cancelled) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : "Gagal memuat cabang & studio dari Supabase."
        );
        setBranches([]);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [branchParam, roomParam]);

  const branchList = branches ?? [];
  const selectedBranch =
    branchList.find((b) => b.id === branchId) ?? branchList[0] ?? null;
  const selectedRoom =
    selectedBranch?.rooms.find((r) => r.id === roomId) ??
    selectedBranch?.rooms[0] ??
    null;

  const activeRoomId = selectedRoom?.id;
  const sharedStudioIdsKey =
    selectedRoom && selectedBranch
      ? getSharedPhysicalStudioIds(selectedRoom, selectedBranch.rooms).join(",")
      : activeRoomId ?? "";

  useEffect(() => {
    if (!sharedStudioIdsKey || !date) return;
    let cancelled = false;
    const roomIds = sharedStudioIdsKey.split(",").filter(Boolean);

    async function loadSlots() {
      setLoadingSlots(true);
      try {
        const occupied = await fetchOccupiedTimeSlots(roomIds, date);
        if (!cancelled) {
          setOccupiedSlots(occupied);
        }
      } catch (err) {
        if (!cancelled) {
          setStepError(
            err instanceof Error
              ? err.message
              : "Gagal memeriksa ketersediaan jadwal."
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
  }, [sharedStudioIdsKey, date]);

  if (branches === null) {
    return (
      <div
        role="status"
        className="mx-auto max-w-6xl px-4 py-12 text-sm text-[var(--text-secondary)] sm:px-6"
      >
        Memuat kalender ketersediaan cabang studio dari Supabase...
      </div>
    );
  }

  if (loadError || !selectedBranch || !selectedRoom) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-error-fg)] bg-[var(--status-error-bg)] p-6 text-sm text-[var(--status-error-fg)]"
        >
          <p className="text-lg font-semibold tracking-tight">
            Data Cabang atau Studio Belum Tersedia
          </p>
          <p className="mt-1">
            {loadError ??
              "Belum ada cabang atau ruangan studio aktif yang dapat dipesan."}
          </p>
        </div>
      </div>
    );
  }

  const effectiveTimeSlot = occupiedSlots.has(timeSlot) ? "" : timeSlot;
  const effectiveParticipants = Math.min(participants, selectedRoom.maxPax);

  const pricing = calculateOrderPricing({
    room: selectedRoom,
    participants: effectiveParticipants,
    backgroundId,
    propIds,
    softFileType,
  });

  function togglePropAddon(id: string) {
    setPropIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function validateStep(targetStep: number): string | null {
    if (!selectedBranch || !selectedRoom) {
      return "Pilih cabang dan ruangan studio terlebih dahulu.";
    }
    if (targetStep >= 3) {
      if (!date) {
        return "Pilih tanggal pemotretan.";
      }
      if (!effectiveTimeSlot) {
        return "Pilih salah satu slot jam yang masih tersedia.";
      }
      if (occupiedSlots.has(effectiveTimeSlot)) {
        return "Slot jam tersebut sudah terisi. Pilih jam lain yang masih tersedia.";
      }
    }
    if (targetStep >= 4) {
      if (
        effectiveParticipants < 1 ||
        effectiveParticipants > selectedRoom.maxPax
      ) {
        return `Jumlah peserta untuk ${selectedRoom.name} adalah 1 sampai ${selectedRoom.maxPax} orang.`;
      }
      if (!customerName.trim()) {
        return "Isi nama lengkap pemesan sesi foto.";
      }
      const digits = sanitizePhone(customerWhatsapp);
      if (digits.length < 9 || digits.length > 15) {
        return "Isi nomor WhatsApp aktif (9-15 digit angka) untuk pengiriman tautan soft file.";
      }
    }
    return null;
  }

  function goToNextStep() {
    setStepError(null);
    const nextStep = (step + 1) as 2 | 3 | 4;
    const err = validateStep(nextStep);
    if (err) {
      setStepError(err);
      return;
    }
    setStep(nextStep);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function jumpToStep(target: 1 | 2 | 3 | 4) {
    setStepError(null);
    if (target <= step) {
      setStep(target);
      return;
    }
    const err = validateStep(target);
    if (err) {
      setStepError(err);
      return;
    }
    setStep(target);
  }

  async function handleFinalSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStepError(null);

    if (!selectedBranch || !selectedRoom) return;

    const err = validateStep(4);
    if (err) {
      setStepError(err);
      return;
    }

    setSubmitting(true);
    const sharedRoomIds = getSharedPhysicalStudioIds(
      selectedRoom,
      selectedBranch.rooms
    );
    try {
      const freshOccupied = await fetchOccupiedTimeSlots(sharedRoomIds, date);
      if (freshOccupied.has(effectiveTimeSlot)) {
        setOccupiedSlots(freshOccupied);
        setTimeSlot("");
        setStepError(
          "Maaf, slot jam yang dipilih baru saja terisi. Silakan kembali ke Langkah 2 untuk memilih jam lain."
        );
        setStep(2);
        return;
      }

      const refCode = generateRefCode("BK");
      const invoiceNumber = buildInvoiceNumber(date, refCode);

      const created = await createBooking({
        invoiceNumber,
        branchId: selectedBranch.id,
        studioId: selectedRoom.id,
        customerName: customerName.trim(),
        customerWhatsapp,
        participants: effectiveParticipants,
        date,
        timeSlot: effectiveTimeSlot,
        backgroundId: pricing.background.id,
        backgroundName: pricing.background.name,
        propIds,
        propNames: pricing.selectedProps.map((p) => p.name),
        softFileType,
        basePrice: selectedRoom.basePrice,
        extraPaxTotal: pricing.extraPaxTotal,
        backgroundPrice: pricing.backgroundPrice,
        propsTotal: pricing.propsTotal,
        softFilePrice: pricing.softFilePrice,
        subtotal: pricing.subtotal,
        totalAmount: pricing.totalAmount,
        paymentMethod: "QRIS",
      });

      router.push(`/booking/checkout?id=${encodeURIComponent(created.id)}`);
    } catch (errSubmit) {
      const msg =
        errSubmit instanceof Error
          ? errSubmit.message
          : "Gagal membuat reservasi.";
      setStepError(msg);
      if (msg.toLowerCase().includes("slot jam")) {
        const refreshed = await fetchOccupiedTimeSlots(sharedRoomIds, date);
        setOccupiedSlots(refreshed);
        setTimeSlot("");
        setStep(2);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="border-b border-[var(--border-subtle)] pb-6">
        <p className="font-mono text-xs font-semibold text-[var(--accent-text)]">
          RESERVASI SESI FOTO / LANGKAH {step} DARI 4
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
          Formulir Reservasi Studio Foto Kalumbang
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Ikuti keempat langkah di bawah untuk mengunci ruangan, slot jam yang
          tersedia secara real-time, serta paket file digital Anda.
        </p>
      </div>

      {/* Stepper Progress Bar */}
      <nav aria-label="Tahapan reservasi" className="mt-6">
        <ol className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {STEP_LABELS.map((item) => {
            const isCurrent = step === item.step;
            const isDone = step > item.step;
            return (
              <li key={item.step}>
                <button
                  type="button"
                  onClick={() => jumpToStep(item.step)}
                  aria-current={isCurrent ? "step" : undefined}
                  className={`flex min-h-[48px] w-full items-center gap-2.5 rounded-md border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                    isCurrent
                      ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                      : isDone
                        ? "border-[var(--border-control)] bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                  }`}
                >
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-current font-mono text-[11px]">
                    {isDone ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      `0${item.step}`
                    )}
                  </span>
                  <span className="truncate">{item.title}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {stepError && (
        <div
          role="alert"
          className="mt-6 rounded-lg border border-[var(--status-error-fg)] bg-[var(--status-error-bg)] p-4 text-sm font-semibold text-[var(--status-error-fg)]"
        >
          {stepError}
        </div>
      )}

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-12">
        <form
          onSubmit={handleFinalSubmit}
          className="liquid-glass-card space-y-6 rounded-3xl border p-5 sm:p-6 lg:col-span-7"
        >
          {/* STEP 1: Cabang & Ruangan */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-semibold tracking-tight">
                  Langkah 1: Pilih Cabang & Ruangan Studio
                </h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Daftar ruangan menyesuaikan fasilitas pada cabang yang Anda
                  pilih.
                </p>
              </div>

              {branchList.length > 1 ? (
                <div>
                  <label
                    htmlFor="booking-branch"
                    className="block text-sm font-semibold"
                  >
                    Cabang Studio
                  </label>
                  <select
                    id="booking-branch"
                    value={selectedBranch.id}
                    onChange={(e) => {
                      const nextBranch =
                        branchList.find((b) => b.id === e.target.value) ??
                        branchList[0];
                      setBranchId(nextBranch.id);
                      if (!nextBranch.rooms.some((r) => r.id === roomId)) {
                        setRoomId(nextBranch.rooms[0]?.id ?? "");
                      }
                      setTimeSlot("");
                    }}
                    className="mt-1.5 min-h-[46px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm"
                  >
                    {branchList.map((branch) => (
                      <option key={branch.id} value={branch.id}>
                        {branch.city} - {branch.name}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                    Alamat: {selectedBranch.address} ({selectedBranch.hours})
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-text)]">
                    Lokasi Studio
                  </p>
                  <p className="mt-1 text-sm font-semibold">
                    {selectedBranch.name}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    {selectedBranch.address} ({selectedBranch.hours})
                  </p>
                </div>
              )}

              <fieldset className="space-y-3">
                <legend className="text-sm font-semibold">
                  Pilih Ruangan Studio
                </legend>
                {selectedBranch.rooms.map((room) => {
                  const active = selectedRoom.id === room.id;
                  return (
                    <label
                      key={room.id}
                      htmlFor={`room-option-${room.id}`}
                      className={`block rounded-lg border p-4 transition-colors ${
                        active
                          ? "border-[var(--accent)] bg-[var(--bg-subtle)]"
                          : "border-[var(--border-control)] bg-[var(--bg-page)] hover:bg-[var(--bg-subtle)]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <input
                            id={`room-option-${room.id}`}
                            type="radio"
                            name="studioRoom"
                            value={room.id}
                            checked={active}
                            onChange={() => {
                              setRoomId(room.id);
                              setTimeSlot("");
                            }}
                            className="mt-1 h-4 w-4 accent-[var(--accent)]"
                          />
                          <div>
                            <span className="block text-base font-semibold tracking-tight">
                              {room.name} ({room.durationMinutes} Menit)
                            </span>
                            <span className="mt-1 block text-xs text-[var(--text-secondary)]">
                              {room.description}
                            </span>
                            <span className="mt-2 block font-mono text-xs text-[var(--text-secondary)]">
                              Termasuk {room.includedPax} orang | Maksimal{" "}
                              {room.maxPax} orang (+
                              {formatRupiah(room.extraPaxPrice)}/orang tambahan)
                            </span>
                          </div>
                        </div>
                        <span className="shrink-0 font-mono text-sm font-semibold text-[var(--accent-text)]">
                          {formatRupiah(room.basePrice)}
                        </span>
                      </div>
                    </label>
                  );
                })}
              </fieldset>
            </div>
          )}

          {/* STEP 2: Tanggal & Slot Jam */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-semibold tracking-tight">
                  Langkah 2: Pilih Tanggal & Slot Jam
                </h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {loadingSlots
                    ? "Memeriksa jadwal tersedia dari database..."
                    : "Slot jam yang sudah dipesan pelanggan lain terkunci otomatis dan tidak dapat dipilih."}
                </p>
              </div>

              <div>
                <label
                  htmlFor="booking-date"
                  className="block text-sm font-semibold"
                >
                  Tanggal Pemotretan
                </label>
                <input
                  id="booking-date"
                  type="date"
                  min={getTodayIsoDate()}
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setTimeSlot("");
                  }}
                  className="mt-1.5 min-h-[46px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm"
                />
              </div>

              <fieldset>
                <legend className="text-sm font-semibold">
                  Slot Jam ({selectedRoom.name} - {selectedBranch.name})
                </legend>
                <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                  {TIME_SLOTS.map((slot) => {
                    const isOccupied = occupiedSlots.has(slot);
                    const isPicked = effectiveTimeSlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={isOccupied || loadingSlots}
                        onClick={() => {
                          setStepError(null);
                          setTimeSlot(slot);
                        }}
                        aria-pressed={isPicked}
                        aria-label={
                          isOccupied
                            ? `Jam ${slot} sudah terisi`
                            : `Pilih jam ${slot}`
                        }
                        className={`flex min-h-[54px] flex-col items-center justify-center rounded-md border px-2 py-2 font-mono text-xs transition-colors ${
                          isOccupied
                            ? "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] opacity-75"
                            : isPicked
                              ? "border-[var(--accent)] bg-[var(--accent)] font-semibold text-[var(--accent-fg)]"
                              : "border-[var(--border-control)] bg-[var(--bg-page)] font-medium hover:bg-[var(--bg-subtle)]"
                        }`}
                      >
                        <span className={isOccupied ? "line-through" : ""}>
                          {slot}
                        </span>
                        <span className="mt-0.5 text-[11px]">
                          {isOccupied
                            ? "Terisi"
                            : isPicked
                              ? "Dipilih"
                              : "Tersedia"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </div>
          )}

          {/* STEP 3: Jumlah Peserta & Data Pemesan */}
          {step === 3 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-semibold tracking-tight">
                  Langkah 3: Jumlah Peserta & Kontak Pemesan
                </h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Paket {selectedRoom.name} sudah mencakup{" "}
                  {selectedRoom.includedPax} peserta (kapasitas ruang hingga{" "}
                  {selectedRoom.maxPax} peserta).
                </p>
              </div>

              <div>
                <label
                  htmlFor="booking-participants"
                  className="block text-sm font-semibold"
                >
                  Jumlah Peserta Masuk Studio
                </label>
                <div className="mt-2 flex items-center gap-3">
                  <button
                    type="button"
                    disabled={effectiveParticipants <= 1}
                    onClick={() =>
                      setParticipants((p) =>
                        Math.max(1, Math.min(p, selectedRoom.maxPax) - 1)
                      )
                    }
                    aria-label="Kurangi jumlah peserta"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] hover:bg-[var(--bg-subtle)] disabled:opacity-50"
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <input
                    id="booking-participants"
                    type="number"
                    min={1}
                    max={selectedRoom.maxPax}
                    value={effectiveParticipants}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) {
                        setParticipants(
                          Math.min(selectedRoom.maxPax, Math.max(1, val))
                        );
                      }
                    }}
                    className="min-h-[44px] w-24 rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-center font-mono text-base font-semibold"
                  />

                  <button
                    type="button"
                    disabled={effectiveParticipants >= selectedRoom.maxPax}
                    onClick={() =>
                      setParticipants((p) =>
                        Math.min(selectedRoom.maxPax, p + 1)
                      )
                    }
                    aria-label="Tambah jumlah peserta"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] hover:bg-[var(--bg-subtle)] disabled:opacity-50"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <span className="text-xs text-[var(--text-secondary)]">
                    {pricing.extraPaxCount > 0
                      ? `+${pricing.extraPaxCount} peserta tambahan (${formatRupiah(
                          pricing.extraPaxTotal
                        )})`
                      : "Tanpa biaya peserta tambahan"}
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="booking-customer-name"
                  className="block text-sm font-semibold"
                >
                  Nama Lengkap Pemesan
                </label>
                <input
                  id="booking-customer-name"
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Ketik nama lengkap Anda"
                  className="mt-1.5 min-h-[46px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="booking-customer-wa"
                  className="block text-sm font-semibold"
                >
                  Nomor WhatsApp Pengiriman Soft File
                </label>
                <input
                  id="booking-customer-wa"
                  type="tel"
                  value={customerWhatsapp}
                  onChange={(e) => setCustomerWhatsapp(e.target.value)}
                  placeholder="Contoh: 0812xxxxxxxx"
                  className="mt-1.5 min-h-[46px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3.5 py-2.5 font-mono text-sm"
                />
              </div>
            </div>
          )}

          {/* STEP 4: Product Add-on */}
          {step === 4 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-semibold tracking-tight">
                  Langkah 4: Product Add-on & Opsi Soft File
                </h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Sesuaikan warna kertas latar, properti ruang, dan paket
                  pengiriman file foto digital.
                </p>
              </div>

              <fieldset className="space-y-2.5">
                <legend className="text-sm font-semibold">
                  1. Pilih Warna Background
                </legend>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {BACKGROUND_OPTIONS.map((bg) => {
                    const checked = backgroundId === bg.id;
                    return (
                      <label
                        key={bg.id}
                        htmlFor={`bg-opt-${bg.id}`}
                        className={`flex items-center gap-3 rounded-md border p-3 text-sm ${
                          checked
                            ? "border-[var(--accent)] bg-[var(--bg-subtle)]"
                            : "border-[var(--border-control)] bg-[var(--bg-page)] hover:bg-[var(--bg-subtle)]"
                        }`}
                      >
                        <input
                          id={`bg-opt-${bg.id}`}
                          type="radio"
                          name="backgroundOption"
                          value={bg.id}
                          checked={checked}
                          onChange={() => setBackgroundId(bg.id)}
                          className="h-4 w-4 accent-[var(--accent)]"
                        />
                        <span
                          aria-hidden="true"
                          style={{ backgroundColor: bg.swatchHex }}
                          className="h-6 w-6 shrink-0 rounded-full border border-[#78716c]"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium">{bg.name}</span>
                          <span className="block text-xs text-[var(--text-secondary)]">
                            {bg.note}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset className="space-y-2.5">
                <legend className="text-sm font-semibold">
                  2. Properti Tambahan (Opsional, dapat pilih lebih dari satu)
                </legend>
                <div className="grid gap-2.5">
                  {PROP_ADDONS.map((prop) => {
                    const checked = propIds.includes(prop.id);
                    return (
                      <label
                        key={prop.id}
                        htmlFor={`prop-opt-${prop.id}`}
                        className={`flex items-start justify-between gap-3 rounded-md border p-3 text-sm ${
                          checked
                            ? "border-[var(--accent)] bg-[var(--bg-subtle)]"
                            : "border-[var(--border-control)] bg-[var(--bg-page)] hover:bg-[var(--bg-subtle)]"
                        }`}
                      >
                        <span className="flex items-start gap-3">
                          <input
                            id={`prop-opt-${prop.id}`}
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePropAddon(prop.id)}
                            className="mt-1 h-4 w-4 accent-[var(--accent)]"
                          />
                          <span>
                            <span className="block font-medium">
                              {prop.name}
                            </span>
                            <span className="block text-xs text-[var(--text-secondary)]">
                              {prop.detail}
                            </span>
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-xs font-semibold">
                          +{formatRupiah(prop.price)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset className="space-y-2.5">
                <legend className="text-sm font-semibold">
                  3. Pilihan Paket Soft File
                </legend>
                <div className="grid gap-2.5">
                  {SOFT_FILE_OPTIONS.map((sf) => {
                    const checked = softFileType === sf.id;
                    return (
                      <label
                        key={sf.id}
                        htmlFor={`softfile-opt-${sf.id}`}
                        className={`flex items-start justify-between gap-3 rounded-md border p-3.5 text-sm ${
                          checked
                            ? "border-[var(--accent)] bg-[var(--bg-subtle)]"
                            : "border-[var(--border-control)] bg-[var(--bg-page)] hover:bg-[var(--bg-subtle)]"
                        }`}
                      >
                        <span className="flex items-start gap-3">
                          <input
                            id={`softfile-opt-${sf.id}`}
                            type="radio"
                            name="softFileOption"
                            value={sf.id}
                            checked={checked}
                            onChange={() => setSoftFileType(sf.id)}
                            className="mt-1 h-4 w-4 accent-[var(--accent)]"
                          />
                          <span>
                            <span className="block font-semibold">
                              {sf.name}
                            </span>
                            <span className="mt-0.5 block text-xs text-[var(--text-secondary)]">
                              {sf.description}
                            </span>
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-xs font-semibold text-[var(--accent-text)]">
                          {sf.price === 0
                            ? "Gratis (Rp 0)"
                            : `+${formatRupiah(sf.price)}`}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            </div>
          )}

          {/* Navigation Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-5">
            {step > 1 ? (
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setStepError(null);
                  setStep((prev) => (prev - 1) as 1 | 2 | 3);
                }}
                className="inline-flex min-h-[44px] items-center rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-4 py-2 text-sm font-semibold hover:bg-[var(--bg-subtle)]"
              >
                Langkah Sebelumnya
              </button>
            ) : (
              <span className="text-xs text-[var(--text-secondary)]">
                Tahap 1 dari 4
              </span>
            )}

            {step < 4 ? (
              <button
                type="button"
                onClick={goToNextStep}
                className="inline-flex min-h-[44px] items-center rounded-md bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
              >
                Lanjut ke Langkah {step + 1}
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[48px] items-center rounded-md bg-[var(--accent)] px-6 py-2.5 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
              >
                {submitting
                  ? "Menyimpan Reservasi..."
                  : "Lanjut ke Pembayaran QRIS"}
              </button>
            )}
          </div>
        </form>

        {/* Live Booking Calculation Sidebar */}
        <aside
          aria-labelledby="live-estimate-heading"
          className="liquid-glass-card rounded-3xl border p-5 lg:sticky lg:top-24 lg:col-span-5"
        >
          <p className="font-mono text-xs font-semibold text-[var(--accent-text)]">
            RINGKASAN SEMENTARA
          </p>
          <h2
            id="live-estimate-heading"
            className="mt-1 text-lg font-semibold tracking-tight"
          >
            Estimasi Sesi Anda
          </h2>

          <dl className="mt-4 space-y-2.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--text-secondary)]">Cabang</dt>
              <dd className="text-right font-semibold">
                {selectedBranch.name} ({selectedBranch.city})
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--text-secondary)]">Ruangan</dt>
              <dd className="text-right font-medium">{selectedRoom.name}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--text-secondary)]">Jadwal</dt>
              <dd className="text-right font-mono text-xs font-semibold">
                {date} | {effectiveTimeSlot || "Belum pilih jam"}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--text-secondary)]">Peserta</dt>
              <dd className="text-right font-medium">
                {effectiveParticipants} orang
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--text-secondary)]">Background</dt>
              <dd className="text-right font-medium">
                {pricing.background.name}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--text-secondary)]">Soft File</dt>
              <dd className="text-right font-medium">
                {softFileType === "free"
                  ? "Free Soft File"
                  : "Soft File Berbayar"}
              </dd>
            </div>
          </dl>

          <dl className="mt-4 space-y-2 border-t border-[var(--border-subtle)] pt-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-[var(--text-secondary)]">Harga Ruang Dasar</dt>
              <dd className="font-mono">
                {formatRupiah(selectedRoom.basePrice)}
              </dd>
            </div>
            {pricing.extraPaxTotal > 0 && (
              <div className="flex justify-between">
                <dt className="text-[var(--text-secondary)]">
                  Tambahan Peserta ({pricing.extraPaxCount} org)
                </dt>
                <dd className="font-mono">
                  {formatRupiah(pricing.extraPaxTotal)}
                </dd>
              </div>
            )}
            {pricing.backgroundPrice > 0 && (
              <div className="flex justify-between">
                <dt className="text-[var(--text-secondary)]">
                  Latar Kanvas Tekstur
                </dt>
                <dd className="font-mono">
                  {formatRupiah(pricing.backgroundPrice)}
                </dd>
              </div>
            )}
            {pricing.propsTotal > 0 && (
              <div className="flex justify-between">
                <dt className="text-[var(--text-secondary)]">
                  Properti ({pricing.selectedProps.length} item)
                </dt>
                <dd className="font-mono">{formatRupiah(pricing.propsTotal)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-[var(--text-secondary)]">Opsi Soft File</dt>
              <dd className="font-mono">
                {formatRupiah(pricing.softFilePrice)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-[var(--border-subtle)] pt-2.5 text-base font-semibold">
              <dt>Estimasi Total</dt>
              <dd className="font-mono text-[var(--accent-text)]">
                {formatRupiah(pricing.totalAmount)}
              </dd>
            </div>
          </dl>

          <p className="mt-3 text-xs text-[var(--text-secondary)]">
            Punya kode voucher promo? Anda dapat memasukkannya pada halaman
            pembayaran berikutnya.
          </p>
        </aside>
      </div>
    </div>
  );
}

export default function BookingPage() {
  return (
    <Suspense
      fallback={
        <div
          role="status"
          className="mx-auto max-w-6xl px-4 py-12 text-sm text-[var(--text-secondary)] sm:px-6"
        >
          Menyiapkan formulir reservasi studio...
        </div>
      }
    >
      <BookingWizardContent />
    </Suspense>
  );
}
