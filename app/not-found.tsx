import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Gamepad2 } from "lucide-react";

export const metadata: Metadata = {
  title: "Page Not Found",
  description: "The page you are looking for does not exist on Acronyms JA.",
};

export default function NotFound() {
  return (
    <section
      className="animate-fade-in w-full max-w-xl mx-auto flex-1 flex flex-col items-center justify-center py-8 sm:py-16"
      id="not-found-page"
    >
      <div className="surface-card rounded-2xl w-full px-6 py-10 sm:px-10 sm:py-12 text-center space-y-6">
        <span className="inline-flex items-center rounded-full bg-[#2a4d69]/10 dark:bg-[#81b29a]/15 px-3 py-1 text-xs font-bold text-[#2a4d69] dark:text-[#bfe0cf] font-mono uppercase tracking-wider tabular-nums">
          404
        </span>

        <div className="space-y-2.5">
          <h1 className="text-3xl sm:text-4xl font-black font-display tracking-tight text-slate-900 dark:text-slate-100 text-balance">
            Page not found
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-md mx-auto text-pretty">
            We couldn&apos;t find the page you were looking for — try searching the directory or jumping into a game.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1 w-full sm:w-auto">
          <Link
            href="/"
            className="group w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#2a4d69] hover:bg-[#1e3a52] dark:hover:bg-[#355f80] text-white font-bold text-sm pl-6 pr-5.5 py-2.5 shadow-xs transition-[background-color,box-shadow,transform,scale] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 focus-visible:ring-offset-2 dark:focus-visible:ring-[#81b29a]/50 dark:focus-visible:ring-offset-[#15202b]"
          >
            Browse Directory
            <ArrowRight
              className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
          <Link
            href="/games"
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#f6f7f5] hover:bg-[#eef5f1] dark:bg-[#0e151d] dark:hover:bg-[#1d2c3b] [box-shadow:0_0_0_1px_rgba(15,23,42,0.09),0_1px_2px_-1px_rgba(15,23,42,0.05)] dark:[box-shadow:0_0_0_1px_rgba(255,255,255,0.12)] hover:[box-shadow:var(--shadow-card-hover)] text-slate-700 hover:text-[#245a44] dark:text-slate-200 dark:hover:text-[#81b29a] font-bold text-sm pl-5.5 pr-6 py-2.5 transition-[background-color,box-shadow,color,transform,scale] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 focus-visible:ring-offset-2 dark:focus-visible:ring-[#81b29a]/50 dark:focus-visible:ring-offset-[#15202b]"
          >
            <Gamepad2 className="h-4 w-4 text-[#245a44] dark:text-[#81b29a]" aria-hidden="true" />
            Play Games
          </Link>
        </div>
      </div>
    </section>
  );
}
