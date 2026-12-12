"use client";

import { ChevronLeft, ChevronRight, MessageCircle, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  filterGalleryItems,
  GALLERY_FILTERS,
  type GalleryFilterTag,
  STUDIO_GALLERY_ITEMS,
} from "@/lib/gallery-data";
import {
  buildWhatsappUrl,
  FALLBACK_STUDIO_BRANCHES,
  formatRupiah,
} from "@/lib/studio-data";

export default function StudioGalleryPage() {
  const [selectedFilter, setSelectedFilter] =
    useState<GalleryFilterTag>("All");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  const filteredItems = filterGalleryItems(
    STUDIO_GALLERY_ITEMS,
    selectedFilter
  );

  const activeIndex = selectedId
    ? filteredItems.findIndex((item) => item.id === selectedId)
    : -1;
  const activeItem = activeIndex >= 0 ? filteredItems[activeIndex] : null;

  useEffect(() => {
    if (!activeItem) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setSelectedId(null);
        return;
      }
      if (e.key === "ArrowLeft" && filteredItems.length > 1) {
        const prevIdx =
          (activeIndex - 1 + filteredItems.length) % filteredItems.length;
        setSelectedId(filteredItems[prevIdx].id);
      }
      if (e.key === "ArrowRight" && filteredItems.length > 1) {
        const nextIdx = (activeIndex + 1) % filteredItems.length;
        setSelectedId(filteredItems[nextIdx].id);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    const timer = window.setTimeout(() => closeBtnRef.current?.focus(), 30);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.clearTimeout(timer);
    };
  }, [activeItem, activeIndex, filteredItems]);

  function showPrevious() {
    if (filteredItems.length <= 1 || activeIndex < 0) return;
    const prevIdx =
      (activeIndex - 1 + filteredItems.length) % filteredItems.length;
    setSelectedId(filteredItems[prevIdx].id);
  }

  function showNext() {
    if (filteredItems.length <= 1 || activeIndex < 0) return;
    const nextIdx = (activeIndex + 1) % filteredItems.length;
    setSelectedId(filteredItems[nextIdx].id);
  }

  return (
    <div className="px-4 pb-24 pt-12 sm:px-6 sm:pb-28 sm:pt-16">
      <div className="mx-auto max-w-6xl">
        {/* Centered Header */}
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="text-3xl font-bold tracking-tight text-[var(--accent)] dark:text-[var(--text-primary)] sm:text-4xl lg:text-5xl">
            Gallery Studio Foto Kalumbang
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
            Abadikan cerita terbaikmu dalam setiap bingkai tanpa perlu banyak
            kata.
          </p>
        </div>

        {/* Multi-Row Centered Pill Filters */}
        <div
          role="group"
          aria-label="Filter galeri berdasarkan paket dan latar"
          className="mx-auto mt-8 flex max-w-4xl flex-wrap justify-center gap-2.5"
        >
          {GALLERY_FILTERS.map((tag) => {
            const active = selectedFilter === tag;
            return (
              <button
                key={tag}
                type="button"
                onClick={() => {
                  setSelectedFilter(tag);
                  setSelectedId(null);
                }}
                aria-pressed={active}
                className={`inline-flex min-h-[44px] items-center rounded-xl border px-4 py-2 text-xs font-medium transition-colors sm:text-sm ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent)] font-semibold text-[var(--accent-fg)] shadow-sm"
                    : "liquid-glass-pill text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]/90"
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>

        {/* Pure 4-Column Masonry Photo Wall */}
        <div className="mt-12 columns-1 gap-4 sm:columns-2 md:columns-3 lg:columns-4">
          {filteredItems.map((item) => (
            <div key={item.id} className="mb-4 break-inside-avoid">
              <button
                type="button"
                onClick={() => setSelectedId(item.id)}
                aria-label={`Perbesar ${item.title}`}
                className="group relative block w-full overflow-hidden rounded-2xl bg-[var(--bg-subtle)] shadow-sm transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                <Image
                  src={item.src}
                  alt={item.alt}
                  width={item.width}
                  height={item.height}
                  sizes="(max-width: 640px) 100vw, (max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
                  className="h-auto w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Floating WhatsApp Action Button */}
      <a
        href={buildWhatsappUrl(FALLBACK_STUDIO_BRANCHES[0])}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat WhatsApp Studio Foto Kalumbang"
        title="Chat WhatsApp Studio Foto Kalumbang"
        className="fixed bottom-6 right-6 z-40 inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#25d366] text-white shadow-lg transition-transform hover:scale-105 hover:bg-[#1ebe5d]"
      >
        <MessageCircle className="h-6 w-6" aria-hidden="true" />
      </a>

      {/* Liquid Glass Lightbox Modal */}
      {activeItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gallery-lightbox-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
        >
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setSelectedId(null)}
            aria-hidden="true"
          />

          <div className="liquid-glass-modal relative z-10 flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border p-4 sm:p-6">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3.5">
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--accent-text)]">
                    {activeItem.category}
                  </span>
                  <span className="rounded-full border border-[var(--border-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                    {activeItem.backdrop}
                  </span>
                </div>
                <h2
                  id="gallery-lightbox-title"
                  className="mt-1.5 text-lg font-bold tracking-tight sm:text-xl"
                >
                  {activeItem.title}
                </h2>
              </div>

              <button
                ref={closeBtnRef}
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Tutup pratinjau foto"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[var(--border-control)] bg-[var(--bg-surface)]/90 text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="relative my-4 flex flex-1 items-center justify-center overflow-hidden rounded-2xl bg-[var(--bg-subtle)]/70 p-2">
              <Image
                src={activeItem.src}
                alt={activeItem.alt}
                width={activeItem.width}
                height={activeItem.height}
                className="max-h-[58dvh] w-auto rounded-xl object-contain"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
              <div className="text-xs text-[var(--text-secondary)]">
                <p className="font-semibold text-[var(--text-primary)]">
                  {activeItem.packageLabel} ({formatRupiah(activeItem.price)})
                </p>
                <p className="mt-0.5">{activeItem.durationLabel}</p>
              </div>

              <div className="flex items-center gap-2">
                {filteredItems.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={showPrevious}
                      aria-label="Foto sebelumnya"
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[var(--border-control)] bg-[var(--bg-surface)]/85 hover:bg-[var(--bg-subtle)]"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={showNext}
                      aria-label="Foto berikutnya"
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[var(--border-control)] bg-[var(--bg-surface)]/85 hover:bg-[var(--bg-subtle)]"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </>
                )}

                <Link
                  href={`/booking?room=${encodeURIComponent(activeItem.roomId)}`}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)]"
                >
                  Reservasi Paket Ini
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
