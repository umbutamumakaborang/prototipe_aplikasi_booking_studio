import {
  BACKGROUND_OPTIONS,
  type BookingPaymentMethod,
  type BookingRecord,
  type BranchCrewMember,
  type CashierShiftLog,
  enrichStudioRoom,
  FALLBACK_STUDIO_BRANCHES,
  formatWhatsappDisplay,
  type MemberRecord,
  normalizeTimeSlot,
  type OtsEntry,
  type PaymentStatus,
  PROP_ADDONS,
  type RescheduleRecord,
  sanitizePhone,
  SOFT_FILE_OPTIONS,
  type StudioBranch,
  type StudioRoom,
} from "@/lib/studio-data";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function assertSupabaseReady(): void {
  if (!isSupabaseConfigured) {
    throw new Error(
      "Konfigurasi Supabase (.env.local) belum tersedia. Pastikan NEXT_PUBLIC_SUPABASE_URL serta NEXT_PUBLIC_SUPABASE_ANON_KEY atau NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY terisi."
    );
  }
}

function formatSupabaseError(
  action: string,
  error: { code?: string; message: string }
): string {
  if (error.code === "42501") {
    return `${action}: izin tabel Supabase belum diberikan untuk role anon/authenticated (42501). Jalankan ulang bagian GRANT pada supabase/schema.sql di Supabase SQL Editor.`;
  }
  return `${action}: ${error.message}`;
}

function unwrapSingle<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? (val[0] ?? null) : val;
}

interface AddonsJsonShape {
  background?: string;
  background_id?: string;
  props?: string[];
  prop_ids?: string[];
  soft_file?: "free" | "paid";
  base_price?: number;
  extra_pax_total?: number;
  background_price?: number;
  props_total?: number;
  soft_file_price?: number;
  subtotal?: number;
  discount_amount?: number;
}

interface RawBookingRow {
  id: string;
  invoice_no: string;
  branch_id: string;
  studio_id: string;
  customer_name: string;
  customer_phone: string;
  total_customer: number;
  booking_date: string;
  booking_time: string;
  addons: AddonsJsonShape | null;
  voucher_code: string | null;
  total_amount: number;
  payment_method: BookingPaymentMethod;
  payment_status: PaymentStatus;
  created_at: string;
  branches?:
    | { id: string; name: string; city: string }
    | Array<{ id: string; name: string; city: string }>
    | null;
  studios?:
    | { id: string; name: string; price_per_session: number }
    | Array<{ id: string; name: string; price_per_session: number }>
    | null;
}

