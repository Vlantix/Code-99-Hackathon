export type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

type InstallWindow = Window & {
  __esumbongInstallPrompt?: BeforeInstallPromptEvent;
};

export function getInstallPrompt() {
  return (window as InstallWindow).__esumbongInstallPrompt ?? null;
}

export function clearInstallPrompt() {
  delete (window as InstallWindow).__esumbongInstallPrompt;
}

export function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function isIos() {
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
}

export function isAndroid() {
  return /android/i.test(window.navigator.userAgent);
}

export function isMobileDevice() {
  return /android|iphone|ipad|ipod|iemobile|opera mini|mobile/i.test(
    window.navigator.userAgent,
  );
}

/**
 * Opens the browser's native install dialog when one was captured.
 * Returns false when the browser gave us no prompt to redeem (iOS Safari,
 * Firefox, an already-installed app, or a prompt that was already used).
 */
export async function promptInstall() {
  const captured = getInstallPrompt();
  if (!captured) return false;

  try {
    await captured.prompt();
    await captured.userChoice;
    return true;
  } catch {
    return true;
  } finally {
    clearInstallPrompt();
  }
}
