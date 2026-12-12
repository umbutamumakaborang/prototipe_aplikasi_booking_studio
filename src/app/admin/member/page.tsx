"use client";

import { ChevronDown, ExternalLink, Pencil, Plus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  type BookingRecord,
  calculateMemberLoyaltyPoints,
  formatRupiah,
  getMemberInitials,
  type MemberRecord,
  sanitizePhone,
} from "@/lib/studio-data";
import {
  createMemberInDb,
  deleteMemberInDb,
  fetchBookings,
  fetchMembers,
  updateMemberInDb,
} from "@/lib/studio-db";

function formatLoyaltyDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function AdminMemberLoyaltyPage() {
  const [members, setMembers] = useState<MemberRecord[] | null>(null);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [search, setSearch] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [mutating, setMutating] = useState<boolean>(false);

  // Dropdown ACTION state
  const [openActionId, setOpenActionId] = useState<string | null>(null);
  const tableBodyRef = useRef<HTMLTableSectionElement>(null);

  // Add / Edit Modal state
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState<string>("");
  const [phoneInput, setPhoneInput] = useState<string>("");
  const [emailInput, setEmailInput] = useState<string>("");
  const [formError, setFormError] = useState<string | null>(null);
  const closeModalRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [rows, bookingRows] = await Promise.all([
          fetchMembers(),
          fetchBookings().catch(() => [] as BookingRecord[]),
        ]);
        if (!cancelled) {
          setMembers(rows);
          setBookings(bookingRows);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : "Gagal memuat daftar member loyalty dari Supabase."
          );
          setMembers([]);
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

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
    if (!modalOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setModalOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    const timer = window.setTimeout(() => closeModalRef.current?.focus(), 30);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.clearTimeout(timer);
    };
  }, [modalOpen]);

  function openAddMemberModal() {
    setEditingMemberId(null);
    setNameInput("");
    setPhoneInput("");
    setEmailInput("");
    setFormError(null);
    setModalOpen(true);
  }

  function openEditMemberModal(target: MemberRecord) {
    setOpenActionId(null);
    setEditingMemberId(target.id);
    setNameInput(target.name);
    setPhoneInput(target.whatsapp);
    setEmailInput(target.email);
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSaveMember(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!nameInput.trim()) {
      setFormError("Nama lengkap member wajib diisi.");
      return;
    }
    const digits = sanitizePhone(phoneInput);
    if (digits.length < 9 || digits.length > 15) {
      setFormError("Masukkan nomor HP aktif (9-15 digit angka).");
      return;
    }
    if (!emailInput.trim() || !emailInput.includes("@")) {
      setFormError(
        "Masukkan alamat email yang valid (contoh: nama@domain.com)."
      );
      return;
    }

    setMutating(true);
    try {
      if (editingMemberId) {
        const updated = await updateMemberInDb(editingMemberId, {
          name: nameInput,
          phone: phoneInput,
          email: emailInput,
        });
        setMembers((prev) =>
          (prev ?? []).map((m) => (m.id === updated.id ? updated : m))
        );
        setModalOpen(false);
        setStatusMsg(`Data member ${updated.name} berhasil diperbarui.`);
        return;
      }

      const created = await createMemberInDb({
        name: nameInput,
        phone: phoneInput,
        email: emailInput,
      });
      setMembers((prev) => [created, ...(prev ?? [])]);
      setModalOpen(false);
      setStatusMsg(
        `Member loyalty baru ${created.name} berhasil didaftarkan ke Supabase.`
      );
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan data member ke Supabase."
      );
    } finally {
      setMutating(false);
    }
  }

  async function handleRemoveMember(target: MemberRecord) {
    setOpenActionId(null);
    setErrorMsg(null);
    setMutating(true);
    try {
      await deleteMemberInDb(target.id);
      setMembers((prev) => (prev ?? []).filter((m) => m.id !== target.id));
      setStatusMsg(`Keanggotaan ${target.name} telah dihapus.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal menghapus member loyalty."
      );
    } finally {
      setMutating(false);
    }
  }

  const filtered = (members ?? []).filter((m) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      m.name.toLowerCase().includes(q) ||
      m.whatsapp.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q) ||
      m.id.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div>
          <p className="font-mono text-xs font-medium text-[var(--accent-text)]">
            INVENTORY / MEMBER - LOYALTY PROGRAM
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
            Member Loyalty Program
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Direktori pelanggan terdaftar, informasi kontak member, dan tanggal
            bergabung langsung dari tabel members Supabase.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddMemberModal}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>+ Tambah Member Loyalty</span>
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

      {statusMsg && (
        <div
          role="status"
          className="rounded-lg border border-[var(--status-paid-fg)] bg-[var(--status-paid-bg)] px-4 py-3 text-sm font-medium text-[var(--status-paid-fg)]"
        >
          {statusMsg}
        </div>
      )}

      {/* Search Member Bar */}
      <div className="liquid-glass-card rounded-2xl border p-4">
        <label
          htmlFor="loyalty-member-search"
          className="block text-xs font-semibold text-[var(--text-primary)]"
        >
          Cari Member Loyalty (Nama, Nomor HP, Email, atau ID Member)
        </label>
        <input
          id="loyalty-member-search"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Ketik nama member, nomor 0812..., atau alamat email"
          className="mt-1.5 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3.5 py-2 text-sm"
        />
      </div>

      {/* Member Table */}
      {members === null ? (
        <div
          role="status"
          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-sm text-[var(--text-secondary)]"
        >
          Memuat daftar member loyalty dari Supabase...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
          <p className="text-lg font-semibold tracking-tight">
            Member tidak ditemukan
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Tidak ada anggota loyalty yang cocok dengan kata kunci pencarian
            tersebut.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2.5">
            {search.trim() && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="inline-flex min-h-[44px] items-center rounded-md border border-[var(--border-control)] px-4 py-2 text-sm font-semibold hover:bg-[var(--bg-subtle)]"
              >
                Tampilkan Semua Member
              </button>
            )}
            <button
              type="button"
              onClick={openAddMemberModal}
              className="inline-flex min-h-[44px] items-center rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
            >
              + Tambah Member Loyalty
            </button>
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] pb-28">
          <table className="w-full min-w-[880px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold">
                <th scope="col" className="px-4 py-3.5">
                  NAMA MEMBER
                </th>
                <th scope="col" className="px-4 py-3.5">
                  MEMBER INFO
                </th>
                <th scope="col" className="px-4 py-3.5">
                  POIN LOYALTY
                </th>
                <th scope="col" className="px-4 py-3.5">
                  TGL DAFTAR LOYALTY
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
              {filtered.map((member) => {
                const menuOpen = openActionId === member.id;
                const initials = getMemberInitials(member.name);
                const loyalty = calculateMemberLoyaltyPoints(
                  member.whatsapp,
                  bookings
                );
                return (
                  <tr
                    key={member.id}
                    className="align-top transition-colors hover:bg-[var(--bg-page)]"
                  >
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <span
                          aria-hidden="true"
                          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border-control)] bg-[var(--bg-subtle)] font-mono text-xs font-semibold text-[var(--accent-text)]"
                        >
                          {initials}
                        </span>
                        <div>
                          <p className="font-semibold">{member.name}</p>
                          <p className="mt-0.5 font-mono text-xs text-[var(--text-secondary)]">
                            ID: {member.id.slice(0, 8).toUpperCase()}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-4">
                      <p className="font-mono text-xs font-semibold">
                        {member.whatsapp}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                        {member.email}
                      </p>
                    </td>

                    <td className="px-4 py-4">
                      <span className="inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--accent-soft)] px-2.5 py-1 font-mono text-xs font-semibold text-[var(--accent-text)]">
                        {loyalty.points} Poin
                      </span>
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">
                        {loyalty.paidSessions} sesi lunas (
                        {formatRupiah(loyalty.totalSpent)})
                      </p>
                    </td>

                    <td className="px-4 py-4">
                      <p className="font-mono text-xs font-semibold">
                        {formatLoyaltyDate(member.registeredAt)}
                      </p>
                    </td>

                    <td className="relative px-4 py-4 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenActionId((curr) =>
                            curr === member.id ? null : member.id
                          )
                        }
                        aria-haspopup="menu"
                        aria-expanded={menuOpen}
                        aria-label={`Menu aksi member ${member.name}`}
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
                          aria-label={`Aksi loyalty ${member.name}`}
                          className="absolute right-4 top-14 z-30 w-56 rounded-lg border border-[var(--border-control)] bg-[var(--bg-surface)] p-1.5 text-left shadow-lg"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => openEditMemberModal(member)}
                            className="flex min-h-[44px] w-full items-center gap-2.5 rounded-md px-3 py-2 text-xs font-semibold hover:bg-[var(--bg-subtle)]"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                            <span>Edit Info Member</span>
                          </button>

                          <Link
                            role="menuitem"
                            href="/admin/booking"
                            onClick={() => setOpenActionId(null)}
                            className="flex min-h-[44px] w-full items-center gap-2.5 rounded-md px-3 py-2 text-xs font-medium hover:bg-[var(--bg-subtle)]"
                          >
                            <ExternalLink
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                            <span>Lihat Booking List</span>
                          </Link>

                          <button
                            type="button"
                            role="menuitem"
                            disabled={mutating}
                            onClick={() => {
                              void handleRemoveMember(member);
                            }}
                            className="flex min-h-[44px] w-full items-center gap-2.5 rounded-md px-3 py-2 text-xs font-semibold text-[var(--status-error-fg)] hover:bg-[var(--bg-subtle)] disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                            <span>Hapus Member</span>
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

      {/* Modal "+ Tambah Member Loyalty" / Edit Member */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="member-loyalty-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setModalOpen(false)}
            aria-hidden="true"
          />
          <div className="liquid-glass-modal relative z-10 max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border p-5">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3.5">
              <div>
                <p className="font-mono text-xs font-semibold text-[var(--accent-text)]">
                  LOYALTY PROGRAM
                </p>
                <h2
                  id="member-loyalty-modal-title"
                  className="text-lg font-semibold tracking-tight"
                >
                  {editingMemberId
                    ? "Edit Info Member"
                    : "Tambah Member Loyalty Baru"}
                </h2>
              </div>

              <button
                ref={closeModalRef}
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup formulir member loyalty"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveMember} className="mt-4 space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="rounded-md border border-[var(--status-error-fg)] bg-[var(--status-error-bg)] p-3 text-xs font-semibold text-[var(--status-error-fg)]"
                >
                  {formError}
                </div>
              )}

              <div>
                <label
                  htmlFor="loyalty-name-input"
                  className="block text-xs font-semibold"
                >
                  Nama Lengkap Member
                </label>
                <input
                  id="loyalty-name-input"
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Ketik nama lengkap pelanggan"
                  className="mt-1.5 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="loyalty-phone-input"
                  className="block text-xs font-semibold"
                >
                  Nomor HP / WhatsApp
                </label>
                <input
                  id="loyalty-phone-input"
                  type="tel"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="Contoh: 0812xxxxxxxx"
                  className="mt-1.5 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 font-mono text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="loyalty-email-input"
                  className="block text-xs font-semibold"
                >
                  Alamat Email
                </label>
                <input
                  id="loyalty-email-input"
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="nama@domain.com"
                  className="mt-1.5 min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2.5 border-t border-[var(--border-subtle)] pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="inline-flex min-h-[44px] items-center rounded-md border border-[var(--border-control)] bg-[var(--bg-page)] px-4 py-2 text-sm font-semibold hover:bg-[var(--bg-subtle)]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={mutating}
                  className="inline-flex min-h-[44px] items-center rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  {mutating
                    ? "Menyimpan..."
                    : editingMemberId
                      ? "Simpan Perubahan"
                      : "Simpan Member Baru"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