function mapBookingRow(row: RawBookingRow): BookingRecord {
  const branchObj = unwrapSingle(row.branches);
  const studioObj = unwrapSingle(row.studios);
  const addons = row.addons ?? {};

  const bgName = addons.background || BACKGROUND_OPTIONS[0].name;
  const matchedBg = BACKGROUND_OPTIONS.find(
    (b) => b.id === addons.background_id || b.name === bgName
  );
  const propNames = Array.isArray(addons.props) ? addons.props : [];
  const propIds = Array.isArray(addons.prop_ids)
    ? addons.prop_ids
    : PROP_ADDONS.filter((p) => propNames.includes(p.name)).map((p) => p.id);

  const softFileType: "free" | "paid" =
    addons.soft_file === "paid" ? "paid" : "free";
  const softFileOpt =
    SOFT_FILE_OPTIONS.find((s) => s.id === softFileType) ??
    SOFT_FILE_OPTIONS[0];

  const basePrice =
    typeof addons.base_price === "number"
      ? addons.base_price
      : (studioObj?.price_per_session ?? 0);
  const backgroundPrice =
    typeof addons.background_price === "number"
      ? addons.background_price
      : (matchedBg?.price ?? 0);
  const propsTotal =
    typeof addons.props_total === "number"
      ? addons.props_total
      : PROP_ADDONS.filter((p) => propNames.includes(p.name)).reduce(
          (s, p) => s + p.price,
          0
        );
  const softFilePrice =
    typeof addons.soft_file_price === "number"
      ? addons.soft_file_price
      : softFileOpt.price;
  const extraPaxTotal =
    typeof addons.extra_pax_total === "number" ? addons.extra_pax_total : 0;
  const discountAmount =
    typeof addons.discount_amount === "number" ? addons.discount_amount : 0;
  const subtotal =
    typeof addons.subtotal === "number"
      ? addons.subtotal
      : row.total_amount + discountAmount;

  return {
    id: row.id,
    invoiceNumber: row.invoice_no,
    paymentMethod: row.payment_method,
    createdAt: row.created_at,
    branchId: row.branch_id,
    branchName: branchObj?.name ?? "Cabang Studio",
    city: branchObj?.city ?? "-",
    roomId: row.studio_id,
    roomName: studioObj?.name ?? "Ruang Studio",
    date: row.booking_date,
    timeSlot: normalizeTimeSlot(row.booking_time),
    participants: row.total_customer,
    customerName: row.customer_name,
    customerWhatsapp: row.customer_phone,
    backgroundId: matchedBg?.id ?? BACKGROUND_OPTIONS[0].id,
    backgroundName: bgName,
    propIds,
    propNames,
    softFileType,
    softFileLabel: softFileOpt.name,
    basePrice,
    extraPaxTotal,
    backgroundPrice,
    propsTotal,
    softFilePrice,
    subtotal,
    voucherCode: row.voucher_code ?? undefined,
    discountAmount,
    totalAmount: row.total_amount,
    status: row.payment_status,
  };
}

export async function fetchBranchesWithStudios(
  activeOnly = false
): Promise<StudioBranch[]> {
  const fallbackList = activeOnly
    ? FALLBACK_STUDIO_BRANCHES.filter((branch) => branch.isActive)
    : FALLBACK_STUDIO_BRANCHES;

  if (!isSupabaseConfigured) {
    return fallbackList;
  }

  try {
    let query = supabase
      .from("branches")
      .select(
        "id, code, name, city, address, whatsapp_number, is_active, studios(id, branch_id, name, price_per_session)"
      )
      .order("code", { ascending: true });

    if (activeOnly) {
      query = query.eq("is_active", true);
    }

    const { data, error } = await query;
    if (error || !data || data.length === 0) {
      return fallbackList;
    }

    return data.map((row) => {
      const rawStudios = Array.isArray(row.studios) ? row.studios : [];
      const rooms = [...rawStudios]
        .sort((a, b) => a.price_per_session - b.price_per_session)
        .map((s) => enrichStudioRoom(s));

      return {
        id: row.id,
        code: row.code,
        name: row.name,
        city: row.city,
        address: row.address,
        hours: "09:00 - 21:00 WIB",
        whatsappNumber: row.whatsapp_number,
        whatsappDisplay: formatWhatsappDisplay(row.whatsapp_number),
        isActive: row.is_active,
        rooms,
      };
    });
  } catch {
    return fallbackList;
  }
}

export async function updateBranchActiveStatus(
  branchId: string,
  isActive: boolean
): Promise<void> {
  assertSupabaseReady();
  const { error } = await supabase
    .from("branches")
    .update({ is_active: isActive })
    .eq("id", branchId);

  if (error) {
    throw new Error(formatSupabaseError("Gagal memperbarui status cabang", error));
  }
}

