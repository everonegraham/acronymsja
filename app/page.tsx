import DailyBanner from "./components/DailyBanner";
import Directory from "./components/Directory";
import { acronymsData } from "./lib/acronyms";
import { siteConfig } from "./lib/site";

const baseUrl = siteConfig.url.replace(/\/$/, "");

const homeJsonLd = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${baseUrl}/#website`,
      name: siteConfig.name,
      url: `${baseUrl}/`,
      description: siteConfig.description,
      inLanguage: "en-JM",
    },
    {
      "@type": "DefinedTermSet",
      "@id": `${baseUrl}/#terms`,
      name: siteConfig.title,
      description: siteConfig.description,
      url: `${baseUrl}/`,
      inLanguage: "en-JM",
      hasDefinedTerm: acronymsData
        .filter((a) => a.category !== "other")
        .map((a) => ({
          "@type": "DefinedTerm",
          termCode: a.acronym,
          name: a.fullName,
          description: a.description,
          url: `${baseUrl}/?id=${encodeURIComponent(a.id)}`,
        })),
    },
  ],
}).replace(/</g, "\\u003c");

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: homeJsonLd }}
      />
      <div className="flex flex-col items-start lg:flex-row lg:items-end lg:justify-between gap-3.5 sm:gap-5">
        <div className="space-y-1 sm:space-y-1.5 max-w-2xl min-w-0" id="home-intro">
          <h1 className="text-2xl sm:text-4xl font-black font-display tracking-tight text-slate-900 dark:text-slate-100 text-balance">
            {siteConfig.tagline}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-[58ch] text-pretty">
            Look up what Jamaican acronyms stand for, across government, business, education
            and more. Can&apos;t find one?{" "}
            <a
              href={siteConfig.proposeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-[#2a4d69] dark:text-[#8ab8dc] underline underline-offset-2 hover:text-[#1e3a52] dark:hover:text-[#b2d3ec] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50 focus-visible:rounded"
              id="home-propose-link"
            >
              Propose it
            </a>
            .
          </p>
        </div>
        <div className="w-full sm:w-auto lg:shrink-0">
          <DailyBanner />
        </div>
      </div>
      <Directory />
    </>
  );
}
