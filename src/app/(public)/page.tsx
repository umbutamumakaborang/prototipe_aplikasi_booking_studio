"use client";

import { ChevronDown, Clock, MapPin, MessageCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  buildWhatsappUrl,
  formatRupiah,
  type StudioBranch,
  type StudioRoom,
} from "@/lib/studio-data";
import { fetchBranchesWithStudios } from "@/lib/studio-db";

function findPackageByKeyword(
  rooms: StudioRoom[],
  keyword: string
): StudioRoom | undefined {
  return rooms.find((r) => r.name.toLowerCase().includes(keyword));
}

export default function PublicHomePage() {
  const router = useRouter();
  const [branches, setBranches] = useState<StudioBranch[] | null>(null);
  const [selectedRoomId, setSelectedRoomId] = useState<string>("");

  // Contact Us state
  const [contactName, setContactName] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSuccess, setContactSuccess] = useState<string | null>(null);

  // Kemitraan state
  const [partnerName, setPartnerName] = useState("");
  const [partnerCity, setPartnerCity] = useState("");
  const [partnerWhatsapp, setPartnerWhatsapp] = useState("");
  const [partnerError, setPartnerError] = useState<string | null>(null);
  const [partnerSuccess, setPartnerSuccess] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const list = await fetchBranchesWithStudios(true);
      if (cancelled) return;
      setBranches(list);
      const firstRoom = list[0]?.rooms[0];
      if (firstRoom) {
        setSelectedRoomId(firstRoom.id);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const primaryBranch = branches?.[0] ?? null;
  const rooms = primaryBranch?.rooms ?? [];
  const portraitRoom = findPackageByKeyword(rooms, "portrait") ?? rooms[0];
  const landscapeRoom =
    findPackageByKeyword(rooms, "landscape") ??
    findPackageByKeyword(rooms, "lanscape") ??
    rooms[1];
  const photoboxRoom = findPackageByKeyword(rooms, "photobox") ?? rooms[2];

  function handleQuickBooking(e: React.FormEvent) {
    e.preventDefault();
    const targetRoom = selectedRoomId || rooms[0]?.id;
    if (!targetRoom) {
      router.push("/booking");
      return;
    }
    router.push(`/booking?room=${encodeURIComponent(targetRoom)}`);
  }

  function handleContactSubmit(e: React.FormEvent) {
    e.preventDefault();
    setContactError(null);
    setContactSuccess(null);
    if (!contactName.trim() || !contactMessage.trim()) {
      setContactError("Nama lengkap dan pesan wajib diisi.");
      return;
    }
    setContactSuccess(
      "Pesan untuk Studio Foto Kalumbang terkirim. Tim kami akan segera menghubungi Anda."
    );
    setContactName("");
    setContactMessage("");
  }

  function handlePartnerSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPartnerError(null);
    setPartnerSuccess(null);
    if (
      !partnerName.trim() ||
      !partnerCity.trim() ||
      partnerWhatsapp.trim().length < 9
    ) {
      setPartnerError("Lengkapi nama, kota tujuan, dan nomor WhatsApp aktif.");
      return;
    }
    setPartnerSuccess(
      `Permintaan kemitraan kota ${partnerCity} atas nama ${partnerName} telah diterima.`
    );
    setPartnerName("");
    setPartnerCity("");
    setPartnerWhatsapp("");
  }

  return (
    <div>
      {/* Hero Section */}
      <section id="home" className="px-4 py-24 sm:px-6 sm:py-32 lg:py-36">
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="text-4xl font-bold tracking-tight text-[var(--text-primary)] sm:text-5xl lg:text-6xl">
            Abadikan Momen Terbaikmu.
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
            Studio Self Foto dan Studio Photobox dalam satu lokasi yang nyaman.
          </p>

          <form
            onSubmit={handleQuickBooking}
            className="liquid-glass-card mx-auto mt-10 flex w-full max-w-2xl flex-col gap-2 overflow-hidden rounded-3xl border p-2 sm:flex-row sm:items-center sm:rounded-full"
          >
            <label htmlFor="hero-quick-package" className="sr-only">
              Pilih Paket Studio
            </label>
            <div className="relative min-w-0 flex-1">
              <select
                id="hero-quick-package"
                value={selectedRoomId}
                disabled={rooms.length === 0}
                onChange={(e) => setSelectedRoomId(e.target.value)}
                className="min-h-[48px] w-full min-w-0 appearance-none truncate rounded-2xl bg-transparent py-2.5 pl-4 pr-10 text-sm font-medium text-[var(--text-primary)] focus:outline-none disabled:opacity-60 sm:rounded-full sm:pl-5"
              >
                {rooms.length === 0 ? (
                  <option value="">Memuat paket studio...</option>
                ) : (
                  rooms.map((room) => (
                    <option
                      key={room.id}
                      value={room.id}
                      className="bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    >
                      {room.name} ({formatRupiah(room.basePrice)})
                    </option>
                  ))
                )}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]"
                aria-hidden="true"
              />
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[48px] shrink-0 items-center justify-center whitespace-nowrap rounded-2xl bg-[var(--accent)] px-6 py-3 text-sm font-semibold text-[var(--accent-fg)] shadow-sm transition-colors hover:bg-[var(--accent-hover)] sm:rounded-full sm:px-7"
            >
              Reservasi Sesi
            </button>
          </form>
        </div>
      </section>

      {/* 2 Studio dalam 1 Bangunan */}
      <section id="gallery" className="px-4 py-20 sm:px-6 sm:py-24">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-xl text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              2 Studio dalam 1 Bangunan
            </h2>
            <p className="mt-3 text-base text-[var(--text-secondary)]">
              Pilih Studio Self Foto untuk sesi bebas take foto atau Studio
              Photobox untuk cetak instan 4R.
            </p>
          </div>

          <div className="mt-12 grid gap-6 lg:grid-cols-2">
            {/* Studio 1: Self Foto (Portrait & Landscape) */}
            <article className="liquid-glass-card flex flex-col justify-between rounded-3xl border p-6 sm:p-8">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-[var(--accent-soft)] px-3.5 py-1 font-mono text-xs font-semibold text-[var(--accent-text)]">
                    STUDIO 01 · SELF FOTO
                  </span>
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    Portrait & Landscape
                  </span>
                </div>

                <h3 className="mt-4 text-2xl font-bold tracking-tight">
                  Studio Self Foto
                </h3>
                <p className="mt-2 text-sm text-[var(--text-secondary)]">
                  Tersedia mode Portrait maupun Landscape untuk foto rame-rame
                  dengan remote shutter nirkabel.
                </p>

                <div className="mt-6 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 p-4">
                    <div>
                      <p className="text-sm font-semibold">Self Portrait</p>
                      <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                        15 Menit · Bebas take foto
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-bold text-[var(--accent-text)]">
                        {formatRupiah(portraitRoom?.basePrice ?? 55000)}
                      </span>
                      <Link
                        href={
                          portraitRoom
                            ? `/booking?room=${encodeURIComponent(portraitRoom.id)}`
                            : "/booking"
                        }
                        className="inline-flex min-h-[44px] items-center rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)]"
                      >
                        Pilih Portrait
                      </Link>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 p-4">
                    <div>
                      <p className="text-sm font-semibold">
                        Self Landscape (Rame-Rame)
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                        25 Menit · Take foto sepuasnya
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-bold text-[var(--accent-text)]">
                        {formatRupiah(landscapeRoom?.basePrice ?? 160000)}
                      </span>
                      <Link
                        href={
                          landscapeRoom
                            ? `/booking?room=${encodeURIComponent(landscapeRoom.id)}`
                            : "/booking"
                        }
                        className="inline-flex min-h-[44px] items-center rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)]"
                      >
                        Pilih Landscape
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </article>

            {/* Studio 2: Photobox */}
            <article className="liquid-glass-card flex flex-col justify-between rounded-3xl border p-6 sm:p-8">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-[var(--accent-soft)] px-3.5 py-1 font-mono text-xs font-semibold text-[var(--accent-text)]">
                    STUDIO 02 · PHOTOBOX
                  </span>
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    Cetak Langsung 4R
                  </span>
                </div>

                <h3 className="mt-4 text-2xl font-bold tracking-tight">
                  Studio Photobox
                </h3>
                <p className="mt-2 text-sm text-[var(--text-secondary)]">
                  Bilik photobox cepat dan seru bersama sahabat, langsung bawa
                  pulang hasil cetak fisik ukuran 4R.
                </p>

                <div className="mt-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 p-5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-base font-semibold">
                      Paket Photobox 4R
                    </span>
                    <span className="font-mono text-xl font-bold text-[var(--accent-text)]">
                      {formatRupiah(photoboxRoom?.basePrice ?? 30000)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                    Include 1x cetak foto di ukuran 4R per sesi.
                  </p>
                </div>
              </div>

              <Link
                href={
                  photoboxRoom
                    ? `/booking?room=${encodeURIComponent(photoboxRoom.id)}`
                    : "/booking"
                }
                className="mt-6 inline-flex min-h-[46px] items-center justify-center rounded-full bg-[var(--accent)] px-6 py-2.5 text-sm font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)]"
              >
                Reservasi Photobox
              </Link>
            </article>
          </div>

          <div className="mt-8 text-center">
            <Link
              href="/gallery"
              className="liquid-glass-pill inline-flex min-h-[44px] items-center justify-center rounded-full border px-6 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              Lihat Galeri Hasil Foto
            </Link>
          </div>
        </div>
      </section>

      {/* Lokasi Studio */}
      <section id="locations" className="px-4 py-20 sm:px-6 sm:py-24">
        <div className="mx-auto max-w-3xl">
          <div className="text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Studio Kami
            </h2>
            <p className="mt-3 text-base text-[var(--text-secondary)]">
              Studio Self Foto dan Studio Photobox berada dalam satu lokasi.
            </p>
          </div>

          {primaryBranch && (
            <article className="liquid-glass-card mt-10 flex flex-col justify-between gap-6 rounded-3xl border p-6 sm:flex-row sm:items-center sm:p-8">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-text)]">
                  {primaryBranch.city}
                </p>
                <h3 className="text-2xl font-bold tracking-tight">
                  {primaryBranch.name}
                </h3>
                <p className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                  <MapPin
                    className="h-4 w-4 shrink-0 text-[var(--accent-text)]"
                    aria-hidden="true"
                  />
                  <span>{primaryBranch.address}</span>
                </p>
                <p className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                  <Clock
                    className="h-4 w-4 shrink-0 text-[var(--accent-text)]"
                    aria-hidden="true"
                  />
                  <span>Buka setiap hari {primaryBranch.hours}</span>
                </p>
              </div>

              <div className="flex shrink-0 flex-col gap-2.5 sm:w-48">
                <a
                  href={buildWhatsappUrl(primaryBranch)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[var(--wa-bg)] px-5 py-2.5 text-sm font-semibold text-[var(--wa-fg)] transition-colors hover:bg-[var(--wa-hover)]"
                >
                  <MessageCircle
                    className="h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Chat WhatsApp</span>
                </a>

                <Link
                  href="/booking"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[var(--border-control)] bg-[var(--bg-surface)]/80 px-5 py-2.5 text-sm font-semibold transition-colors hover:bg-[var(--bg-subtle)]"
                >
                  Reservasi
                </Link>
              </div>
            </article>
          )}
        </div>
      </section>

      {/* Contact Us */}
      <section id="contact" className="px-4 py-20 sm:px-6 sm:py-24">
        <div className="mx-auto max-w-2xl">
          <div className="text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Contact Us
            </h2>
            <p className="mt-3 text-base text-[var(--text-secondary)]">
              Ada pertanyaan tentang sesi Self Foto atau Photobox? Kirim pesan
              ke tim kami.
            </p>
          </div>

          <form
            onSubmit={handleContactSubmit}
            className="liquid-glass-card mt-10 space-y-4 rounded-3xl border p-6 sm:p-8"
          >
            {contactError && (
              <div
                role="alert"
                className="rounded-xl border border-[var(--status-error-fg)] bg-[var(--status-error-bg)] p-3 text-xs font-semibold text-[var(--status-error-fg)]"
              >
                {contactError}
              </div>
            )}
            {contactSuccess && (
              <div
                role="status"
                className="rounded-xl border border-[var(--status-paid-fg)] bg-[var(--status-paid-bg)] p-3 text-xs font-semibold text-[var(--status-paid-fg)]"
              >
                {contactSuccess}
              </div>
            )}

            <div>
              <label
                htmlFor="contact-name"
                className="block text-xs font-semibold"
              >
                Nama Lengkap
              </label>
              <input
                id="contact-name"
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Nama Anda"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--border-control)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="contact-message"
                className="block text-xs font-semibold"
              >
                Pesan atau Pertanyaan
              </label>
              <textarea
                id="contact-message"
                rows={3}
                value={contactMessage}
                onChange={(e) => setContactMessage(e.target.value)}
                placeholder="Tuliskan kebutuhan sesi foto Anda..."
                className="mt-1.5 w-full rounded-xl border border-[var(--border-control)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-[var(--accent)] px-6 py-2.5 text-sm font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)]"
            >
              Kirim Pesan
            </button>
          </form>
        </div>
      </section>

      {/* Kemitraan */}
      <section id="kemitraan" className="px-4 pb-28 pt-12 sm:px-6 sm:pb-32">
        <div className="mx-auto max-w-2xl">
          <div className="text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Kemitraan Studio
            </h2>
            <p className="mt-3 text-base text-[var(--text-secondary)]">
              Tertarik bekerja sama dengan Studio Foto Kalumbang?
            </p>
          </div>

          <form
            onSubmit={handlePartnerSubmit}
            className="liquid-glass-card mt-10 space-y-4 rounded-3xl border p-6 sm:p-8"
          >
            {partnerError && (
              <div
                role="alert"
                className="rounded-xl border border-[var(--status-error-fg)] bg-[var(--status-error-bg)] p-3 text-xs font-semibold text-[var(--status-error-fg)]"
              >
                {partnerError}
              </div>
            )}
            {partnerSuccess && (
              <div
                role="status"
                className="rounded-xl border border-[var(--status-paid-fg)] bg-[var(--status-paid-bg)] p-3 text-xs font-semibold text-[var(--status-paid-fg)]"
              >
                {partnerSuccess}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="partner-name"
                  className="block text-xs font-semibold"
                >
                  Nama Lengkap
                </label>
                <input
                  id="partner-name"
                  type="text"
                  value={partnerName}
                  onChange={(e) => setPartnerName(e.target.value)}
                  placeholder="Nama Anda"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--border-control)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="partner-city"
                  className="block text-xs font-semibold"
                >
                  Kota Tujuan
                </label>
                <input
                  id="partner-city"
                  type="text"
                  value={partnerCity}
                  onChange={(e) => setPartnerCity(e.target.value)}
                  placeholder="Kota"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--border-control)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="partner-wa"
                  className="block text-xs font-semibold"
                >
                  WhatsApp Aktif
                </label>
                <input
                  id="partner-wa"
                  type="tel"
                  value={partnerWhatsapp}
                  onChange={(e) => setPartnerWhatsapp(e.target.value)}
                  placeholder="0812xxxxxxxx"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--border-control)] bg-[var(--bg-surface)] px-3.5 py-2 font-mono text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full border border-[var(--border-control)] bg-[var(--bg-surface)]/85 px-6 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              Ajukan Kemitraan
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
