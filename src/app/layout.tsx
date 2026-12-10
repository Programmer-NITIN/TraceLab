import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "TraceLab — Interactive Computer Science Virtual Laboratory",
    template: "%s | TraceLab",
  },
  description:
    "Move from memorizing Big-O formulas to understanding Computer Science through guided, deterministic interactive simulations.",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Reading request header opts pages into dynamic rendering so Next.js injects the per-request CSP nonce.
  await headers();

  return (
    <html lang="en" className={`${plusJakartaSans.variable} ${jetBrainsMono.variable}`}>
      <body className="workbench-grid min-h-screen bg-[#090d16] text-slate-100 antialiased selection:bg-cyan-400/30 selection:text-cyan-100">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
