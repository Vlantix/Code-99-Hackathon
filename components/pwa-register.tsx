"use client";

import { useEffect, useState } from "react";
import { RefreshCw, X } from "lucide-react";

export function PwaRegister() {
  const [updateAvailable, setUpdateAvailable] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;

    let active = true;
    let hadController = Boolean(navigator.serviceWorker.controller);
    const handleControllerChange = () => {
      if (hadController && active) setUpdateAvailable(true);
      hadController = true;
    };
    navigator.serviceWorker.addEventListener(
      "controllerchange",
      handleControllerChange,
    );

    void navigator.serviceWorker
      .register("/sw.js", { updateViaCache: "none" })
      .then(async (registration) => {
        if (!active) return;
        if (registration.waiting && navigator.serviceWorker.controller) {
          setUpdateAvailable(true);
        }
        await registration.update();
      })
      .catch(() => {
        // Registration failure is non-fatal; the app still works online.
      });

    return () => {
      active = false;
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        handleControllerChange,
      );
    };
  }, []);

  if (!updateAvailable) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-3 top-[calc(env(safe-area-inset-top)+0.75rem)] z-[100] mx-auto flex max-w-md items-center gap-3 rounded-xl border border-blue-200 bg-white p-3 text-slate-800 shadow-xl"
    >
      <span className="min-w-0 flex-1 text-xs font-medium leading-5">
        A new eSumbong version is ready.
      </span>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white hover:bg-blue-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
      >
        <RefreshCw className="h-3.5 w-3.5" />
        Refresh app
      </button>
      <button
        type="button"
        onClick={() => setUpdateAvailable(false)}
        aria-label="Dismiss app update message"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
