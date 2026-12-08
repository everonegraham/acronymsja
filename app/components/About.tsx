import Link from "next/link";
import { ArrowRight, BookOpen, HelpCircle, PlusCircle } from "lucide-react";
import { siteConfig } from "../lib/site";

export default function About() {
  return (
    <div className="animate-fade-in w-full max-w-3xl mx-auto space-y-10 sm:space-y-12 py-2 sm:py-4" id="about-us-container">
      {/* Hero / Philosophy Section */}
      <div className="text-center space-y-4">
        <span className="inline-flex rounded-full bg-[#2a4d69]/10 dark:bg-[#81b29a]/15 px-3 py-1 text-xs font-bold text-[#2a4d69] dark:text-[#bfe0cf] font-mono uppercase tracking-wider">
          Our Purpose
        </span>
        <h1 className="text-3xl sm:text-4xl font-black font-display tracking-tight text-slate-900 dark:text-slate-100 text-balance">
          About Acronyms JA
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl mx-auto text-pretty">
          Acronyms JA is a simple tool to help everyone figure out what Jamaican acronyms stand for. No more guessing.
        </p>
      </div>

      {/* Grid Block: Two main columns */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
        <div className="surface-card rounded-2xl p-6 space-y-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2a4d69]/10 text-[#2a4d69] dark:bg-[#2a4d69]/40 dark:text-[#8ab8dc]">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold font-display text-slate-900 dark:text-slate-100">1. Making it Clear</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed text-pretty">
            Jamaica is full of acronyms — across government, business, education, and everyday life. We put together this directory so you can easily look up those confusing initials and abbreviations.
          </p>
        </div>

        <div className="surface-card rounded-2xl p-6 space-y-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eef5f1] text-[#245a44] dark:bg-emerald-950/60 dark:text-[#81b29a]">
            <HelpCircle className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold font-display text-slate-900 dark:text-slate-100">2. Helpful Info</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed text-pretty">
            For each entry, we provide the full name, the year it was founded, and a brief description of what the organization actually does.
          </p>
        </div>
      </div>

      {/* Detailed Guide Panel */}
      <div className="surface-card rounded-2xl p-6 md:p-8 space-y-3.5">
        <h2 className="text-xs font-mono font-bold text-[#2a4d69] dark:text-[#8ab8dc] uppercase tracking-wider">How to use it</h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed text-pretty">
          Search by the acronym itself (e.g. NHT, HEART), the full expanded name, or any keyword
          from the description. Tap any result to see its full name, the year it was established,
          and a short overview of what the organization does.
        </p>
        <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed text-pretty">
          When a search finds nothing, we record the words you searched for in our
          analytics, so we know which acronyms to add next. Please don&apos;t type
          personal details into the search box.
        </p>
      </div>

      {/* Who is behind the site, and how to correct it */}
      <div className="surface-card rounded-2xl p-6 md:p-8 space-y-3.5" id="about-who">
        <h2 className="text-xs font-mono font-bold text-[#2a4d69] dark:text-[#8ab8dc] uppercase tracking-wider">Who runs this</h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed text-pretty">
          Acronyms JA is an independent reference project, not an official government
          site. Entries are put together from public sources, so mistakes can slip in. If
          you spot one,{" "}
          <a
            href={siteConfig.correctionUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-[#2a4d69] dark:text-[#8ab8dc] underline underline-offset-2 hover:text-[#1e3a52] dark:hover:text-[#b2d3ec] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50 focus-visible:rounded"
          >
            report it here
          </a>
          . The site&apos;s code is{" "}
          <a
            href={siteConfig.repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-[#2a4d69] dark:text-[#8ab8dc] underline underline-offset-2 hover:text-[#1e3a52] dark:hover:text-[#b2d3ec] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50 focus-visible:rounded"
          >
            open on GitHub
          </a>
          .
        </p>
      </div>

      {/* Open civic dataset */}
      <div className="surface-card rounded-2xl p-6 md:p-8 space-y-3.5" id="about-open-data">
        <h2 className="text-xs font-mono font-bold text-[#2a4d69] dark:text-[#8ab8dc] uppercase tracking-wider">Open data</h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed text-pretty">
          The full directory is available as a public JSON dataset at{" "}
          <a
            href="/api/acronyms.json"
            className="font-mono font-bold text-[#2a4d69] dark:text-[#8ab8dc] underline underline-offset-2 hover:text-[#1e3a52] dark:hover:text-[#b2d3ec] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50 focus-visible:rounded"
          >
            /api/acronyms.json
          </a>
          . Jamaican developers, researchers, and journalists are welcome to reuse it freely
          with attribution to Acronyms JA.
        </p>
      </div>

      {/* Quick Action bar: Submit form or browse listings */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-6 border-t border-slate-900/[0.08] dark:border-white/10 text-center">
        <Link
          href="/"
          className="group w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#2a4d69] hover:bg-[#1e3a52] dark:hover:bg-[#355f80] text-white font-bold text-sm pl-6 pr-5.5 py-2.5 shadow-xs transition-[background-color,box-shadow,transform,scale] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 focus-visible:ring-offset-2 dark:focus-visible:ring-[#81b29a]/50 dark:focus-visible:ring-offset-[#0e151d]"
        >
          Browse List
          <ArrowRight
            className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </Link>
        <a
          href={siteConfig.proposeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl surface-card border border-transparent dark:border-white/12 dark:bg-[#15202b] hover:bg-white dark:hover:bg-[#1d2c3b] hover:[box-shadow:var(--shadow-card-hover)] text-slate-700 hover:text-slate-900 dark:text-slate-200 dark:hover:text-white font-bold text-sm pl-5.5 pr-6 py-2.5 transition-[background-color,box-shadow,color,transform,scale] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 focus-visible:ring-offset-2 dark:focus-visible:ring-[#81b29a]/50 dark:focus-visible:ring-offset-[#0e151d]"
        >
          <PlusCircle className="h-4 w-4 text-[#2a4d69] dark:text-[#81b29a]" aria-hidden="true" />
          Propose
        </a>
      </div>
    </div>
  );
}
