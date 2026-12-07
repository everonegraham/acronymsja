import type { Metadata } from "next";
import Daily from "../../components/Daily";
import GamePageShell from "../../components/GamePageShell";
import { pageMetadata } from "../../lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Daily Puzzle",
  description:
    "The hardcore daily puzzle — one Jamaican acronym a day, the same for everyone. Just a clue, with no letters or blanks. Three guesses to name it.",
  path: "/games/daily",
  image: "/games/daily/opengraph-image",
  twitterImage: "/games/daily/twitter-image",
  imageAlt: "Acronyms JA Daily Puzzle — One Jamaican acronym a day",
});

export default function DailyPage() {
  return (
    <GamePageShell>
      <Daily />
    </GamePageShell>
  );
}
