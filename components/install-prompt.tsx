"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";
import {
  type BeforeInstallPromptEvent,
  getInstallPrompt,
  isAndroid,
  isIos,
  isMobileDevice,
  isStandalone,
  promptInstall,
} from "@/lib/pwa-install";

const DISMISS_KEY = "esumbong:install-dismissed";

/**
 * Slim install strip for the landing page. It is mounted only by `app/page.tsx`,
 * so it never appears over the dashboard or any other route; the dashboard
 * exposes installation through the sidebar's "Install app" button instead.
 */
export function InstallPrompt() {
  const [visible, setVisible] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    if (isStandalone()) return;

    const markDismissed = () => {
      try {
        window.sessionStorage.setItem(DISMISS_KEY, "1");
      } catch {
        // Private mode: dismissal just won't survive a reload.
      }
    };

    const dismissed = (() => {
      try {
        return window.sessionStorage.getItem(DISMISS_KEY) === "1";
      } catch {
        return false;
      }
    })();

    if (dismissed) return;

    const show = (help: boolean) => {
      setShowHelp(help);
      setVisible(true);
    };

    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      (window as Window & { __esumbongInstallPrompt?: BeforeInstallPromptEvent })
        .__esumbongInstallPrompt = event as BeforeInstallPromptEvent;
      show(false);
    };

    const handleInstalled = () => {
      markDismissed();
      setVisible(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);

    // Android can fire beforeinstallprompt before React hydrates; the inline
    // capture in the root layout already stored it on window. iOS has no
    // install API, so mobile browsers fall back to the manual instructions.
    const captured = getInstallPrompt();
    let timer: number | undefined;
    if (captured || isMobileDevice()) {
      timer = window.setTimeout(
        () => {
          if (isStandalone()) return;
          show(!captured);
        },
        captured ? 0 : 1200,
      );
    }

    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    try {
      window.sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Private mode: dismissal just won't survive a reload.
    }
    setVisible(false);
  };

  const install = async () => {
    await promptInstall();
    dismiss();
  };

  return (
    <div className="border-b border-[#1E293B] bg-[#0F172A] text-slate-300">
      <div className="mx-auto flex max-w-6xl items-center gap-2.5 px-4 py-2 sm:gap-3 sm:px-6">
        <Image
          src="/brand-emblem.png"
          alt=""
          width={24}
          height={24}
          className="h-6 w-6 shrink-0 rounded object-contain"
        />

        <p className="min-w-0 flex-1 text-[12px] leading-4 sm:text-[12.5px]">
          {showHelp ? (
            isIos() ? (
              <span className="inline-flex flex-wrap items-center gap-1">
                In Safari, tap
                <Share className="inline h-3.5 w-3.5" />
                Share, then
                <span className="font-semibold text-white">
                  Add to Home Screen
                </span>
                .
              </span>
            ) : (
              <span>
                Open the browser menu and choose{" "}
                <span className="font-semibold text-white">
                  {isAndroid() ? "Install app" : "Add to Home screen"}
                </span>
                .
              </span>
            )
          ) : (
            <>
              <span className="font-semibold text-white">Install eSumbong</span>
              <span className="hidden sm:inline">
                {" "}
                — quicker reporting and updates from your home screen.
              </span>
            </>
          )}
        </p>

        {!showHelp && (
          <button
            type="button"
            onClick={() => void install()}
            className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md bg-white px-2.5 text-[11.5px] font-semibold text-[#0F172A] transition hover:bg-slate-100 active:scale-[0.98]"
          >
            <Download className="h-3.5 w-3.5" />
            Install
          </button>
        )}

        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss install prompt"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
