import Link from "next/link";
import { ArrowLeft } from "lucide-react";

// Wraps an individual game page with a "back to the hub" link. Server component —
// no interactivity of its own; the game it wraps brings its own client logic.
export default function GamePageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full">
      <div className="w-full max-w-xl mx-auto">
        <Link
          href="/games"
          className="group inline-flex items-center gap-1.5 min-h-[44px] py-2 -my-2 pl-1 pr-2 -ml-1 rounded-md text-sm sm:text-xs font-bold text-slate-600 hover:text-[#2a4d69] dark:text-slate-400 dark:hover:text-[#8ab8dc] transition-[color,transform,scale] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
          id="games-back-btn"
        >
          <ArrowLeft
            className="h-3.5 w-3.5 transition-transform duration-150 group-hover:-translate-x-0.5"
            aria-hidden="true"
          />
          All games
        </Link>
      </div>
      <div className="mt-4">{children}</div>
    </div>
  );
}
