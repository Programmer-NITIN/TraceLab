"use client";

import {
  BarChart3,
  Bot,
  Compass,
  GitCompare,
  GraduationCap,
  Menu,
  Terminal,
  Trophy,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type RefObject } from "react";
import { useMentor } from "@/components/ai/MentorContext";
import { useLabProgress } from "@/hooks/useLabProgress";
import { updateProfilePreferences } from "@/lib/storage/progressStore";
import { trapFocusKeyDown } from "@/lib/utils/focusTrap";
import type { UserRole } from "@/types/lab";

export const NAV_ITEMS = [
  { href: "/", label: "Concept Library", icon: Compass },
  { href: "/compare", label: "Compare A vs B", icon: GitCompare },
  { href: "/challenges", label: "Challenges", icon: Trophy },
  { href: "/assignments", label: "Teacher Studio", icon: GraduationCap },
  { href: "/progress", label: "Progress", icon: BarChart3 },
] as const;

const ROLE_OPTIONS: Array<{ value: UserRole; label: string }> = [
  { value: "student", label: "Student" },
  { value: "teacher", label: "Teacher" },
  { value: "self-learner", label: "Self-Learner" },
];

function parseUserRole(raw: string): UserRole {
  return ROLE_OPTIONS.find((opt) => opt.value === raw)?.value ?? "student";
}

function isPathActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/" || pathname.startsWith("/labs/");
  return pathname.startsWith(href);
}

interface NavbarProps {
  mobileOpen: boolean;
  onOpenMobile: () => void;
  mobileButtonRef: RefObject<HTMLButtonElement | null>;
}

export function Navbar({ mobileOpen, onOpenMobile, mobileButtonRef }: NavbarProps) {
  const pathname = usePathname();
  const { openMentor } = useMentor();
  const progress = useLabProgress();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/90 bg-[#090d16]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-5">
          <Link
            href="/"
            className="group flex items-center gap-2.5 rounded-lg px-1.5 py-1 text-slate-100 transition-colors hover:text-cyan-300"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-400/50 bg-cyan-400/15 text-cyan-300 shadow-sm shadow-cyan-500/20 transition-transform duration-200 group-hover:scale-105">
              <Terminal className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="text-base font-bold tracking-tight text-white">TraceLab</span>
              <span className="text-[11px] font-medium text-slate-400">CS Virtual Lab</span>
            </span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 rounded-xl border border-slate-800/90 bg-slate-900/75 p-1 lg:flex"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isPathActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition-[background-color,color,box-shadow] duration-150 ${
                    active
                      ? "bg-cyan-400/15 text-cyan-200 ring-1 ring-cyan-400/50 shadow-sm shadow-cyan-950/50"
                      : "text-slate-300 hover:bg-slate-800/75 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-1.5 sm:flex">
            <label htmlFor="header-role-select" className="sr-only">
              Workspace Role
            </label>
            <select
              id="header-role-select"
              value={progress.role}
              onChange={(e) =>
                updateProfilePreferences(parseUserRole(e.target.value), progress.displayName)
              }
              className="rounded-lg border border-slate-500 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-slate-400"
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-slate-950 text-slate-100">
                  Mode: {opt.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={(e) => openMentor(e.currentTarget)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-3.5 py-1.5 text-xs font-bold text-slate-950 shadow-sm shadow-cyan-500/25 transition-[background-color,transform] duration-150 hover:bg-cyan-300 active:scale-95 sm:text-sm"
          >
            <Bot className="h-4 w-4" aria-hidden="true" />
            <span>CS Mentor</span>
          </button>

          <button
            ref={mobileButtonRef}
            type="button"
            onClick={onOpenMobile}
            aria-expanded={mobileOpen}
            aria-controls={mobileOpen ? "mobile-nav-drawer" : undefined}
            aria-label="Open navigation menu"
            className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-slate-500 bg-slate-900 p-2 text-slate-200 hover:border-cyan-400/70 hover:text-white lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}

interface MobileNavDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
}

export function MobileNavDrawer({ isOpen, onClose, returnFocusRef }: MobileNavDrawerProps) {
  const pathname = usePathname();
  const progress = useLabProgress();
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const firstLink = drawerRef.current?.querySelector<HTMLElement>("a, button, select");
    firstLink?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
        requestAnimationFrame(() => returnFocusRef.current?.focus());
        return;
      }
      if (drawerRef.current) {
        trapFocusKeyDown(event, drawerRef.current);
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, returnFocusRef]);

  if (!isOpen) return null;

  const handleClose = () => {
    onClose();
    requestAnimationFrame(() => returnFocusRef.current?.focus());
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/75 backdrop-blur-xs lg:hidden">
      <div className="flex-1" onClick={handleClose} aria-hidden="true" />
      <div
        id="mobile-nav-drawer"
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label="Mobile navigation"
        className="animate-mw-drawer-in flex h-full w-72 flex-col border-l border-slate-700 bg-[#0f172a] p-4 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <span className="font-bold text-white">TraceLab Menu</span>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close navigation menu"
            className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Mobile navigation links" className="mt-4 flex flex-col gap-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isPathActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                aria-current={active ? "page" : undefined}
                className={`inline-flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold ${
                  active
                    ? "bg-cyan-400/15 text-cyan-200 ring-1 ring-cyan-400/50"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-6 border-t border-slate-800 pt-4">
          <label
            htmlFor="mobile-role-select"
            className="block text-xs font-semibold text-slate-300"
          >
            Active Role
          </label>
          <select
            id="mobile-role-select"
            value={progress.role}
            onChange={(e) =>
              updateProfilePreferences(parseUserRole(e.target.value), progress.displayName)
            }
            className="mt-1.5 w-full rounded-lg border border-slate-500 bg-slate-950 px-3 py-2 text-sm font-semibold text-slate-100"
          >
            {ROLE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value} className="bg-slate-950 text-slate-100">
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
