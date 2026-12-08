"use client";

import { useEffect, useSyncExternalStore } from "react";
import { WifiOff } from "lucide-react";

function subscribeOnlineStatus(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOnlineSnapshot() {
  return navigator.onLine;
}

function getServerOnlineSnapshot() {
  return true;
}

export default function ServiceWorkerRegister() {
  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerOnlineSnapshot,
  );

  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    const register = async () => {
      try {
        await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
          updateViaCache: "none",
        });
      } catch {
        // Silent failure if unsupported or blocked.
      }
    };

    void register();
  }, []);

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      id="offline-status-pill"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 sm:left-4 sm:translate-x-0 z-40 pointer-events-none max-w-[calc(100vw-2rem)]"
    >
      <div className="inline-flex items-center gap-2 rounded-full border border-slate-900/10 bg-white/95 px-3.5 py-2 text-xs font-medium text-slate-700 shadow-md backdrop-blur-md dark:border-white/12 dark:bg-[#15202b]/95 dark:text-slate-200 dark:shadow-black/40">
        <WifiOff
          className="h-3.5 w-3.5 shrink-0 text-[#2a4d69] dark:text-[#81b29a]"
          aria-hidden="true"
        />
        <span>Offline mode — directory and games still work</span>
      </div>
    </div>
  );
}
