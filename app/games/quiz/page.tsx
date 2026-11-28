import type { Metadata } from "next";
import Quiz from "../../components/Quiz";
import GamePageShell from "../../components/GamePageShell";
import { pageMetadata } from "../../lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Quiz",
  description:
    "Multiple-choice quiz on Jamaican acronyms — we show an acronym, you pick what it stands for. Ten questions a round.",
  path: "/games/quiz",
});

export default function QuizPage() {
  return (
    <GamePageShell>
      <Quiz />
    </GamePageShell>
  );
}
