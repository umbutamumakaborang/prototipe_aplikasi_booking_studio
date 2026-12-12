import Link from "next/link";
import { PublicNavbar } from "@/components/public/PublicNavbar";

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="liquid-ambient-bg flex min-h-screen flex-col text-[var(--text-primary)]">
      <PublicNavbar />

      <main id="public-main-content" className="flex-1">
        {children}
      </main>

      <footer className="liquid-glass-nav border-t">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center">
          <div>
            <p className="text-base font-bold tracking-tight">
              Studio Foto Kalumbang
            </p>
            <p className="mt-1 max-w-xl text-xs leading-relaxed text-[var(--text-secondary)]">
              2 studio dalam 1 bangunan: Studio Self Foto (Portrait & Landscape)
              dan Studio Photobox (include 1x cetak 4R) dengan reservasi
              jadwal real-time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/gallery"
              className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--border-control)] bg-[var(--bg-surface)]/85 px-4 py-2 text-xs font-semibold hover:bg-[var(--bg-subtle)]"
            >
              Galeri Foto
            </Link>
            <Link
              href="/booking"
              className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--border-control)] bg-[var(--bg-surface)]/85 px-4 py-2 text-xs font-semibold hover:bg-[var(--bg-subtle)]"
            >
              Reservasi Sesi
            </Link>
            <Link
              href="/booking/checkout"
              className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--border-control)] bg-[var(--bg-surface)]/85 px-4 py-2 text-xs font-semibold hover:bg-[var(--bg-subtle)]"
            >
              Cek Pembayaran
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
