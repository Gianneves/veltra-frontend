"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import {
  getCoachUpdates,
  markCoachUpdatesSeen,
} from "@/lib/api/coach-updates";
import type { CoachUpdateItem } from "@/lib/api/types";

interface CoachUpdatesContextValue {
  hasUnread: boolean;
  markSeen: (items: CoachUpdateItem[]) => Promise<void>;
}

const CoachUpdatesContext = createContext<CoachUpdatesContextValue | null>(
  null,
);

export function CoachUpdatesProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [hasUnread, setHasUnread] = useState(false);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const status = await getCoachUpdates();
        if (active) setHasUnread(status.hasUnread);
      } catch {
        if (active) setHasUnread(false);
      }
    };

    const onFocus = () => {
      void load();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void load();
      }
    };

    void load();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      active = false;
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [pathname]);

  const markSeen = useCallback(async (items: CoachUpdateItem[]) => {
    if (items.length === 0) return;
    try {
      const status = await markCoachUpdatesSeen(items);
      setHasUnread(status.hasUnread);
    } catch {
      // Falha ao marcar visto não apaga o conteúdo exibido nem bloqueia a tela.
    }
  }, []);

  return (
    <CoachUpdatesContext.Provider value={{ hasUnread, markSeen }}>
      {children}
    </CoachUpdatesContext.Provider>
  );
}

export function useCoachUpdates(): CoachUpdatesContextValue {
  const ctx = useContext(CoachUpdatesContext);
  if (!ctx) {
    throw new Error("useCoachUpdates must be used within CoachUpdatesProvider");
  }
  return ctx;
}
