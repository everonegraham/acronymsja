import type { Metadata } from "next";
import Games from "../components/Games";
import { pageMetadata } from "../lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Games",
  description:
    "Test how well you know Jamaican acronyms — play the Quiz, the Guess fill-in-the-blanks game, or the Daily Puzzle.",
  path: "/games",
});

export default function GamesPage() {
  return <Games />;
}
