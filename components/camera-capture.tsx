"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Image as ImageIcon, Loader2, ShieldCheck, X } from "lucide-react";

const ACCEPT = "image/jpeg,image/png,image/webp";

type CameraStatus = "starting" | "ready" | "live" | "blocked" | "unsupported";

/**
 * A camera the resident lands on directly instead of the browser's file picker.
 * Permission is asked for from a tap, so the browser prompt appears straight
 * away and the live view is the primary path. The device camera and the photo
 * library stay one tap away because in-app capture is unavailable on plain
 * http and when camera permission is refused.
 */
export function CameraCapture({
  open,
  onClose,
  onCapture,
}: {
  open: boolean;
  onClose: () => void;
  onCapture: (file: File) => void;
}) {
  // Mounted only while open, so each visit starts from a fresh stream and a
  // fresh status without any state juggling on open/close.
  if (!open) return null;

  return <CameraStage onClose={onClose} onCapture={onCapture} />;
}

function CameraStage({
  onClose,
  onCapture,
}: {
  onClose: () => void;
  onCapture: (file: File) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const deviceInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mountedRef = useRef(true);
  const [status, setStatus] = useState<CameraStatus>(() =>
    // getUserMedia is missing outside a secure context (plain http on a LAN IP).
    typeof navigator !== "undefined" && navigator.mediaDevices
      ? "starting"
      : "unsupported",
  );
  const [shutterBusy, setShutterBusy] = useState(false);

  const startCamera = useCallback(async () => {
    const mediaDevices = navigator.mediaDevices;
    if (!mediaDevices) {
      setStatus("unsupported");
      return;
    }

    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setStatus("starting");

    try {
      const stream = await mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });

      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        void video.play().catch(() => undefined);
      }
      setStatus("live");
    } catch {
      if (mountedRef.current) setStatus("blocked");
    }
  }, []);

  // Release the camera whenever the overlay goes away.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, []);

  // Skip the tap when the site already holds camera permission; otherwise show
  // the allow step so the browser prompt is triggered by a real gesture.
  useEffect(() => {
    if (!navigator.mediaDevices) return;

    let cancelled = false;

    const checkPermission = async () => {
      try {
        const permission = await navigator.permissions.query({
          name: "camera" as PermissionName,
        });
        if (cancelled) return;
        if (permission.state === "granted") {
          void startCamera();
          return;
        }
      } catch {
        // The Permissions API may not know "camera"; fall back to the tap.
      }
      if (!cancelled) setStatus("ready");
    };

    void checkPermission();

    return () => {
      cancelled = true;
    };
  }, [startCamera]);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  const takePhoto = useCallback(async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;

    setShutterBusy(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext("2d");
      if (!context) return;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.9),
      );
      if (!blob) return;

      onCapture(
        new File([blob], `sumbong-${Date.now()}.jpg`, { type: "image/jpeg" }),
      );
    } finally {
      setShutterBusy(false);
    }
  }, [onCapture]);

  const pickFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (file) onCapture(file);
  };

  const live = status === "live";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Take a photo"
      className="fixed inset-0 z-[60] flex justify-center overflow-hidden bg-black"
    >
      <input
        ref={deviceInputRef}
        type="file"
        accept={ACCEPT}
        capture="environment"
        onChange={pickFile}
        className="hidden"
        tabIndex={-1}
        aria-hidden
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept={ACCEPT}
        onChange={pickFile}
        className="hidden"
        tabIndex={-1}
        aria-hidden
      />

      {/* Sized to the visible viewport, so the shutter never sits under the
          mobile browser's toolbar and nothing spills past the safe areas. */}
      <div className="flex h-[100dvh] max-h-[100dvh] w-full max-w-lg flex-col">
        <div className="flex shrink-0 items-center justify-between gap-3 px-4 pb-2 pt-[calc(0.75rem+env(safe-area-inset-top))]">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/55">
            Camera
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close camera"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative min-h-0 flex-1 overflow-hidden bg-[#0b1220]">
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className={`h-full w-full object-cover transition-opacity ${
              live ? "opacity-100" : "opacity-0"
            }`}
          />

          {live && (
            <p className="pointer-events-none absolute inset-x-0 top-3 text-center text-[11px] font-medium text-white/70">
              Point at the issue and tap the shutter
            </p>
          )}

          {!live && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 overflow-y-auto px-6 py-6 text-center">
              {status === "starting" && (
                <>
                  <Loader2 className="h-6 w-6 animate-spin text-white/70" />
                  <p className="text-xs text-white/70">Starting the camera…</p>
                </>
              )}

              {status === "ready" && (
                <>
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10">
                    <ShieldCheck className="h-6 w-6 text-white" />
                  </span>
                  <p className="text-sm font-semibold text-white">
                    Allow camera access
                  </p>
                  <p className="max-w-[17rem] text-[11.5px] leading-5 text-white/60">
                    One tap opens the camera and your browser asks to use it.
                    The photo stays inside this report.
                  </p>
                  <button
                    type="button"
                    onClick={() => void startCamera()}
                    className="mt-2 inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-slate-900 transition hover:bg-white/90 active:scale-[0.98]"
                  >
                    <Camera className="h-4 w-4" />
                    Allow camera
                  </button>
                  <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    className="text-[11.5px] font-medium text-white/55 underline-offset-4 transition hover:text-white hover:underline"
                  >
                    Or choose a photo instead
                  </button>
                </>
              )}

              {(status === "blocked" || status === "unsupported") && (
                <>
                  <Camera className="h-8 w-8 text-white/45" />
                  <p className="text-sm font-semibold text-white">
                    {status === "blocked"
                      ? "Camera access is blocked"
                      : "This browser cannot show the camera here"}
                  </p>
                  <p className="max-w-[18rem] text-[11.5px] leading-5 text-white/55">
                    {status === "blocked"
                      ? "Allow the camera for this site in your browser settings, then tap Try again — or use your phone's own camera. The photo still lands in this report."
                      : "Use your phone's own camera or pick a photo — it still lands in this report."}
                  </p>
                  <div className="mt-1 flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => void startCamera()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-semibold text-slate-900 transition hover:bg-white/90"
                    >
                      Try again
                    </button>
                    <button
                      type="button"
                      onClick={() => deviceInputRef.current?.click()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/25 px-3.5 text-xs font-semibold text-white transition hover:bg-white/10"
                    >
                      <Camera className="h-4 w-4" />
                      Use device camera
                    </button>
                    <button
                      type="button"
                      onClick={() => galleryInputRef.current?.click()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/25 px-3.5 text-xs font-semibold text-white transition hover:bg-white/10"
                    >
                      <ImageIcon className="h-4 w-4" />
                      Choose a photo
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-4 px-6 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 sm:px-8 sm:pt-4">
          <button
            type="button"
            onClick={() => galleryInputRef.current?.click()}
            aria-label="Choose a photo from your library"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
          >
            <ImageIcon className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => void takePhoto()}
            disabled={!live || shutterBusy}
            aria-label="Take photo"
            className="flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-white/90 bg-white/15 transition active:scale-95 disabled:opacity-40 sm:h-[68px] sm:w-[68px]"
          >
            {shutterBusy ? (
              <Loader2 className="h-6 w-6 animate-spin text-white" />
            ) : (
              <span className="h-12 w-12 rounded-full bg-white sm:h-[52px] sm:w-[52px]" />
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              live ? deviceInputRef.current?.click() : void startCamera()
            }
            aria-label={live ? "Use the device camera" : "Allow the camera"}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
          >
            <Camera className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