export async function fetchOccupiedTimeSlots(
  studioIdOrIds: string | string[],
  bookingDate: string,
  excludeBookingId?: string
): Promise<Set<string>> {
  const ids = (Array.isArray(studioIdOrIds) ? studioIdOrIds : [studioIdOrIds]).filter(
    Boolean
  );
  if (!isSupabaseConfigured || ids.length === 0) {
    return new Set<string>();
  }

  try {
    let query = supabase
      .from("bookings")
      .select("id, booking_time")
      .eq("booking_date", bookingDate);

    query =
      ids.length === 1
        ? query.eq("studio_id", ids[0])
        : query.in("studio_id", ids);

    if (excludeBookingId) {
      query = query.neq("id", excludeBookingId);
    }

    const { data, error } = await query;
    if (error) {
      if (error.code === "42501") {
        return new Set<string>();
      }
      throw new Error(formatSupabaseError("Gagal memeriksa jadwal studio", error));
    }

    const occupied = new Set<string>();
    for (const row of data ?? []) {
      occupied.add(normalizeTimeSlot(row.booking_time));
    }
    return occupied;
  } catch (err) {
    if (err instanceof Error && err.message.includes("42501")) {
      return new Set<string>();
    }
    throw err;
  }
}

const BOOKING_SELECT =
  "id, invoice_no, branch_id, studio_id, customer_name, customer_phone, total_customer, booking_date, booking_time, addons, voucher_code, total_amount, payment_method, payment_status, created_at, branches(id, name, city), studios(id, name, price_per_session)";

export async function fetchBookings(): Promise<BookingRecord[]> {
  assertSupabaseReady();
  const { data, error } = await supabase
    .from("bookings")
    .select(BOOKING_SELECT)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(formatSupabaseError("Gagal memuat daftar booking", error));
  }

  return (data ?? []).map((row) =>
    mapBookingRow(row as unknown as RawBookingRow)
  );
}

export async function fetchBookingByIdOrLatest(
  idOrInvoice?: string | null
): Promise<BookingRecord | null> {
  assertSupabaseReady();
  let query = supabase.from("bookings").select(BOOKING_SELECT);

  if (idOrInvoice) {
    if (UUID_REGEX.test(idOrInvoice)) {
      query = query.eq("id", idOrInvoice);
    } else {
      query = query.eq("invoice_no", idOrInvoice);
    }
  } else {
    query = query.order("created_at", { ascending: false }).limit(1);
  }

  const { data, error } = await query.maybeSingle();
  if (error) {
    throw new Error(formatSupabaseError("Gagal memuat detail pesanan", error));
  }

  return data ? mapBookingRow(data as unknown as RawBookingRow) : null;
}

export async function createBooking(input: {
  invoiceNumber: string;
  branchId: string;
  studioId: string;
  customerName: string;
  customerWhatsapp: string;
  participants: number;
  date: string;
  timeSlot: string;
  backgroundId: string;
  backgroundName: string;
  propIds: string[];
  propNames: string[];
  softFileType: "free" | "paid";
  basePrice: number;
  extraPaxTotal: number;
  backgroundPrice: number;
  propsTotal: number;
  softFilePrice: number;
  subtotal: number;
  totalAmount: number;
  paymentMethod?: BookingPaymentMethod;
}): Promise<BookingRecord> {
  assertSupabaseReady();
  const phoneDigits = sanitizePhone(input.customerWhatsapp);
  if (phoneDigits.length < 9 || phoneDigits.length > 15) {
    throw new Error(
      "Nomor WhatsApp harus berisi 9 sampai 15 digit angka tanpa huruf."
    );
  }

  const addonsPayload: AddonsJsonShape = {
    background: input.backgroundName,
    background_id: input.backgroundId,
    props: input.propNames,
    prop_ids: input.propIds,
    soft_file: input.softFileType,
    base_price: input.basePrice,
    extra_pax_total: input.extraPaxTotal,
    background_price: input.backgroundPrice,
    props_total: input.propsTotal,
    soft_file_price: input.softFilePrice,
    subtotal: input.subtotal,
    discount_amount: 0,
  };

  const { data, error } = await supabase
    .from("bookings")
    .insert({
      invoice_no: input.invoiceNumber,
      branch_id: input.branchId,
      studio_id: input.studioId,
      customer_name: input.customerName.trim(),
      customer_phone: phoneDigits,
      total_customer: input.participants,
      booking_date: input.date,
      booking_time: input.timeSlot,
      addons: addonsPayload,
      voucher_code: null,
      total_amount: input.totalAmount,
      payment_method: input.paymentMethod ?? "QRIS",
      payment_status: "UNPAID",
    })
    .select(BOOKING_SELECT)
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new Error(
        "Slot jam yang dipilih baru saja terisi. Silakan kembali untuk memilih jam lain."
      );
    }
    throw new Error(formatSupabaseError("Gagal menyimpan reservasi", error));
  }

  return mapBookingRow(data as unknown as RawBookingRow);
}

