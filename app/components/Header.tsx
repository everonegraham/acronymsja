"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PlusCircle, Library } from "lucide-react";
import { siteConfig } from "../lib/site";
import ThemeToggle from "./ThemeToggle";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/games", label: "Games" },
  { href: "/about", label: "About" },
];

export default function Header() {
  const pathname = usePathname();
  // Home is active only on exactly "/"; section tabs match their path prefix.
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <header
      className="w-full sticky top-0 z-30 bg-white/90 dark:bg-[#0e151d]/90 backdrop-blur-md border-b border-slate-900/[0.07] dark:border-white/10"
      id="app-header-container"
    >
      <nav
        aria-label="Primary"
        className="w-full max-w-7xl mx-auto h-15 px-4 sm:px-6 lg:px-8 flex items-center justify-between"
        id="top-simple-navbar"
      >
        {/* Brand Identity / Left stamp */}
        <Link
          href="/"
          className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 -ml-1.5 sm:ml-0 flex items-center justify-center sm:justify-start gap-2 sm:gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 focus-visible:ring-offset-2 dark:focus-visible:ring-[#81b29a]/50 dark:focus-visible:ring-offset-[#0e151d]"
          id="app-branded-link"
        >
          <div
            className="flex h-8.5 w-8.5 items-center justify-center rounded-lg bg-gradient-to-tr from-[#2a4d69] to-[#1a354c] text-white shadow-xs ring-4 ring-[#2a4d69]/5 dark:ring-white/10"
            id="app-branded-logo"
          >
            <Library className="h-4.5 w-4.5 text-[#81b29a]" aria-hidden="true" />
          </div>
          <span className="font-sans text-[11px] sm:text-xs font-black uppercase tracking-wide sm:tracking-wider text-[#2a4d69] dark:text-slate-100 leading-tight max-[449px]:sr-only">
            Acronyms JA
          </span>
        </Link>

        {/* Right side item: Home, Games, About links, Theme Toggle, and Propose Button */}
        <div className="flex items-center gap-1.5 sm:gap-4 lg:gap-5" id="navigation-cluster">
          <div className="flex items-center gap-1 sm:gap-4 lg:gap-5 font-mono text-xs font-bold uppercase tracking-wider whitespace-nowrap">
            {NAV.map((tab) => {
              const active = isActive(tab.href);
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={`min-h-[44px] min-w-[44px] sm:min-w-0 inline-flex items-center justify-center px-1.5 sm:px-1 text-xs border-b-2 transition-[color,border-color,transform,scale] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50 focus-visible:rounded ${
                    active
                      ? "text-[#2a4d69] border-[#2a4d69] dark:text-[#8ab8dc] dark:border-[#81b29a]"
                      : "text-slate-600 border-transparent hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                  }`}
                  id={`nav-tab-${tab.label.split(" ")[0].toLowerCase()}`}
                >
                  {tab.label}
                </Link>
              );
            })}
          </div>

          <div className="hidden sm:block h-4 w-px bg-slate-900/10 dark:bg-white/10" aria-hidden="true" />

          <div className="flex items-center gap-1.5 sm:gap-3">
            <ThemeToggle />

            {/* Form Trigger Button */}
            <a
              href={siteConfig.proposeUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Propose an acronym"
              title="Propose an acronym"
              className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-0 rounded-lg bg-[#2a4d69] hover:bg-[#1e3a52] dark:bg-[#2a4d69] dark:hover:bg-[#355f80] transition-[background-color,transform,scale] duration-150 active:scale-[0.96] text-white font-bold text-xs px-2.5 sm:pl-3 sm:pr-3.5 py-2 sm:py-1.5 inline-flex items-center justify-center gap-1.5 shadow-xs whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 focus-visible:ring-offset-2 dark:focus-visible:ring-[#81b29a]/50 dark:focus-visible:ring-offset-[#0e151d]"
              id="propose-acronym-google-form-btn"
            >
              <PlusCircle className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Propose Acronym</span>
            </a>
          </div>
        </div>
      </nav>
    </header>
  );
}
