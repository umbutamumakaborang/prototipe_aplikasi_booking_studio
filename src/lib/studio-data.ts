export type CityName = string;

export interface StudioRoom {
  id: string;
  name: string;
  code: string;
  description: string;
  durationMinutes: number;
  basePrice: number;
  includedPax: number;
  maxPax: number;
  extraPaxPrice: number;
  backdropWidthMeters: number;
}

export interface StudioBranch {
  id: string;
  code: string;
  name: string;
  city: CityName;
  address: string;
  hours: string;
  whatsappNumber: string;
  whatsappDisplay: string;
  isActive: boolean;
  rooms: StudioRoom[];
}

export interface BackgroundOption {
  id: string;
  name: string;
  swatchHex: string;
  price: number;
  note: string;
}

export interface PropAddon {
  id: string;
  name: string;
  price: number;
  detail: string;
}

export interface SoftFileOption {
  id: "free" | "paid";
  name: string;
  price: number;
  description: string;
}

export interface VoucherRule {
  code: string;
  label: string;
  type: "percent" | "fixed";
  value: number;
  maxDiscount?: number;
  minSubtotal: number;
}

export type PaymentStatus = "UNPAID" | "PAID";

export type BookingPaymentMethod = "QRIS" | "Transfer VA" | "Tunai Kasir";

export interface BookingRecord {
  id: string;
  invoiceNumber: string;
  paymentMethod: BookingPaymentMethod;
  createdAt: string;
  paidAt?: string;
  branchId: string;
  branchName: string;
  city: CityName;
  roomId: string;
  roomName: string;
  date: string;
  timeSlot: string;
  participants: number;
  customerName: string;
  customerWhatsapp: string;
  backgroundId: string;
  backgroundName: string;
  propIds: string[];
  propNames: string[];
  softFileType: "free" | "paid";
  softFileLabel: string;
  basePrice: number;
  extraPaxTotal: number;
  backgroundPrice: number;
  propsTotal: number;
  softFilePrice: number;
  subtotal: number;
  voucherCode?: string;
  discountAmount: number;
  totalAmount: number;
  status: PaymentStatus;
  rescheduledFrom?: string;
}

export interface RescheduleScheduleSnapshot {
  branchId: string;
  branchName: string;
  city: CityName;
  roomId: string;
  roomName: string;
  date: string;
  timeSlot: string;
  roomBasePrice: number;
}

export interface RescheduleRecord {
  id: string;
  bookingId: string;
  invoiceNumber: string;
  customerName: string;
  from: RescheduleScheduleSnapshot;
  to: RescheduleScheduleSnapshot;
  hasBill: boolean;
  additionalAmount: number;
  billStatus: PaymentStatus;
  note: string;
  processedAt: string;
  crewId: string | null;
  crewName: string;
}

export interface OtsEntry {
  id: string;
  reffInvoice: string;
  type: "INCOME" | "EXPENSE";
  customer: string;
  date: string;
  time: string;
  branchId: string;
  branchName: string;
  method: "Tunai" | "QRIS" | "Transfer VA";
  amount: number;
}

export interface MemberRecord {
  id: string;
  name: string;
  whatsapp: string;
  email: string;
  registeredAt: string;
}

export interface BranchCrewMember {
  id: string;
  branchId: string;
  name: string;
  active: boolean;
}

export interface CashierShiftLog {
  id: string;
  branchId: string;
  crewId: string;
  crewName: string;
  openedAt: string;
  closedAt: string | null;
}

export const TIME_SLOTS: string[] = [
  "09:00",
  "10:00",
  "11:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "19:00",
  "20:00",
];

export const BACKGROUND_OPTIONS: BackgroundOption[] = [
  {
    id: "bg-cream",
    name: "Cream Archival",
    swatchHex: "#EAE2D3",
    price: 0,
    note: "Termasuk paket dasar",
  },
  {
    id: "bg-charcoal",
    name: "Charcoal Matte",
    swatchHex: "#2E2C2A",
    price: 0,
    note: "Termasuk paket dasar",
  },
  {
    id: "bg-white",
    name: "Pure Paper White",
    swatchHex: "#F7F7F5",
    price: 0,
    note: "Termasuk paket dasar",
  },
  {
    id: "bg-terracotta",
    name: "Terracotta Textured Canvas",
    swatchHex: "#A64B2A",
    price: 15000,
    note: "Kanvas lukis tekstur tangan (+Rp 15.000)",
  },
  {
    id: "bg-olive",
    name: "Olive Botanical Backdrop",
    swatchHex: "#55624C",
    price: 15000,
    note: "Kanvas tekstur zaitun (+Rp 15.000)",
  },
];