export async function applyBookingVoucher(
  booking: BookingRecord,
  voucherCode: string | null,
  discountAmount: number,
  totalAmount: number
): Promise<BookingRecord> {
  assertSupabaseReady();

  const nextAddons: AddonsJsonShape = {
    background: booking.backgroundName,
    background_id: booking.backgroundId,
    props: booking.propNames,
    prop_ids: booking.propIds,
    soft_file: booking.softFileType,
    base_price: booking.basePrice,
    extra_pax_total: booking.extraPaxTotal,
    background_price: booking.backgroundPrice,
    props_total: booking.propsTotal,
    soft_file_price: booking.softFilePrice,
    subtotal: booking.subtotal,
    discount_amount: discountAmount,
  };

  const { data, error } = await supabase
    .from("bookings")
    .update({
      voucher_code: voucherCode,
      total_amount: totalAmount,
      addons: nextAddons,
    })
    .eq("id", booking.id)
    .select(BOOKING_SELECT)
    .single();

  if (error) {
    throw new Error(formatSupabaseError("Gagal memperbarui voucher pesanan", error));
  }

  return mapBookingRow(data as unknown as RawBookingRow);
}

export async function updateBookingPaymentStatus(
  bookingId: string,
  status: PaymentStatus
): Promise<BookingRecord> {
  assertSupabaseReady();
  const { data, error } = await supabase
    .from("bookings")
    .update({ payment_status: status })
    .eq("id", bookingId)
    .select(BOOKING_SELECT)
    .single();

  if (error) {
    throw new Error(formatSupabaseError("Gagal memperbarui status pembayaran", error));
  }

  return mapBookingRow(data as unknown as RawBookingRow);
}

interface RawStudioJoin {
  id: string;
  name: string;
  price_per_session: number;
  branches?:
    | { id: string; name: string; city: string }
    | Array<{ id: string; name: string; city: string }>
    | null;
}

interface RawRescheduleRow {
  id: string;
  booking_id: string;
  old_studio_id: string;
  old_date: string;
  old_time: string;
  new_studio_id: string;
  new_date: string;
  new_time: string;
  has_bill: boolean;
  bill_amount: number;
  bill_status: PaymentStatus;
  notes: string;
  crew_id: string | null;
  created_at: string;
  bookings?:
    | { invoice_no: string; customer_name: string }
    | Array<{ invoice_no: string; customer_name: string }>
    | null;
  old_studio?: RawStudioJoin | RawStudioJoin[] | null;
  new_studio?: RawStudioJoin | RawStudioJoin[] | null;
  crews?: { id: string; name: string } | Array<{ id: string; name: string }> | null;
}

const RESCHEDULE_SELECT =
  "id, booking_id, old_studio_id, old_date, old_time, new_studio_id, new_date, new_time, has_bill, bill_amount, bill_status, notes, crew_id, created_at, bookings(invoice_no, customer_name), old_studio:studios!reschedules_old_studio_id_fkey(id, name, price_per_session, branches(id, name, city)), new_studio:studios!reschedules_new_studio_id_fkey(id, name, price_per_session, branches(id, name, city)), crews(id, name)";

