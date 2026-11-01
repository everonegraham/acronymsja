import Directory from "./components/Directory";
import { siteConfig } from "./lib/site";

export default function Home() {
  return (
    <>
      <div className="space-y-1.5" id="home-intro">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 text-balance">
          {siteConfig.tagline}
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed text-pretty">
          Look up what Jamaican acronyms stand for, across government, business, education
          and more. Can&apos;t find one?{" "}
          <a
            href={siteConfig.proposeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-[#2a4d69] underline underline-offset-2 hover:text-[#1d354b]"
            id="home-propose-link"
          >
            Propose it
          </a>
          .
        </p>
      </div>
      <Directory />
    </>
  );
}