export const PROP_ADDONS: PropAddon[] = [
  {
    id: "prop-stool",
    name: "Kursi Kayu & Bangku Bertingkat",
    price: 10000,
    detail: "Set 2 bangku kayu jati tinggi-rendah untuk komposisi grup",
  },
  {
    id: "prop-bouquet",
    name: "Buket Bunga Kering Studio",
    price: 15000,
    detail: "Rangkaian bunga kering netral siap pegang",
  },
  {
    id: "prop-retro",
    name: "Kacamata & Majalah Cetak Klasik",
    price: 12000,
    detail: "4 pilihan bingkai kacamata dan properti cetak editorial",
  },
  {
    id: "prop-spotlight",
    name: "Lampu Sorot Siluet Hangat",
    price: 25000,
    detail: "Optical snoot untuk lingkaran cahaya dramatis di latar",
  },
];

export const SOFT_FILE_OPTIONS: SoftFileOption[] = [
  {
    id: "free",
    name: "Free Soft File (5 Foto Pilihan)",
    price: 0,
    description:
      "5 file digital pilihan Anda dikirim via tautan unduh aktif 24 jam tanpa biaya tambahan.",
  },
  {
    id: "paid",
    name: "Soft File Berbayar (Semua Foto Resolusi Penuh)",
    price: 35000,
    description:
      "Seluruh hasil jepretan sesi tanpa batas + koreksi warna dasar studio, tautan aktif 14 hari.",
  },
];

export const VOUCHER_RULES: VoucherRule[] = [
  {
    code: "HEMAT20",
    label: "Diskon 20% (maksimal Rp 40.000)",
    type: "percent",
    value: 20,
    maxDiscount: 40000,
    minSubtotal: 80000,
  },
  {
    code: "STUDIO15K",
    label: "Potongan langsung Rp 15.000",
    type: "fixed",
    value: 15000,
    minSubtotal: 85000,
  },
];

export function formatRupiah(amount: number): string {
  return `Rp ${Math.max(0, Math.round(amount)).toLocaleString("id-ID")}`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function normalizeTimeSlot(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^(\d{2}:\d{2})/);
  return match ? match[1] : trimmed;
}

export function sanitizePhone(raw: string): string {
  return raw.replace(/[^0-9]/g, "");
}

export function formatWhatsappDisplay(digits: string): string {
  const clean = sanitizePhone(digits);
  if (clean.startsWith("62") && clean.length >= 11) {
    const rest = clean.slice(2);
    return `+62 ${rest.slice(0, 3)}-${rest.slice(3, 7)}-${rest.slice(7)}`;
  }
  return clean;
}

export function enrichStudioRoom(row: {
  id: string;
  name: string;
  price_per_session: number;
}): StudioRoom {
  const lower = row.name.toLowerCase();
  if (lower.includes("portrait")) {
    return {
      id: row.id,
      code: "SF-01",
      name: row.name,
      description:
        "Sesi Self Portrait 15 menit bebas take foto di Studio Self Foto.",
      durationMinutes: 15,
      basePrice: row.price_per_session,
      includedPax: 2,
      maxPax: 4,
      extraPaxPrice: 15000,
      backdropWidthMeters: 2.7,
    };
  }
  if (
    lower.includes("landscape") ||
    lower.includes("lanscape") ||
    lower.includes("rame")
  ) {
    return {
      id: row.id,
      code: "SF-02",
      name: row.name,
      description:
        "Sesi Self Landscape 25 menit take foto sepuasnya untuk rame-rame di Studio Self Foto.",
      durationMinutes: 25,
      basePrice: row.price_per_session,
      includedPax: 6,
      maxPax: 15,
      extraPaxPrice: 20000,
      backdropWidthMeters: 4.5,
    };
  }
  if (lower.includes("photobox") || lower.includes("photo box")) {
    return {
      id: row.id,
      code: "PB-01",
      name: row.name,
      description: "Studio Photobox praktis include 1x cetak foto ukuran 4R.",
      durationMinutes: 15,
      basePrice: row.price_per_session,
      includedPax: 2,
      maxPax: 4,
      extraPaxPrice: 10000,
      backdropWidthMeters: 1.8,
    };
  }
  if (lower.includes("self")) {
    return {
      id: row.id,
      code: "SF-01",
      name: row.name,
      description:
        "Sesi Self Portrait 15 menit bebas take foto di Studio Self Foto.",
      durationMinutes: 15,
      basePrice: row.price_per_session,
      includedPax: 2,
      maxPax: 4,
      extraPaxPrice: 15000,
      backdropWidthMeters: 2.7,
    };
  }
  if (lower.includes("cyclorama") || lower.includes("cyclo")) {
    return {
      id: row.id,
      code: "R-03",
      name: row.name,
      description:
        "Sesi 60 menit di ruang lengkung putih tanpa sudut untuk lookbook produk dan potret editorial.",
      durationMinutes: 60,
      basePrice: row.price_per_session,
      includedPax: 4,
      maxPax: 15,
      extraPaxPrice: 30000,
      backdropWidthMeters: 5.2,
    };
  }
  if (lower.includes("group") || lower.includes("keluarga")) {
    return {
      id: row.id,
      code: "R-02",
      name: row.name,
      description:
        "Sesi 45 menit dipandu fotografer studio untuk grup sahabat, wisuda, atau keluarga.",
      durationMinutes: 45,
      basePrice: row.price_per_session,
      includedPax: 5,
      maxPax: 12,
      extraPaxPrice: 25000,
      backdropWidthMeters: 3.6,
    };
  }
  return {
    id: row.id,
    code: "R-00",
    name: row.name,
    description: "Sesi studio foto berjadwal dengan tata cahaya profesional.",
    durationMinutes: 25,
    basePrice: row.price_per_session,
    includedPax: 2,
    maxPax: 8,
    extraPaxPrice: 20000,
    backdropWidthMeters: 3.0,
  };
}