function mapRescheduleRow(row: RawRescheduleRow): RescheduleRecord {
  const bookingObj = unwrapSingle(row.bookings);
  const oldStudio = unwrapSingle(row.old_studio);
  const newStudio = unwrapSingle(row.new_studio);
  const oldBranch = unwrapSingle(oldStudio?.branches);
  const newBranch = unwrapSingle(newStudio?.branches);
  const crewObj = unwrapSingle(row.crews);

  return {
    id: row.id,
    bookingId: row.booking_id,
    invoiceNumber: bookingObj?.invoice_no ?? row.booking_id,
    customerName: bookingObj?.customer_name ?? "-",
    from: {
      branchId: oldBranch?.id ?? "",
      branchName: oldBranch?.name ?? "Cabang Asal",
      city: oldBranch?.city ?? "-",
      roomId: row.old_studio_id,
      roomName: oldStudio?.name ?? "Studio Asal",
      date: row.old_date,
      timeSlot: normalizeTimeSlot(row.old_time),
      roomBasePrice: oldStudio?.price_per_session ?? 0,
    },
    to: {
      branchId: newBranch?.id ?? "",
      branchName: newBranch?.name ?? "Cabang Tujuan",
      city: newBranch?.city ?? "-",
      roomId: row.new_studio_id,
      roomName: newStudio?.name ?? "Studio Tujuan",
      date: row.new_date,
      timeSlot: normalizeTimeSlot(row.new_time),
      roomBasePrice: newStudio?.price_per_session ?? 0,
    },
    hasBill: row.has_bill,
    additionalAmount: row.bill_amount,
    billStatus: row.bill_status,
    note: row.notes,
    processedAt: row.created_at,
    crewId: row.crew_id,
    crewName: crewObj?.name ?? "Crew Admin",
  };
}

export async function fetchReschedules(): Promise<RescheduleRecord[]> {
  assertSupabaseReady();
  const { data, error } = await supabase
    .from("reschedules")
    .select(RESCHEDULE_SELECT)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(formatSupabaseError("Gagal memuat daftar reschedule", error));
  }

  return (data ?? []).map((row) =>
    mapRescheduleRow(row as unknown as RawRescheduleRow)
  );
}

export async function processBookingRescheduleInDb(params: {
  booking: BookingRecord;
  targetBranch: StudioBranch;
  targetRoom: StudioRoom;
  targetDate: string;
  targetTimeSlot: string;
  hasBill: boolean;
  additionalAmount: number;
  targetExtraPaxTotal: number;
  billStatus: PaymentStatus;
  crewId: string | null;
  note: string;
}): Promise<{ updatedBooking: BookingRecord; rescheduleRecord: RescheduleRecord }> {
  assertSupabaseReady();

  const nextSubtotal = params.booking.subtotal + params.additionalAmount;
  const nextTotal = Math.max(0, nextSubtotal - params.booking.discountAmount);
  const nextAddons: AddonsJsonShape = {
    background: params.booking.backgroundName,
    background_id: params.booking.backgroundId,
    props: params.booking.propNames,
    prop_ids: params.booking.propIds,
    soft_file: params.booking.softFileType,
    base_price: params.targetRoom.basePrice,
    extra_pax_total: params.targetExtraPaxTotal,
    background_price: params.booking.backgroundPrice,
    props_total: params.booking.propsTotal,
    soft_file_price: params.booking.softFilePrice,
    subtotal: nextSubtotal,
    discount_amount: params.booking.discountAmount,
  };

  // Update booking first so unique slot constraint rejects conflicts atomically.
  const { data: updatedBookingRow, error: bookingUpdateErr } = await supabase
    .from("bookings")
    .update({
      branch_id: params.targetBranch.id,
      studio_id: params.targetRoom.id,
      booking_date: params.targetDate,
      booking_time: params.targetTimeSlot,
      total_amount: nextTotal,
      addons: nextAddons,
    })
    .eq("id", params.booking.id)
    .select(BOOKING_SELECT)
    .single();

  if (bookingUpdateErr) {
    if (bookingUpdateErr.code === "23505") {
      throw new Error(
        "Slot jam tujuan baru saja terisi oleh reservasi lain. Pilih jam lain."
      );
    }
    throw new Error(
      formatSupabaseError("Gagal memperbarui jadwal booking", bookingUpdateErr)
    );
  }

  const { data: insertedReschedule, error: rescheduleErr } = await supabase
    .from("reschedules")
    .insert({
      booking_id: params.booking.id,
      old_studio_id: params.booking.roomId,
      old_date: params.booking.date,
      old_time: params.booking.timeSlot,
      new_studio_id: params.targetRoom.id,
      new_date: params.targetDate,
      new_time: params.targetTimeSlot,
      has_bill: params.hasBill,
      bill_amount: params.hasBill ? params.additionalAmount : 0,
      bill_status: params.hasBill ? params.billStatus : "PAID",
      notes: params.note.trim(),
      crew_id: params.crewId,
    })
    .select(RESCHEDULE_SELECT)
    .single();

  if (rescheduleErr) {
    // Best-effort rollback if reschedule log insert fails.
    await supabase
      .from("bookings")
      .update({
        branch_id: params.booking.branchId,
        studio_id: params.booking.roomId,
        booking_date: params.booking.date,
        booking_time: params.booking.timeSlot,
        total_amount: params.booking.totalAmount,
      })
      .eq("id", params.booking.id);

    throw new Error(
      formatSupabaseError("Gagal menyimpan riwayat reschedule", rescheduleErr)
    );
  }

  return {
    updatedBooking: mapBookingRow(updatedBookingRow as unknown as RawBookingRow),
    rescheduleRecord: mapRescheduleRow(
      insertedReschedule as unknown as RawRescheduleRow
    ),
  };
}

