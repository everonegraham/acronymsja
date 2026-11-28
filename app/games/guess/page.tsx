import type { Metadata } from "next";
import Guess from "../../components/Guess";
import GamePageShell from "../../components/GamePageShell";
import { pageMetadata } from "../../lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Guess",
  description:
    "Fill-in-the-blanks game on Jamaican acronyms — read the clue and guess the missing letters, with the full name available if you get stuck.",
  path: "/games/guess",
});

export default function GuessPage() {
  return (
    <GamePageShell>
      <Guess />
    </GamePageShell>
  );
}