export function getSharedPhysicalStudioIds(
  selectedRoom: StudioRoom,
  allRooms: StudioRoom[]
): string[] {
  const lower = selectedRoom.name.toLowerCase();
  if (lower.includes("self")) {
    const sharedIds = allRooms
      .filter((r) => r.name.toLowerCase().includes("self"))
      .map((r) => r.id);
    if (sharedIds.length > 0) {
      return sharedIds;
    }
  }
  return [selectedRoom.id];
}

export function generateRefCode(prefix: string): string {
  const raw =
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
      ? globalThis.crypto.randomUUID().replace(/-/g, "").slice(0, 6)
      : Math.random().toString(36).slice(2, 8);
  return `${prefix}-${raw.toUpperCase()}`;
}

export function buildWhatsappUrl(branch: StudioBranch): string {
  const text = encodeURIComponent(
    `Halo admin ${branch.name} (${branch.city}), saya ingin menanyakan ketersediaan jadwal sesi foto.`
  );
  return `https://wa.me/${sanitizePhone(branch.whatsappNumber)}?text=${text}`;
}

export function buildInvoiceNumber(dateStr: string, suffix: string): string {
  const compactDate = dateStr.replace(/[^0-9]/g, "").slice(0, 8) || "20261212";
  const cleanSuffix = suffix.replace(/[^A-Z0-9]/gi, "").slice(-4).toUpperCase();
  return `INV/${compactDate}/${cleanSuffix || "0101"}`;
}

export function calculateOrderPricing(params: {
  room: StudioRoom;
  participants: number;
  backgroundId: string;
  propIds: string[];
  softFileType: "free" | "paid";
  voucherCode?: string;
}) {
  const extraPaxCount = Math.max(0, params.participants - params.room.includedPax);
  const extraPaxTotal = extraPaxCount * params.room.extraPaxPrice;

  const bg =
    BACKGROUND_OPTIONS.find((item) => item.id === params.backgroundId) ??
    BACKGROUND_OPTIONS[0];
  const backgroundPrice = bg.price;

  const selectedProps = PROP_ADDONS.filter((item) =>
    params.propIds.includes(item.id)
  );
  const propsTotal = selectedProps.reduce((sum, item) => sum + item.price, 0);

  const softFile =
    SOFT_FILE_OPTIONS.find((item) => item.id === params.softFileType) ??
    SOFT_FILE_OPTIONS[0];
  const softFilePrice = softFile.price;

  const subtotal =
    params.room.basePrice +
    extraPaxTotal +
    backgroundPrice +
    propsTotal +
    softFilePrice;

  let discountAmount = 0;
  let appliedVoucher: VoucherRule | null = null;

  if (params.voucherCode) {
    const normalized = params.voucherCode.trim().toUpperCase();
    const found = VOUCHER_RULES.find((v) => v.code === normalized);
    if (found && subtotal >= found.minSubtotal) {
      appliedVoucher = found;
      if (found.type === "percent") {
        const raw = Math.round((subtotal * found.value) / 100);
        discountAmount = found.maxDiscount
          ? Math.min(raw, found.maxDiscount)
          : raw;
      } else {
        discountAmount = found.value;
      }
    }
  }

  const totalAmount = Math.max(0, subtotal - discountAmount);

  return {
    extraPaxCount,
    extraPaxTotal,
    background: bg,
    backgroundPrice,
    selectedProps,
    propsTotal,
    softFile,
    softFilePrice,
    subtotal,
    appliedVoucher,
    discountAmount,
    totalAmount,
  };
}