export async function updateRescheduleBillStatusInDb(
  rescheduleId: string,
  billStatus: PaymentStatus
): Promise<void> {
  assertSupabaseReady();
  const { error } = await supabase
    .from("reschedules")
    .update({ bill_status: billStatus })
    .eq("id", rescheduleId);

  if (error) {
    throw new Error(
      formatSupabaseError("Gagal memperbarui status tagihan reschedule", error)
    );
  }
}

export async function fetchCrews(
  branchId?: string
): Promise<BranchCrewMember[]> {
  assertSupabaseReady();
  let query = supabase
    .from("crews")
    .select("id, branch_id, name, is_active")
    .order("name", { ascending: true });

  if (branchId) {
    query = query.eq("branch_id", branchId);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(formatSupabaseError("Gagal memuat data crew outlet", error));
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    branchId: row.branch_id,
    name: row.name,
    active: row.is_active,
  }));
}

export async function updateCrewActiveStatus(
  crewId: string,
  isActive: boolean
): Promise<void> {
  assertSupabaseReady();
  const { error } = await supabase
    .from("crews")
    .update({ is_active: isActive })
    .eq("id", crewId);

  if (error) {
    throw new Error(formatSupabaseError("Gagal memperbarui status crew", error));
  }
}

interface RawCashierLogRow {
  id: string;
  branch_id: string;
  crew_id: string;
  opened_at: string;
  closed_at: string | null;
  crews?: { name: string } | Array<{ name: string }> | null;
}

export async function fetchCashierLogs(
  branchId: string
): Promise<CashierShiftLog[]> {
  assertSupabaseReady();
  const { data, error } = await supabase
    .from("cashier_logs")
    .select("id, branch_id, crew_id, opened_at, closed_at, crews(name)")
    .eq("branch_id", branchId)
    .order("opened_at", { ascending: false });

  if (error) {
    throw new Error(formatSupabaseError("Gagal memuat log buka/tutup kasir", error));
  }

  return (data ?? []).map((row) => {
    const typed = row as unknown as RawCashierLogRow;
    const crewObj = unwrapSingle(typed.crews);
    return {
      id: typed.id,
      branchId: typed.branch_id,
      crewId: typed.crew_id,
      crewName: crewObj?.name ?? "Crew Kasir",
      openedAt: typed.opened_at,
      closedAt: typed.closed_at,
    };
  });
}

