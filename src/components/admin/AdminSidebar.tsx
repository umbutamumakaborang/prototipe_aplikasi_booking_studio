"use client";

import {
  ArrowDownCircle,
  ArrowLeft,
  ArrowUpCircle,
  Award,
  CalendarCheck,
  CalendarClock,
  Calculator,
  LayoutGrid,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Store,
  Wallet,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}

interface NavGroup {
  groupTitle: string;
  items: NavItem[];
}

export const ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    groupTitle: "Transaction",
    items: [
      {
        label: "Booking",
        href: "/admin/booking",
        icon: CalendarCheck,
      },
      {
        label: "Transaction Reschedule",
        href: "/admin/reschedule",
        icon: CalendarClock,
      },
    ],
  },
  {
    groupTitle: "Reports",
    items: [
      {
        label: "Kas Kasir",
        href: "/admin/reports/kas-kasir",
        icon: Wallet,
      },
      {
        label: "Tutup Kasir",
        href: "/admin/reports/tutup-kasir",
        icon: Calculator,
      },
      {
        label: "Pendapatan OTS",
        href: "/admin/reports/pendapatan-ots",
        icon: ArrowUpCircle,
      },
      {
        label: "Pengeluaran OTS",
        href: "/admin/reports/pengeluaran-ots",
        icon: ArrowDownCircle,
      },
    ],
  },
  {
    groupTitle: "POS SYSTEM",
    items: [
      {
        label: "Kasir",
        href: "/admin/kasir",
        icon: Store,
      },
    ],
  },
  {
    groupTitle: "INVENTORY",
    items: [
      {
        label: "Member - Loyalty",
        href: "/admin/member",
        icon: Award,
      },
    ],
  },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerPath, setMobileDrawerPath] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const mobileTriggerRef = useRef<HTMLButtonElement>(null);

  const mobileOpen = mobileDrawerPath === pathname;

  useEffect(() => {
    if (!mobileOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMobileDrawerPath(null);
        mobileTriggerRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  if (pathname === "/admin/login") {
    return <>{children}</>;
  }

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch("/api/admin/logout", { method: "POST" });
    } finally {
      router.replace("/admin/login");
      router.refresh();
      setLoggingOut(false);
    }
  }

  function isActive(href: string) {
    if (href === "/admin") return pathname === "/admin";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  function renderSidebarContent(isMobileDrawer: boolean) {
    const isRailCollapsed = !isMobileDrawer && collapsed;

    return (
      <div className="flex h-full flex-col bg-[#0f172a] text-[#e2e8f0]">
        <div className="flex min-h-[64px] items-center justify-between border-b border-white/10 px-4 py-3">
          <Link
            href="/admin"
            className="flex items-center gap-2.5 rounded-xl py-1 text-left focus-visible:outline-[#38bdf8]"
            aria-label="Beranda Admin Studio Foto Kalumbang"
          >
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#334155] bg-[#1e293b] font-mono text-xs font-semibold text-[#38bdf8]">
              SK
            </span>
            {!isRailCollapsed && (
              <div>
                <span className="block text-base font-bold leading-tight tracking-tight text-white">
                  Studio Kalumbang
                </span>
                <span className="block font-mono text-[11px] text-[#94a3b8]">
                  ADMIN & POS SYSTEM
                </span>
              </div>
            )}
          </Link>

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={() => {
                setMobileDrawerPath(null);
                mobileTriggerRef.current?.focus();
              }}
              aria-label="Tutup menu navigasi admin"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#334155] bg-[#1e293b] text-[#f8fafc] hover:bg-[#334155]"
            >
              <X className="h-5 w-5" aria-hidden={true} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-expanded={!collapsed}
              aria-label={
                collapsed ? "Perluas sidebar admin" : "Ciutkan sidebar admin"
              }
              title={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
              className="hidden min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#334155] bg-[#1e293b] text-[#e2e8f0] hover:bg-[#334155] lg:inline-flex"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" aria-hidden={true} />
              ) : (
                <PanelLeftClose className="h-4 w-4" aria-hidden={true} />
              )}
            </button>
          )}
        </div>

        <nav
          aria-label="Menu operasional admin"
          className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
        >
          <div>
            <Link
              href="/admin"
              aria-current={isActive("/admin") ? "page" : undefined}
              title={isRailCollapsed ? "Ringkasan Shift" : undefined}
              className={`relative flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
                isActive("/admin")
                  ? "bg-[#0f4c81] font-semibold text-white shadow-sm"
                  : "font-medium text-[#e2e8f0] hover:bg-[#1e293b] hover:text-white"
              }`}
            >
              {isActive("/admin") && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-2 bottom-2 w-1 rounded-r bg-[#38bdf8]"
                />
              )}
              <LayoutGrid className="h-4 w-4 shrink-0" aria-hidden={true} />
              {!isRailCollapsed ? (
                <span>Ringkasan Shift</span>
              ) : (
                <span className="sr-only">Ringkasan Shift</span>
              )}
            </Link>
          </div>

          {ADMIN_NAV_GROUPS.map((group) => (
            <div key={group.groupTitle} className="space-y-1">
              {!isRailCollapsed ? (
                <p className="px-3 pb-1 text-xs font-semibold text-[#94a3b8]">
                  {group.groupTitle}
                </p>
              ) : (
                <div
                  className="mx-2 my-2 border-t border-[#1e293b]"
                  role="separator"
                />
              )}

              <ul className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        title={
                          isRailCollapsed
                            ? `${group.groupTitle}: ${item.label}`
                            : undefined
                        }
                        className={`relative flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
                          active
                            ? "bg-[#0f4c81] font-semibold text-white shadow-sm"
                            : "font-medium text-[#e2e8f0] hover:bg-[#1e293b] hover:text-white"
                        }`}
                      >
                        {active && (
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-2 bottom-2 w-1 rounded-r bg-[#38bdf8]"
                          />
                        )}
                        <Icon className="h-4 w-4 shrink-0" aria-hidden={true} />
                        {!isRailCollapsed ? (
                          <span>{item.label}</span>
                        ) : (
                          <span className="sr-only">{item.label}</span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="space-y-2 border-t border-white/10 p-3">
          <Link
            href="/"
            title={isRailCollapsed ? "Ke Halaman Publik" : undefined}
            className="flex min-h-[44px] items-center gap-3 rounded-xl border border-[#334155] bg-[#1e293b] px-3 py-2.5 text-sm font-medium text-[#f8fafc] transition-colors hover:bg-[#334155]"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden={true} />
            {!isRailCollapsed ? (
              <span>Ke Halaman Publik</span>
            ) : (
              <span className="sr-only">Ke Halaman Publik</span>
            )}
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            title={isRailCollapsed ? "Keluar" : undefined}
            aria-label={isRailCollapsed ? "Keluar dari sesi admin" : undefined}
            className="flex min-h-[44px] w-full items-center gap-3 rounded-xl border border-[#7f1d1d] bg-[#450a0a]/60 px-3 py-2.5 text-sm font-medium text-[#fecaca] transition-colors hover:bg-[#7f1d1d]/70 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden={true} />
            {!isRailCollapsed ? (
              <span>{loggingOut ? "Keluar..." : "Keluar"}</span>
            ) : (
              <span className="sr-only">Keluar dari sesi admin</span>
            )}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="liquid-ambient-bg flex min-h-screen w-full text-[var(--text-primary)]">
      <a
        href="#admin-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-[var(--accent)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--accent-fg)]"
      >
        Lewati ke konten utama admin
      </a>

      {/* Desktop dark sidebar on the left */}
      <aside
        aria-label="Sidebar navigasi admin"
        className={`hidden shrink-0 border-r border-white/10 bg-[#0f172a] transition-[width] duration-150 lg:block ${
          collapsed ? "w-[76px]" : "w-68"
        }`}
      >
        <div className="sticky top-0 h-screen">
          {renderSidebarContent(false)}
        </div>
      </aside>

      {/* Mobile slide-over dark sidebar */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi admin"
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setMobileDrawerPath(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col shadow-lg">
            {renderSidebarContent(true)}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="liquid-glass-nav sticky top-0 z-30 flex min-h-[64px] items-center justify-between gap-3 border-b px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              ref={mobileTriggerRef}
              type="button"
              onClick={() => setMobileDrawerPath(pathname)}
              aria-expanded={mobileOpen}
              aria-label="Buka menu navigasi admin"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden={true} />
              <span>Menu Admin</span>
            </button>
            <div>
              <p className="text-xs font-medium text-[var(--text-secondary)]">
                Panel Operasional Studio Foto Kalumbang
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/booking"
              className="hidden min-h-[44px] items-center rounded-full border border-[var(--border-control)] bg-[var(--bg-surface)]/85 px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] sm:inline-flex"
            >
              Form Booking Publik
            </Link>
            <ThemeToggle />
          </div>
        </header>

        <main
          id="admin-main-content"
          className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
