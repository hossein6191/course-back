"use client";

// The classroom: the board in its wooden frame with the lesson words chalked along its top, the wallet pinned
// beside the board's name, and the chalk tray along the bottom.

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { WalletButton, WrongChainBanner } from "@/components/wallet";
import { addressUrl } from "@/lib/chain";
import { REPO_URL, contractAddress } from "@/lib/config";
import { short } from "@/lib/format";

const NAV: { href: string; label: string }[] = [
  { href: "/", label: "Today's lesson" },
  { href: "/courses", label: "All courses" },
  { href: "/desk", label: "My desk" },
  { href: "/teach", label: "Teach a course" },
  { href: "/how", label: "How it is marked" },
];

function current(path: string, href: string) {
  if (href === "/") return path === "/";
  if (href === "/courses") return path.startsWith("/courses") || path.startsWith("/course/");
  return path.startsWith(href);
}

export function AppFrame({ children }: { children: React.ReactNode }) {
  const path = usePathname() || "/";
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[1100px] flex-col px-2 pt-4 pb-10 sm:px-5 sm:pt-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 px-1">
        <Link href="/" className="flex items-center gap-3 text-[#3e2716] no-underline" aria-label="Course Back, today's lesson">
          <svg width="40" height="40" viewBox="0 0 64 64" aria-hidden="true">
            <rect x="4" y="8" width="56" height="40" rx="3" fill="#23392f" stroke="#7a5233" strokeWidth="5" />
            <path d="M16 30l8 8 16-17" fill="none" stroke="#f3f1e7" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M44 38c3-1 6 0 8 2" fill="none" stroke="#f4d06f" strokeWidth="3" strokeLinecap="round" />
            <rect x="8" y="50" width="48" height="5" rx="2" fill="#5c3b22" />
          </svg>
          <span className="flex flex-col leading-none">
            <span className="head text-[30px] font-bold">Course Back</span>
            <span className="text-[12.5px] font-semibold tracking-wide text-[#6b4a2b]">deposit back when you can explain it</span>
          </span>
        </Link>
        <WalletButton />
      </div>
      <WrongChainBanner />
      <div className="board flex flex-1 flex-col">
        <nav aria-label="Sections" className="flex gap-x-5 gap-y-1 overflow-x-auto border-b-2 border-dashed border-ink/25 px-4 pt-3 pb-2 [scrollbar-width:none] sm:px-8">
          {NAV.map((t) => (
            <Link key={t.href} href={t.href} className="nav-word chalk no-underline" aria-current={current(path, t.href) ? "page" : undefined}>
              {t.label}
            </Link>
          ))}
        </nav>
        <main id="main" className="flex-1 px-4 pt-6 pb-8 sm:px-10 sm:pt-8">
          {children}
          <footer className="mt-14 grid gap-2 border-t-2 border-dashed border-ink/25 pt-3 text-[13.5px] text-ink-3 sm:grid-cols-[1fr_auto]">
            <p className="hand text-[17px]">Marked by the validators of GenLayer Studio, chain 61999.</p>
            <div className="flex flex-wrap items-end gap-x-4 gap-y-1">
              <a className="link mono text-[12px]" href={addressUrl(contractAddress())} target="_blank" rel="noreferrer">
                contract {short(contractAddress())}
              </a>
              {REPO_URL && (
                <a className="link" href={REPO_URL} target="_blank" rel="noreferrer">
                  source
                </a>
              )}
              <span>Test GEN only. The demo courses are run by the site.</span>
            </div>
          </footer>
        </main>
      </div>
      <div className="tray" aria-hidden="true" />
    </div>
  );
}