export async function openCashierShiftInDb(
  branchId: string,
  crewId: string
): Promise<CashierShiftLog> {
  assertSupabaseReady();
  const { data, error } = await supabase
    .from("cashier_logs")
    .insert({
      branch_id: branchId,
      crew_id: crewId,
    })
    .select("id, branch_id, crew_id, opened_at, closed_at, crews(name)")
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new Error(
        "Cabang ini masih memiliki shift kasir yang sedang berjalan. Tutup shift sebelumnya terlebih dahulu."
      );
    }
    throw new Error(formatSupabaseError("Gagal membuka shift kasir", error));
  }

  const typed = data as unknown as RawCashierLogRow;
  const crewObj = unwrapSingle(typed.crews);
  return {
    id: typed.id,
    branchId: typed.branch_id,
    crewId: typed.crew_id,
    crewName: crewObj?.name ?? "Crew Kasir",
    openedAt: typed.opened_at,
    closedAt: typed.closed_at,
  };
}

export async function closeCashierShiftInDb(shiftId: string): Promise<void> {
  assertSupabaseReady();
  const { error } = await supabase
    .from("cashier_logs")
    .update({ closed_at: new Date().toISOString() })
    .eq("id", shiftId);

  if (error) {
    throw new Error(formatSupabaseError("Gagal menutup shift kasir", error));
  }
}

interface RawOtsRow {
  id: string;
  branch_id: string;
  reff_invoice: string;
  type: "INCOME" | "EXPENSE";
  customer_name: string;
  amount: number;
  payment_method: "QRIS" | "Tunai" | "Transfer VA";
  sale_date: string;
  branches?: { id: string; name: string } | Array<{ id: string; name: string }> | null;
}

function mapOtsRow(row: RawOtsRow): OtsEntry {
  const branchObj = unwrapSingle(row.branches);
  const dt = new Date(row.sale_date);
  const datePart = Number.isNaN(dt.getTime())
    ? row.sale_date.slice(0, 10)
    : `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(
        dt.getDate()
      ).padStart(2, "0")}`;
  const timePart = Number.isNaN(dt.getTime())
    ? "00:00"
    : `${String(dt.getHours()).padStart(2, "0")}:${String(
        dt.getMinutes()
      ).padStart(2, "0")}`;

  return {
    id: row.id,
    reffInvoice: row.reff_invoice,
    type: row.type,
    customer: row.customer_name,
    date: datePart,
    time: timePart,
    branchId: row.branch_id,
    branchName: branchObj?.name ?? "Cabang Studio",
    method: row.payment_method,
    amount: row.amount,
  };
}

export async function fetchOtsTransactions(options?: {
  type?: "INCOME" | "EXPENSE";
  branchId?: string;
}): Promise<OtsEntry[]> {
  assertSupabaseReady();
  let query = supabase
    .from("ots_transactions")
    .select(
      "id, branch_id, reff_invoice, type, customer_name, amount, payment_method, sale_date, branches(id, name)"
    )
    .order("sale_date", { ascending: false });

  if (options?.type) {
    query = query.eq("type", options.type);
  }
  if (options?.branchId && options.branchId !== "ALL") {
    query = query.eq("branch_id", options.branchId);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(formatSupabaseError("Gagal memuat transaksi OTS", error));
  }

  return (data ?? []).map((row) => mapOtsRow(row as unknown as RawOtsRow));
}

