import assert from "node:assert/strict";
import {
  calculateMemberLoyaltyPoints,
  calculateOrderPricing,
  calculateRescheduleBilling,
  canonicalPhone,
  enrichStudioRoom,
  FALLBACK_STUDIO_BRANCHES,
  filterOtsEntries,
  getMemberInitials,
  getSharedPhysicalStudioIds,
  normalizeTimeSlot,
  type OtsEntry,
  sanitizePhone,
} from "../src/lib/studio-data.ts";
import {
  filterGalleryItems,
  STUDIO_GALLERY_ITEMS,
} from "../src/lib/gallery-data.ts";
import {
  constantTimeEqual,
  createAdminSessionToken,
  sanitizeAdminNextPath,
  verifyAdminSessionToken,
} from "../src/lib/admin-auth.ts";

const selfRoom = enrichStudioRoom({
  id: "22222222-2222-4222-8222-000000000001",
  name: "Ruang Self-Portrait",
  price_per_session: 85000,
});
const groupRoom = enrichStudioRoom({
  id: "22222222-2222-4222-8222-000000000002",
  name: "Ruang Group & Keluarga",
  price_per_session: 175000,
});

// 1. Base pricing
const p1 = calculateOrderPricing({
  room: selfRoom,
  participants: 2,
  backgroundId: "bg-cream",
  propIds: [],
  softFileType: "free",
});
assert.equal(p1.totalAmount, 85000);

// 2. Extra participants + add-ons + HEMAT20 cap
const p2 = calculateOrderPricing({
  room: groupRoom,
  participants: 7,
  backgroundId: "bg-terracotta",
  propIds: ["prop-stool", "prop-bouquet"],
  softFileType: "paid",
  voucherCode: "hemat20",
});
assert.equal(p2.subtotal, 300000);
assert.equal(p2.discountAmount, 40000);
assert.equal(p2.totalAmount, 260000);

// 3. Reschedule billing No Bill vs HAS BILL
const rNoBill = calculateRescheduleBilling({
  currentBooking: { basePrice: 85000, extraPaxTotal: 0, participants: 2 },
  targetRoom: selfRoom,
  adminFee: 0,
});
assert.equal(rNoBill.hasBill, false);

const rHasBill = calculateRescheduleBilling({
  currentBooking: { basePrice: 85000, extraPaxTotal: 0, participants: 2 },
  targetRoom: groupRoom,
  adminFee: 15000,
});
assert.equal(rHasBill.hasBill, true);
assert.equal(rHasBill.additionalAmount, 105000);

// 4. OTS date-range & branch filtering
const sampleOts: OtsEntry[] = [
  {
    id: "ots-1",
    reffInvoice: "INV/OTS-IN/20261212/01",
    type: "INCOME",
    customer: "Walk-in 01",
    date: "2026-12-12",
    time: "10:35",
    branchId: "branch-yog",
    branchName: "Rana Studio Malioboro",
    method: "QRIS",
    amount: 40000,
  },
  {
    id: "ots-2",
    reffInvoice: "INV/OTS-IN/20261210/02",
    type: "INCOME",
    customer: "Walk-in 02",
    date: "2026-12-10",
    time: "15:10",
    branchId: "branch-jkt",
    branchName: "Rana Studio Kemang",
    method: "Tunai",
    amount: 85000,
  },
];

assert.equal(
  filterOtsEntries(sampleOts, {
    branchId: "ALL",
    startDate: "2026-12-12",
    endDate: "2026-12-12",
  }).length,
  1
);
assert.equal(
  filterOtsEntries(sampleOts, {
    branchId: "branch-yog",
    startDate: "2026-12-01",
    endDate: "2026-12-31",
  }).length,
  1
);

// 5. Pure helpers: initials, Postgres time normalization, phone sanitization
assert.equal(getMemberInitials("[SIMULASI] Anggota Studio 01"), "AS");
assert.equal(getMemberInitials("Pelanggan Uji"), "PU");
assert.equal(normalizeTimeSlot("10:00:00"), "10:00");
assert.equal(sanitizePhone("+62 812-0001-0001"), "6281200010001");

// 6. Admin session token & path sanitization
assert.equal(constantTimeEqual("rahasia-123", "rahasia-123"), true);
assert.equal(constantTimeEqual("rahasia-123", "rahasia-124"), false);
assert.equal(constantTimeEqual("short", "longer-string"), false);

