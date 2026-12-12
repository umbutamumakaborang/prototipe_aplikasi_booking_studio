"use client";

import { ArrowLeft, Eye, EyeOff, Lock } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { sanitizeAdminNextPath } from "@/lib/admin-auth";

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeAdminNextPath(searchParams.get("next"));

  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ password }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!response.ok || !data.ok) {
        setErrorMessage(
          data.error ?? "Gagal memverifikasi kata sandi admin."
        );
        return;
      }

      router.replace(nextPath);
      router.refresh();
    } catch {
      setErrorMessage(
        "Tidak dapat terhubung ke server login. Silakan coba lagi."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="liquid-ambient-bg min-h-screen px-4 py-8 text-[var(--text-primary)] sm:px-6">
      <div className="mx-auto flex w-full max-w-md items-center justify-between pb-6">
        <Link
          href="/"
          className="liquid-glass-pill inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden={true} />
          <span>Kembali ke Publik</span>
        </Link>
        <ThemeToggle />
      </div>

      <main className="liquid-glass-card mx-auto w-full max-w-md rounded-3xl border p-6 sm:p-8">
        <div className="mb-6 flex items-start gap-3 border-b border-[var(--border-subtle)] pb-5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--accent-soft)] text-[var(--accent-text)]">
            <Lock className="h-5 w-5" aria-hidden={true} />
          </div>
          <div>
            <p className="font-mono text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
              STUDIO FOTO KALUMBANG · PANEL INTERNAL
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              Masuk Admin & POS
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Masukkan kata sandi admin untuk mengakses daftar booking,
              reschedule, kasir outlet, dan laporan.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMessage && (
            <div
              role="alert"
              className="rounded-md border border-[var(--status-error-fg)]/30 bg-[var(--status-error-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--status-error-fg)]"
            >
              {errorMessage}
            </div>
          )}

          <div>
            <label
              htmlFor="admin-password"
              className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]"
            >
              Kata Sandi Admin
            </label>
            <div className="relative flex items-center">
              <input
                id="admin-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Masukkan ADMIN_PASSWORD"
                className="min-h-[44px] w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-surface)] py-2.5 pl-3.5 pr-12 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={
                  showPassword
                    ? "Sembunyikan kata sandi"
                    : "Tampilkan kata sandi"
                }
                aria-pressed={showPassword}
                className="absolute right-0.5 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden={true} />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden={true} />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex min-h-[44px] w-full items-center justify-center rounded-md bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Memverifikasi..." : "Masuk ke Dashboard Admin"}
          </button>
        </form>

        <div className="mt-6 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 text-xs text-[var(--text-secondary)]">
          <p className="font-mono font-medium uppercase tracking-wide text-[var(--text-primary)]">
            Catatan Pengujian Prototipe
          </p>
          <p className="mt-1 leading-relaxed">
            Kredensial admin diverifikasi terhadap variabel server{" "}
            <code className="rounded bg-[var(--bg-surface)] px-1 py-0.5 font-mono text-[var(--text-primary)]">
              ADMIN_PASSWORD
            </code>
            . Pastikan variabel tersebut diisi pada{" "}
            <code className="rounded bg-[var(--bg-surface)] px-1 py-0.5 font-mono text-[var(--text-primary)]">
              .env.local
            </code>{" "}
            atau Environment Variables di Vercel.
          </p>
        </div>
      </main>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[var(--bg-page)] p-6 text-sm text-[var(--text-secondary)]">
          Memuat halaman masuk admin...
        </div>
      }
    >
      <AdminLoginForm />
    </Suspense>
  );
}
