import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page Not Found",
  description: "The page you are looking for does not exist on Acronyms JA.",
};

export default function NotFound() {
  return (
    <section
      className="animate-fade-in w-full max-w-xl mx-auto flex-1 flex flex-col items-center justify-center text-center py-12 sm:py-20 space-y-6"
      id="not-found-page"
    >
      <span className="inline-flex items-center rounded-full bg-[#2a4d69]/10 px-3 py-1 text-xs font-bold text-[#2a4d69] font-mono uppercase tracking-widest tabular-nums">
        404
      </span>

      <div className="space-y-2.5">
        <h1 className="text-3xl sm:text-4xl font-black font-display tracking-tight text-slate-900 text-balance">
          Page not found
        </h1>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-md mx-auto text-pretty">
          We couldn&apos;t find the page you were looking for — try searching the directory or jumping into a game.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2 w-full sm:w-auto">
        <Link
          href="/"
          className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center rounded-lg bg-[#2a4d69] hover:bg-[#1e3d59] text-white font-bold text-sm px-6 py-2.5 shadow-xs transition duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 focus-visible:ring-offset-2"
        >
          Browse Directory
        </Link>
        <Link
          href="/games"
          className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center rounded-lg border border-[#e0e0e0] bg-white hover:border-[#adc2d2] hover:bg-slate-50 text-slate-700 font-bold text-sm px-6 py-2.5 transition duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 focus-visible:ring-offset-2"
        >
          Play Games
        </Link>
      </div>
    </section>
  );
}
