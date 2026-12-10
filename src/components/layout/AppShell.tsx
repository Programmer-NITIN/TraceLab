"use client";

import { useRef, useState, type ReactNode } from "react";
import { MentorProvider } from "@/components/ai/MentorContext";
import { MobileNavDrawer, Navbar } from "./Navbar";

export function AppShell({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mentorOpen, setMentorOpen] = useState(false);
  const mobileButtonRef = useRef<HTMLButtonElement | null>(null);

  const anyModalOpen = mobileOpen || mentorOpen;

  return (
    <MentorProvider onModalOpenChange={setMentorOpen}>
      {(mentorModalSlot) => (
        <>
          {/* Background landmark container becomes inert & hidden to screen readers whenever any dialog opens */}
          <div
            inert={anyModalOpen || undefined}
            aria-hidden={anyModalOpen || undefined}
            className="flex min-h-screen flex-col"
          >
            <a href="#main-content" className="skip-link">
              Skip to main content
            </a>
            <Navbar
              mobileOpen={mobileOpen}
              onOpenMobile={() => setMobileOpen(true)}
              mobileButtonRef={mobileButtonRef}
            />
            <main id="main-content" tabIndex={-1} className="flex-1">
              {children}
            </main>
            <footer className="border-t border-slate-800/90 bg-[#0b111e]/95 py-5 text-xs text-slate-400">
              <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 px-4 sm:flex-row sm:items-center sm:px-6">
                <p className="flex items-center gap-2 font-semibold text-slate-200">
                  <span
                    className="inline-block h-2 w-2 rounded-full bg-emerald-400 animate-mw-pulse-subtle"
                    aria-hidden="true"
                  />
                  TraceLab · Interactive Computer Science Virtual Laboratory
                </p>
                <p className="text-slate-400">
                  Deterministic step-trace simulations · Zero login barrier · Accessible &amp; open
                  CS learning
                </p>
              </div>
            </footer>
          </div>

          <MobileNavDrawer
            isOpen={mobileOpen}
            onClose={() => setMobileOpen(false)}
            returnFocusRef={mobileButtonRef}
          />
          {mentorModalSlot}
        </>
      )}
    </MentorProvider>
  );
}
