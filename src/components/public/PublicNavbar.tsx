"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";

const PUBLIC_NAV_LINKS = [
  { label: "Home", href: "/#home" },
  { label: "Ruang Studio", href: "/#gallery" },
  { label: "Galeri", href: "/gallery" },
  { label: "Lokasi", href: "/#locations" },
  { label: "Contact", href: "/#contact" },
];

export function PublicNavbar() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-6">
      <a
        href="#public-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[var(--accent)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--accent-fg)]"
      >
        Lewati ke konten utama
      </a>

      <div className="liquid-glass-nav mx-auto flex min-h-[64px] max-w-6xl items-center justify-between gap-3 rounded-2xl border px-4 py-2 sm:px-5 lg:rounded-full">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-full py-1"
          aria-label="Beranda Studio Foto Kalumbang"
        >
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] font-mono text-xs font-semibold text-[var(--accent-fg)] shadow-sm">
            SK
          </span>
          <div>
            <span className="block text-base font-bold tracking-tight text-[var(--text-primary)]">
              Studio Foto Kalumbang
            </span>
            <span className="block text-[11px] font-medium text-[var(--text-secondary)]">
              Self Foto & Photobox
            </span>
          </div>
        </Link>

        <nav
          aria-label="Navigasi utama pelanggan"
          className="hidden items-center gap-1 lg:flex"
        >
          {PUBLIC_NAV_LINKS.map((item) => {
            const isGalleryActive =
              item.href === "/gallery" && pathname === "/gallery";
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isGalleryActive ? "page" : undefined}
                className={`inline-flex min-h-[44px] items-center rounded-full px-3.5 py-2 text-sm font-medium transition-colors ${
                  isGalleryActive
                    ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-text)]"
                    : "text-[var(--text-primary)] hover:bg-[var(--accent-soft)]/70 hover:text-[var(--accent)]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />

          <Link
            href="/#kemitraan"
            className="hidden min-h-[44px] items-center rounded-full border border-[var(--border-control)] bg-[var(--bg-surface)]/80 px-4 py-2 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] sm:inline-flex"
          >
            Kemitraan
          </Link>

          <Link
            href="/booking"
            className="hidden min-h-[44px] items-center rounded-full bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-[var(--accent-fg)] shadow-sm transition-colors hover:bg-[var(--accent-hover)] md:inline-flex"
          >
            Reservasi Sesi
          </Link>

          <button
            ref={triggerRef}
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-controls="public-mobile-nav"
            aria-label={
              menuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"
            }
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--border-control)] bg-[var(--bg-surface)]/85 px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] lg:hidden"
          >
            {menuOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Menu</span>
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          id="public-mobile-nav"
          aria-label="Menu navigasi seluler"
          className="liquid-glass-modal mx-auto mt-2 max-w-6xl rounded-2xl border px-4 py-4 lg:hidden"
        >
          <ul className="space-y-1.5">
            {PUBLIC_NAV_LINKS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-[44px] items-center rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-[var(--accent-soft)]/60"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>

          <div className="mt-4 grid gap-2.5 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-2">
            <Link
              href="/#kemitraan"
              onClick={() => setMenuOpen(false)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[var(--border-control)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-semibold hover:bg-[var(--bg-subtle)]"
            >
              Kemitraan
            </Link>
            <Link
              href="/booking"
              onClick={() => setMenuOpen(false)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
            >
              Reservasi Sesi Foto
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
