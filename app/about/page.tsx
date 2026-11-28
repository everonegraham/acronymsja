import type { Metadata } from "next";
import About from "../components/About";
import { pageMetadata } from "../lib/site";

export const metadata: Metadata = pageMetadata({
  title: "About",
  description:
    "About Acronyms JA — a simple, searchable directory of Jamaican acronyms and abbreviations with full names, established years, and descriptions.",
  path: "/about",
});

export default function AboutPage() {
  return <About />;
}