const testSecret = "prototype-secret-test-key";
const validToken = await createAdminSessionToken(testSecret, 60);
assert.equal(await verifyAdminSessionToken(validToken, testSecret), true);
assert.equal(await verifyAdminSessionToken(validToken, "wrong-secret"), false);
assert.equal(
  await verifyAdminSessionToken(`${validToken}tampered`, testSecret),
  false
);
const expiredToken = await createAdminSessionToken(testSecret, -10);
assert.equal(await verifyAdminSessionToken(expiredToken, testSecret), false);

assert.equal(sanitizeAdminNextPath(null), "/admin");
assert.equal(sanitizeAdminNextPath("/admin"), "/admin");
assert.equal(sanitizeAdminNextPath("/admin/booking?status=PAID"), "/admin/booking?status=PAID");
assert.equal(sanitizeAdminNextPath("/admin/login?next=/admin/kasir"), "/admin");
assert.equal(sanitizeAdminNextPath("//evil.example/admin"), "/admin");
assert.equal(sanitizeAdminNextPath("https://evil.example"), "/admin");

// 7. Member loyalty points & canonical phone matching
assert.equal(canonicalPhone("+62 812-9000-1101"), "081290001101");
assert.equal(canonicalPhone("081290001101"), "081290001101");

const loyaltySummary = calculateMemberLoyaltyPoints("081290001101", [
  { customerWhatsapp: "+62 812-9000-1101", status: "PAID", totalAmount: 130000 },
  { customerWhatsapp: "081290001101", status: "PAID", totalAmount: 85000 },
  { customerWhatsapp: "081290001101", status: "UNPAID", totalAmount: 290000 },
  { customerWhatsapp: "081299999999", status: "PAID", totalAmount: 200000 },
]);
assert.equal(loyaltySummary.paidSessions, 2);
assert.equal(loyaltySummary.totalSpent, 215000);
assert.equal(loyaltySummary.points, 21);

const emptyLoyalty = calculateMemberLoyaltyPoints("", [
  { customerWhatsapp: "081290001101", status: "PAID", totalAmount: 100000 },
]);
assert.equal(emptyLoyalty.points, 0);

// 8. Studio Foto Kalumbang fallback & shared physical studio slot check
assert.equal(FALLBACK_STUDIO_BRANCHES.length, 1);
const kalumbang = FALLBACK_STUDIO_BRANCHES[0];
assert.equal(kalumbang.name, "Studio Foto Kalumbang");
assert.equal(kalumbang.isActive, true);
assert.equal(kalumbang.rooms.length, 3);
assert.equal(kalumbang.rooms[0].basePrice, 55000);
assert.equal(kalumbang.rooms[0].durationMinutes, 15);
assert.equal(kalumbang.rooms[1].basePrice, 160000);
assert.equal(kalumbang.rooms[1].durationMinutes, 25);
assert.equal(kalumbang.rooms[2].basePrice, 30000);

const portraitShared = getSharedPhysicalStudioIds(
  kalumbang.rooms[0],
  kalumbang.rooms
);
assert.deepEqual(portraitShared, [
  kalumbang.rooms[0].id,
  kalumbang.rooms[1].id,
]);

const landscapeShared = getSharedPhysicalStudioIds(
  kalumbang.rooms[1],
  kalumbang.rooms
);
assert.deepEqual(landscapeShared, [
  kalumbang.rooms[0].id,
  kalumbang.rooms[1].id,
]);

const photoboxOnly = getSharedPhysicalStudioIds(
  kalumbang.rooms[2],
  kalumbang.rooms
);
assert.deepEqual(photoboxOnly, [kalumbang.rooms[2].id]);

// 9. Gallery catalog & multi-tag filter
assert.equal(STUDIO_GALLERY_ITEMS.length, 12);
assert.equal(filterGalleryItems(STUDIO_GALLERY_ITEMS, "All").length, 12);
assert.equal(filterGalleryItems(STUDIO_GALLERY_ITEMS, "Self Portrait").length >= 2, true);
assert.equal(filterGalleryItems(STUDIO_GALLERY_ITEMS, "Self Landscape").length >= 2, true);
assert.equal(filterGalleryItems(STUDIO_GALLERY_ITEMS, "Photobox 4R").length >= 2, true);
assert.equal(filterGalleryItems(STUDIO_GALLERY_ITEMS, "Expresso").length >= 2, true);
assert.equal(filterGalleryItems(STUDIO_GALLERY_ITEMS, "Midnight Blue").length >= 2, true);

console.log(
  "Studio logic self-check (pricing, reschedule, OTS filter, admin auth, loyalty, Kalumbang, gallery): OK"
);