export async function createOtsTransactionInDb(input: {
  branchId: string;
  reffInvoice: string;
  type: "INCOME" | "EXPENSE";
  customerName: string;
  amount: number;
  paymentMethod: "QRIS" | "Tunai" | "Transfer VA";
  saleDateIso?: string;
}): Promise<OtsEntry> {
  assertSupabaseReady();
  const { data, error } = await supabase
    .from("ots_transactions")
    .insert({
      branch_id: input.branchId,
      reff_invoice: input.reffInvoice,
      type: input.type,
      customer_name: input.customerName.trim(),
      amount: Math.round(input.amount),
      payment_method: input.paymentMethod,
      sale_date: input.saleDateIso ?? new Date().toISOString(),
    })
    .select(
      "id, branch_id, reff_invoice, type, customer_name, amount, payment_method, sale_date, branches(id, name)"
    )
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new Error("Nomor Reff Invoice OTS sudah terdaftar.");
    }
    throw new Error(formatSupabaseError("Gagal menyimpan transaksi OTS", error));
  }

  return mapOtsRow(data as unknown as RawOtsRow);
}

export async function deleteOtsTransactionInDb(id: string): Promise<void> {
  assertSupabaseReady();
  const { error } = await supabase
    .from("ots_transactions")
    .delete()
    .eq("id", id);

  if (error) {
    throw new Error(formatSupabaseError("Gagal menghapus transaksi OTS", error));
  }
}

export async function fetchMembers(): Promise<MemberRecord[]> {
  assertSupabaseReady();
  const { data, error } = await supabase
    .from("members")
    .select("id, name, phone, email, joined_at")
    .order("joined_at", { ascending: false });

  if (error) {
    throw new Error(formatSupabaseError("Gagal memuat daftar member loyalty", error));
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    whatsapp: row.phone,
    email: row.email,
    registeredAt: row.joined_at,
  }));
}

export async function createMemberInDb(input: {
  name: string;
  phone: string;
  email: string;
}): Promise<MemberRecord> {
  assertSupabaseReady();
  const phoneDigits = sanitizePhone(input.phone);
  if (phoneDigits.length < 9 || phoneDigits.length > 15) {
    throw new Error("Nomor HP harus berisi 9 sampai 15 digit angka.");
  }

  const { data, error } = await supabase
    .from("members")
    .insert({
      name: input.name.trim(),
      phone: phoneDigits,
      email: input.email.trim().toLowerCase(),
    })
    .select("id, name, phone, email, joined_at")
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new Error(
        "Nomor HP atau alamat email sudah terdaftar sebagai member loyalty."
      );
    }
    throw new Error(formatSupabaseError("Gagal mendaftarkan member loyalty", error));
  }

  return {
    id: data.id,
    name: data.name,
    whatsapp: data.phone,
    email: data.email,
    registeredAt: data.joined_at,
  };
}

export async function updateMemberInDb(
  id: string,
  input: {
    name: string;
    phone: string;
    email: string;
  }
): Promise<MemberRecord> {
  assertSupabaseReady();
  const phoneDigits = sanitizePhone(input.phone);
  if (phoneDigits.length < 9 || phoneDigits.length > 15) {
    throw new Error("Nomor HP harus berisi 9 sampai 15 digit angka.");
  }

  const { data, error } = await supabase
    .from("members")
    .update({
      name: input.name.trim(),
      phone: phoneDigits,
      email: input.email.trim().toLowerCase(),
    })
    .eq("id", id)
    .select("id, name, phone, email, joined_at")
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new Error(
        "Nomor HP atau alamat email sudah dipakai member loyalty lain."
      );
    }
    throw new Error(formatSupabaseError("Gagal memperbarui data member", error));
  }

  return {
    id: data.id,
    name: data.name,
    whatsapp: data.phone,
    email: data.email,
    registeredAt: data.joined_at,
  };
}

export async function deleteMemberInDb(id: string): Promise<void> {
  assertSupabaseReady();
  const { error } = await supabase.from("members").delete().eq("id", id);

  if (error) {
    throw new Error(formatSupabaseError("Gagal menghapus member loyalty", error));
  }
}
