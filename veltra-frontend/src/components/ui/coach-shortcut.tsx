"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCoachUpdates } from "@/hooks/use-coach-updates";

export function CoachShortcut() {
  const pathname = usePathname();
  const { hasUnread } = useCoachUpdates();

  if (pathname === "/coach/chat") return null;

  return (
    <Link
      href="/coach/chat"
      aria-label="Falar com o coach"
      title="Falar com o coach"
      className="fixed bottom-6 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-full border border-surface-container-high bg-surface-container-lowest shadow-lg transition-shadow hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <img
        src="/images/avatar-coach.svg"
        alt=""
        className="h-12 w-12 rounded-full"
      />
      {hasUnread && (
        <span
          role="status"
          title="O coach tem uma novidade para você."
          className="pointer-events-none absolute right-0.5 top-0.5 h-3.5 w-3.5 rounded-full border-2 border-surface-container-lowest bg-primary"
        >
          <span className="sr-only">
            O coach tem uma novidade para você.
          </span>
        </span>
      )}
    </Link>
  );
}
