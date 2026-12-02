"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Download, MoreVertical, Share, X } from "lucide-react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

type InstallWindow = Window & {
  __esumbongInstallPrompt?: BeforeInstallPromptEvent;
};

function getInstallPrompt() {
  return (window as InstallWindow).__esumbongInstallPrompt ?? null;
}

function clearInstallPrompt() {
  delete (window as InstallWindow).__esumbongInstallPrompt;
}

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos() {
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
}

function isAndroid() {
  return /android/i.test(window.navigator.userAgent);
}

function isMobileDevice() {
  return /android|iphone|ipad|ipod|iemobile|opera mini|mobile/i.test(
    window.navigator.userAgent,
  );
}

export function InstallPrompt() {
  const promptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    if (isStandalone()) {
      const timer = window.setTimeout(() => setInstalled(true), 0);
      return () => window.clearTimeout(timer);
    }

    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      const installEvent = event as BeforeInstallPromptEvent;
      promptRef.current = installEvent;
      (window as InstallWindow).__esumbongInstallPrompt = installEvent;
      setShowHelp(false);
      setVisible(true);
    };

    const handleAvailable = () => {
      const captured = getInstallPrompt();
      if (!captured) return;
      promptRef.current = captured;
      setShowHelp(false);
      setVisible(true);
    };

    const handleInstalled = () => {
      setInstalled(true);
      setVisible(false);
      promptRef.current = null;
      clearInstallPrompt();
    };

    const openPrompt = (promptEvent: BeforeInstallPromptEvent) => {
      promptRef.current = promptEvent;
      void promptEvent
        .prompt()
        .then(async () => {
          const choice = await promptEvent.userChoice;
          promptRef.current = null;
          clearInstallPrompt();
          if (choice.outcome === "accepted") setInstalled(true);
          setVisible(false);
        })
        .catch(() => {
          // The prompt may already have been used (or be unavailable on this
          // browser), so fall back to the manual instructions.
          setShowHelp(true);
          setVisible(true);
        });
    };

    const handleManualInstall = () => {
      const promptEvent = promptRef.current ?? getInstallPrompt();
      if (promptEvent) {
        openPrompt(promptEvent);
        return;
      }
      setShowHelp(true);
      setVisible(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);
    window.addEventListener("esumbong:installavailable", handleAvailable);
    window.addEventListener("esumbong:install", handleManualInstall);

    const timers: number[] = [];

    // Android can fire beforeinstallprompt before React hydrates; the inline
    // capture in the root layout stores it on window for us to pick up here.
    const captured = getInstallPrompt();
    if (captured) {
      promptRef.current = captured;
      timers.push(window.setTimeout(() => setVisible(true), 0));
    } else if (isMobileDevice()) {
      // Many mobile browsers never fire the event (iOS has no API at all, and
      // Android only fires it when every installability check passes). Show
      // the manual Add to Home screen instructions instead of nothing.
      timers.push(
        window.setTimeout(() => {
          if (!isStandalone()) {
            setShowHelp(true);
            setVisible(true);
          }
        }, 1200),
      );
    }

    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
      window.removeEventListener("esumbong:installavailable", handleAvailable);
      window.removeEventListener("esumbong:install", handleManualInstall);
    };
  }, []);

  const install = async () => {
    const promptEvent = promptRef.current ?? getInstallPrompt();
    if (!promptEvent) {
      setShowHelp(true);
      return;
    }

    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      promptRef.current = null;
      clearInstallPrompt();
      if (choice.outcome === "accepted") {
        setInstalled(true);
      }
      setVisible(false);
    } catch {
      setShowHelp(true);
      setVisible(true);
    }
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

            {showHelp ? (
              <div className="mt-2 rounded-lg bg-slate-50 p-2.5 text-[11px] leading-4 text-slate-600">
                {isIos() ? (
                  <>
                    <p className="flex items-center gap-1.5 font-semibold text-slate-800">
                      <Share className="h-3.5 w-3.5" /> Add to Home Screen
                    </p>
                    <p className="mt-1">
                      In Safari, tap the Share button, then choose{" "}
                      <span className="font-semibold">Add to Home Screen</span>.
                    </p>
                  </>
                ) : isAndroid() ? (
                  <>
                    <p className="flex items-center gap-1.5 font-semibold text-slate-800">
                      <MoreVertical className="h-3.5 w-3.5" /> Install from your
                      browser menu
                    </p>
                    <p className="mt-1">
                      Open the browser menu (⋮), then choose{" "}
                      <span className="font-semibold">Install app</span> or{" "}
                      <span className="font-semibold">Add to Home screen</span>.
                    </p>
                  </>
                ) : (
                  <p>
                    Open your browser menu and choose{" "}
                    <span className="font-semibold">Add to Home screen</span>.
                  </p>
                )}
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
