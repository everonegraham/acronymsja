import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk, JetBrains_Mono } from "next/font/google";
import Script from "next/script";
import { siteConfig } from "./lib/site";
import Header from "./components/Header";
import ServiceWorkerRegister from "./components/ServiceWorkerRegister";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

// Pages are prerendered, so this is the date of the latest deploy.
const lastUpdated = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "America/Jamaica",
}).format(new Date());

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#2a4d69" },
    { media: "(prefers-color-scheme: dark)", color: "#0e151d" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: siteConfig.title,
    template: `%s · ${siteConfig.name}`,
  },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  keywords: [
    "Jamaican acronyms",
    "Jamaica acronyms",
    "Jamaican abbreviations",
    "Jamaica acronym directory",
    "what does it stand for Jamaica",
    "JA acronyms",
    "Jamaica government acronyms",
    "Acronyms JA",
  ],
  authors: [{ name: siteConfig.name }],
  creator: siteConfig.name,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_JM",
    url: siteConfig.url,
    siteName: siteConfig.name,
    title: siteConfig.title,
    description: siteConfig.description,
  },
  twitter: {
    card: "summary_large_image",
    title: siteConfig.title,
    description: siteConfig.description,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  category: "reference",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const umamiSrc = process.env.NEXT_PUBLIC_UMAMI_SRC;
  const umamiWebsiteId = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID;

  return (
    <html
      lang="en-JM"
      suppressHydrationWarning
      className={`${inter.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <script
          dangerouslySetInnerHTML={{
            __html:
              'try{var t=localStorage.getItem("acronyms-theme");var d=t==="dark"||(t!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);if(d)document.documentElement.classList.add("dark");}catch(e){}',
          }}
        />
        <link
          rel="search"
          type="application/opensearchdescription+xml"
          title={siteConfig.name}
          href="/opensearch.xml"
        />
      </head>
      <body className="min-h-full flex flex-col">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[#2a4d69] focus:px-4 focus:py-2.5 focus:text-sm focus:font-bold focus:text-white focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-white"
        >
          Skip to content
        </a>
        <div
          className="min-h-screen bg-[#f6f7f5] text-slate-800 dark:bg-[#0e151d] dark:text-slate-100 flex flex-col font-sans selection:bg-[#adc2d2]/40 selection:text-[#1a1a1a] dark:selection:bg-[#81b29a]/30 dark:selection:text-white"
          id="app-layout-root"
        >
          <Header />

          <main
            id="main-content"
            className="flex-1 w-full mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-8 lg:px-8 flex flex-col gap-5 sm:gap-7"
          >
            {children}
          </main>

          {/* Footer Disclaimer */}
          <footer className="w-full border-t border-slate-900/[0.08] dark:border-white/10 py-5 mt-auto shrink-0 bg-[#f6f7f5] dark:bg-[#0e151d]">
            <p className="text-xs text-slate-600 dark:text-slate-400 text-center leading-relaxed px-4 text-pretty">
              Disclaimer: The information listed in this acronym directory represents public reference material gathered for educational purposes.
            </p>
            <p
              className="mt-1.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-0.5 text-xs text-slate-600 dark:text-slate-400 px-4"
              id="footer-meta"
            >
              <span className="py-1.5">Last updated {lastUpdated}</span>
              <a
                href={siteConfig.correctionUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="py-1.5 inline-block underline underline-offset-2 hover:text-slate-900 dark:hover:text-slate-200 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50 focus-visible:rounded"
              >
                Report a mistake
              </a>
              <a
                href={siteConfig.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="py-1.5 inline-block underline underline-offset-2 hover:text-slate-900 dark:hover:text-slate-200 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50 focus-visible:rounded"
              >
                Source on GitHub
              </a>
            </p>
          </footer>
        </div>
        <ServiceWorkerRegister />
        {umamiSrc && umamiWebsiteId && (
          <Script
            src={umamiSrc}
            data-website-id={umamiWebsiteId}
            strategy="afterInteractive"
          />
        )}
      </body>
    </html>
  );
}
