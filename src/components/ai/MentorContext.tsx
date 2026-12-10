"use client";

import dynamic from "next/dynamic";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { MentorLanguage, MentorResponse } from "@/lib/ai/schema";
import { LAB_CATALOG_BY_SLUG } from "@/lib/labs/catalog";
import type { LabSlug } from "@/types/lab";

const MentorDrawer = dynamic(() => import("./MentorDrawer").then((mod) => mod.MentorDrawer), {
  ssr: false,
});

export interface ActiveLabContextData {
  slug: LabSlug;
  params: Record<string, unknown>;
  previousParams?: Record<string, unknown>;
  stepIndex: number;
  predictionLocked?: boolean;
}

export interface MentorDrawerDraft {
  language: MentorLanguage;
  question: string;
  result: MentorResponse | null;
  error: string | null;
}

interface MentorContextValue {
  setActiveLabMeta: (next: Omit<ActiveLabContextData, "stepIndex">) => void;
  clearActiveLabMeta: () => void;
  setActiveStepIndex: (stepIndex: number) => void;
  openMentor: (triggerEl?: HTMLElement | null) => void;
  closeMentor: () => void;
}

const DEFAULT_ACTIVE_LAB: ActiveLabContextData = {
  slug: "sorting",
  params: {},
  stepIndex: 0,
  predictionLocked: false,
};

const DEFAULT_DRAFT: MentorDrawerDraft = {
  language: "en",
  question: "",
  result: null,
  error: null,
};

export function getActiveLabShortTitle(slug: LabSlug): string {
  return LAB_CATALOG_BY_SLUG[slug]?.shortTitle ?? slug;
}

const MentorContext = createContext<MentorContextValue | null>(null);

export function MentorProvider({
  children,
  onModalOpenChange,
}: {
  children: (modalSlot: ReactNode) => ReactNode;
  onModalOpenChange?: (open: boolean) => void;
}) {
  const activeLabRef = useRef<ActiveLabContextData>(DEFAULT_ACTIVE_LAB);
  const [drawerSnapshot, setDrawerSnapshot] = useState<ActiveLabContextData>(DEFAULT_ACTIVE_LAB);
  const [drawerDraft, setDrawerDraft] = useState<MentorDrawerDraft>(DEFAULT_DRAFT);
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLElement | null>(null);

  const setActiveLabMeta = useCallback((next: Omit<ActiveLabContextData, "stepIndex">) => {
    const slugChanged = activeLabRef.current.slug !== next.slug;
    activeLabRef.current = {
      ...next,
      stepIndex: slugChanged ? 0 : activeLabRef.current.stepIndex,
    };
    if (slugChanged) {
      setDrawerDraft((prev) => ({ ...prev, result: null, error: null }));
    }
  }, []);

  const clearActiveLabMeta = useCallback(() => {
    activeLabRef.current = DEFAULT_ACTIVE_LAB;
  }, []);

  // Mutates ref only — zero React state updates or parent re-renders on 60fps playback ticks!
  const setActiveStepIndex = useCallback((stepIndex: number) => {
    activeLabRef.current = {
      ...activeLabRef.current,
      stepIndex,
    };
  }, []);

  const openMentor = useCallback(
    (triggerEl?: HTMLElement | null) => {
      if (triggerEl) {
        triggerRef.current = triggerEl;
      } else if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
        triggerRef.current = document.activeElement;
      }
      setDrawerSnapshot({ ...activeLabRef.current });
      setIsOpen(true);
      onModalOpenChange?.(true);
    },
    [onModalOpenChange],
  );

  const closeMentor = useCallback(() => {
    setIsOpen(false);
    onModalOpenChange?.(false);
    const trigger = triggerRef.current;
    if (trigger && typeof trigger.focus === "function") {
      requestAnimationFrame(() => trigger.focus());
    }
  }, [onModalOpenChange]);

  // Actions context intentionally omits `isOpen` so Navbar and LabWorkspaceShell never re-render when drawer toggles
  const value = useMemo(
    () => ({
      setActiveLabMeta,
      clearActiveLabMeta,
      setActiveStepIndex,
      openMentor,
      closeMentor,
    }),
    [setActiveLabMeta, clearActiveLabMeta, setActiveStepIndex, openMentor, closeMentor],
  );

  const modalSlot = isOpen ? (
    <MentorDrawer
      activeLab={drawerSnapshot}
      draft={drawerDraft}
      onDraftChange={setDrawerDraft}
      isOpen={isOpen}
      onClose={closeMentor}
    />
  ) : null;

  return <MentorContext.Provider value={value}>{children(modalSlot)}</MentorContext.Provider>;
}

export function useMentor(): MentorContextValue {
  const ctx = useContext(MentorContext);
  if (!ctx) {
    throw new Error("useMentor must be used within MentorProvider");
  }
  return ctx;
}
