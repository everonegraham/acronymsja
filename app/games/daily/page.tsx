import type { Metadata } from "next";
import Daily from "../../components/Daily";
import GamePageShell from "../../components/GamePageShell";

export const metadata: Metadata = {
  title: "Daily Puzzle",
  description:
    "The hardcore daily puzzle — one Jamaican acronym a day, the same for everyone. Just a clue, with no letters or blanks. Three guesses to name it.",
  alternates: { canonical: "/games/daily" },
};

export default function DailyPage() {
  return (
    <GamePageShell>
      <Daily />
    </GamePageShell>
  );
}
