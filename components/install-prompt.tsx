"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Download, Share, X } from "lucide-react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos() {
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
}

export function InstallPrompt() {
  const promptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [showIosHelp, setShowIosHelp] = useState(false);

  useEffect(() => {
    if (isStandalone()) {
      const timer = window.setTimeout(() => setInstalled(true), 0);
      return () => window.clearTimeout(timer);
    }

    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      promptRef.current = event as BeforeInstallPromptEvent;
      setVisible(true);
    };

    const handleInstalled = () => {
      setInstalled(true);
      setVisible(false);
      promptRef.current = null;
    };

    const handleManualInstall = () => {
      const promptEvent = promptRef.current;
      if (promptEvent) {
        void promptEvent.prompt();
        setVisible(false);
        return;
      }
      setShowIosHelp(isIos());
      setVisible(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);
    window.addEventListener("esumbong:install", handleManualInstall);

    // iOS has no install prompt API, so surface the manual Share instructions.
    const iosTimer = isIos()
      ? window.setTimeout(() => setVisible(true), 600)
      : undefined;

    return () => {
      if (iosTimer !== undefined) window.clearTimeout(iosTimer);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
      window.removeEventListener("esumbong:install", handleManualInstall);
    };
  }, []);

  const install = async () => {
    const promptEvent = promptRef.current;
    if (!promptEvent) {
      setShowIosHelp(true);
      return;
    }

    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    promptRef.current = null;
    if (choice.outcome === "accepted") {
      setInstalled(true);
    }
    setVisible(false);
  };

  if (installed || !visible) return null;

  return (
    <div className="fixed inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-40 sm:inset-x-auto sm:bottom-4 sm:right-4 sm:w-[22rem]">
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_16px_40px_rgba(15,23,42,0.18)]">
        <div className="flex items-start gap-3 p-3.5">
          <Image
            src="/brand-emblem.png"
            alt=""
            width={48}
            height={48}
            className="h-12 w-12 shrink-0 rounded-lg object-contain"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold text-slate-900">Install eSumbong</p>
            <p className="mt-0.5 text-[11.5px] leading-4 text-slate-500">
              Add it to your home screen for faster reporting and updates.
            </p>

            {showIosHelp ? (
              <div className="mt-2 rounded-lg bg-slate-50 p-2.5 text-[11px] leading-4 text-slate-600">
                <p className="flex items-center gap-1.5 font-semibold text-slate-800">
                  <Share className="h-3.5 w-3.5" /> Add to Home Screen
                </p>
                <p className="mt-1">
                  In Safari, tap the Share button, then choose{" "}
                  <span className="font-semibold">Add to Home Screen</span>.
                </p>
              </div>
            ) : (
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={install}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-[11.5px] font-semibold text-white shadow-sm transition hover:bg-blue-700 active:scale-[0.98]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Install app
                </button>
                <button
                  type="button"
                  onClick={() => setVisible(false)}
                  className="h-8 rounded-lg px-2.5 text-[11.5px] font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                >
                  Not now
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setVisible(false)}
            aria-label="Dismiss install prompt"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
