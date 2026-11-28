import Link from "next/link";
import { BookOpen, HelpCircle } from "lucide-react";
import { siteConfig } from "../lib/site";

export default function About() {
  return (
    <div className="animate-fade-in w-full max-w-3xl mx-auto space-y-12 py-4" id="about-us-container">
      {/* Hero / Philosophy Section */}
      <div className="text-center space-y-4">
        <span className="inline-flex rounded-full bg-[#2a4d69]/10 px-3 py-1 text-xs font-bold text-[#2a4d69] font-mono uppercase tracking-widest">
          Our Purpose
        </span>
        <h1 className="text-3xl sm:text-4xl font-black font-display tracking-tight text-slate-900 text-balance">
          About Acronyms JA
        </h1>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl mx-auto text-pretty">
          Acronyms JA is a simple tool to help everyone figure out what Jamaican acronyms stand for. No more guessing.
        </p>
      </div>

      {/* Grid Block: Two main columns */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8">
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3 shadow-2xs hover:border-[#adc2d2]/65 transition">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#2a4d69]/10 text-[#2a4d69]">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold text-slate-900">1. Making it Clear</h2>
          <p className="text-sm text-slate-600 leading-relaxed text-pretty">
            Jamaica is full of acronyms — across government, business, education, and everyday life. We put together this directory so you can easily look up those confusing initials and abbreviations.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3 shadow-2xs hover:border-[#adc2d2]/65 transition">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#2a4d69]/10 text-[#2a4d69]">
            <HelpCircle className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold text-slate-900">2. Helpful Info</h2>
          <p className="text-sm text-slate-600 leading-relaxed text-pretty">
            For each entry, we provide the full name, the year it was founded, and a brief description of what the organization actually does.
          </p>
        </div>
      </div>

      {/* Detailed Guide Panel */}
      <div className="rounded-xl border border-[#adc2d2]/30 bg-slate-50/50 p-6 md:p-8 space-y-4">
        <h2 className="text-xs font-mono font-extrabold text-[#2a4d69] uppercase tracking-wider">How to use it</h2>
        <p className="text-sm text-slate-600 max-w-2xl leading-relaxed text-pretty">
          Search by the acronym itself (e.g. NHT, HEART), the full expanded name, or any keyword
          from the description. Tap any result to see its full name, the year it was established,
          and a short overview of what the organization does.
        </p>
        <p className="text-sm text-slate-600 max-w-2xl leading-relaxed text-pretty">
          When a search finds nothing, we record the words you searched for in our
          analytics, so we know which acronyms to add next. Please don&apos;t type
          personal details into the search box.
        </p>
      </div>

      {/* Who is behind the site, and how to correct it */}
      <div className="rounded-xl border border-[#adc2d2]/30 bg-slate-50/50 p-6 md:p-8 space-y-4" id="about-who">
        <h2 className="text-xs font-mono font-extrabold text-[#2a4d69] uppercase tracking-wider">Who runs this</h2>
        <p className="text-sm text-slate-600 max-w-2xl leading-relaxed text-pretty">
          Acronyms JA is an independent reference project, not an official government
          site. Entries are put together from public sources, so mistakes can slip in. If
          you spot one,{" "}
          <a
            href={siteConfig.correctionUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-[#2a4d69] underline underline-offset-2 hover:text-[#1d354b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 focus-visible:rounded"
          >
            report it here
          </a>
          . The site&apos;s code is{" "}
          <a
            href={siteConfig.repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-[#2a4d69] underline underline-offset-2 hover:text-[#1d354b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 focus-visible:rounded"
          >
            open on GitHub
          </a>
          .
        </p>
      </div>

      {/* Quick Action bar: Submit form or browse listings */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4 border-t border-slate-200 text-center">
        <Link
          href="/"
          className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center rounded-lg bg-[#2a4d69] hover:bg-[#1e3d59] text-white font-bold text-sm px-6 py-2.5 transition duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 focus-visible:ring-offset-2"
        >
          Browse List
        </Link>
        <a
          href={siteConfig.proposeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center rounded-lg border border-[#e0e0e0] bg-white hover:border-[#adc2d2] hover:bg-slate-50 text-slate-700 font-bold text-sm px-6 py-2.5 transition duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 focus-visible:ring-offset-2"
        >
          Propose
        </a>
      </div>
    </div>
  );
}
