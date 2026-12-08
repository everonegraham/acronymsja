"use client";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

interface AlphabetBarProps {
  letterFirstIndex: Map<string, number>;
  onJumpToLetter: (letter: string) => void;
}

export default function AlphabetBar({
  letterFirstIndex,
  onJumpToLetter,
}: AlphabetBarProps) {
  return (
    <nav
      aria-label="Jump to letter"
      id="alpha-jump-bar"
      className="relative surface-card rounded-xl py-1 px-1.5"
    >
      <div className="w-full overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-0.5 w-max mx-auto pr-6 sm:pr-0">
          {ALPHABET.map((letter) => {
            const hasMatch = letterFirstIndex.has(letter);
            return (
              <button
                key={letter}
                type="button"
                disabled={!hasMatch}
                onClick={() => onJumpToLetter(letter)}
                aria-label={
                  hasMatch
                    ? `Jump to acronyms starting with ${letter}`
                    : `No acronyms starting with ${letter}`
                }
                className={`min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[28px] lg:min-w-[32px] shrink-0 rounded-lg font-mono text-xs font-bold tabular-nums transition-[background-color,color,transform] duration-150 ${
                  hasMatch
                    ? "text-[#2a4d69] hover:bg-[#f0f4f8] hover:text-[#1d354b] dark:text-[#8ab8dc] dark:hover:bg-white/8 dark:hover:text-white active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
                    : "text-slate-300 dark:text-slate-600 cursor-default"
                }`}
              >
                {letter}
              </button>
            );
          })}
        </div>
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-1 right-1 w-8 rounded-r-lg bg-gradient-to-l from-white dark:from-[#15202b] to-transparent sm:hidden"
      />
    </nav>
  );
}