export function calculateRescheduleBilling(params: {
  currentBooking: Pick<
    BookingRecord,
    "basePrice" | "extraPaxTotal" | "participants"
  >;
  targetRoom: StudioRoom;
  adminFee?: number;
}) {
  const originalRoomCost =
    params.currentBooking.basePrice + params.currentBooking.extraPaxTotal;
  const targetExtraPaxCount = Math.max(
    0,
    params.currentBooking.participants - params.targetRoom.includedPax
  );
  const targetExtraPaxTotal =
    targetExtraPaxCount * params.targetRoom.extraPaxPrice;
  const targetRoomCost = params.targetRoom.basePrice + targetExtraPaxTotal;

  const roomUpgradeDelta = Math.max(0, targetRoomCost - originalRoomCost);
  const safeAdminFee = Math.max(0, Math.round(params.adminFee ?? 0));
  const additionalAmount = roomUpgradeDelta + safeAdminFee;

  return {
    targetExtraPaxCount,
    targetExtraPaxTotal,
    roomUpgradeDelta,
    adminFee: safeAdminFee,
    additionalAmount,
    hasBill: additionalAmount > 0,
  };
}

export function filterOtsEntries(
  entries: OtsEntry[],
  params: {
    branchId: string;
    startDate: string;
    endDate: string;
  }
): OtsEntry[] {
  return entries.filter((item) => {
    if (params.branchId !== "ALL" && item.branchId !== params.branchId) {
      return false;
    }
    if (params.startDate && item.date < params.startDate) {
      return false;
    }
    if (params.endDate && item.date > params.endDate) {
      return false;
    }
    return true;
  });
}

export function getMemberInitials(fullName: string): string {
  const cleaned = fullName.replace(/\[[^\]]*\]/g, "").trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "MB";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function canonicalPhone(raw: string): string {
  const digits = sanitizePhone(raw);
  if (digits.startsWith("62") && digits.length >= 10) {
    return `0${digits.slice(2)}`;
  }
  return digits;
}

export interface MemberLoyaltySummary {
  points: number;
  paidSessions: number;
  totalSpent: number;
}

export function calculateMemberLoyaltyPoints(
  memberPhone: string,
  bookings: Pick<BookingRecord, "customerWhatsapp" | "status" | "totalAmount">[]
): MemberLoyaltySummary {
  const targetPhone = canonicalPhone(memberPhone);
  if (!targetPhone) {
    return { points: 0, paidSessions: 0, totalSpent: 0 };
  }

  let paidSessions = 0;
  let totalSpent = 0;
  for (const booking of bookings) {
    if (booking.status !== "PAID") continue;
    if (canonicalPhone(booking.customerWhatsapp) !== targetPhone) continue;
    paidSessions += 1;
    totalSpent += Math.max(0, booking.totalAmount);
  }

  return {
    points: Math.floor(totalSpent / 10000),
    paidSessions,
    totalSpent,
  };
}

export const FALLBACK_STUDIO_BRANCHES: StudioBranch[] = [
  {
    id: "11111111-1111-4111-8111-000000000001",
    code: "KMB-01",
    name: "Studio Foto Kalumbang",
    city: "Kalumbang",
    address:
      "Studio Foto Kalumbang (Studio Self Foto & Studio Photobox dalam 1 Bangunan)",
    hours: "09:00 - 21:00 WIB",
    whatsappNumber: "6281200010001",
    whatsappDisplay: formatWhatsappDisplay("6281200010001"),
    isActive: true,
    rooms: [
      enrichStudioRoom({
        id: "22222222-2222-4222-8222-000000000001",
        name: "Studio Self Foto - Self Portrait",
        price_per_session: 55000,
      }),
      enrichStudioRoom({
        id: "22222222-2222-4222-8222-000000000002",
        name: "Studio Self Foto - Self Landscape (Rame-Rame)",
        price_per_session: 160000,
      }),
      enrichStudioRoom({
        id: "22222222-2222-4222-8222-000000000003",
        name: "Studio Photobox (Include 1x Cetak 4R)",
        price_per_session: 30000,
      }),
    ],
  },
];
