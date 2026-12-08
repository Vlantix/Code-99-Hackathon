"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Upload,
  Camera,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  X,
  MapPin,
  FileCheck,
  AlertTriangle,
  Clock3,
  ShieldCheck,
  LocateFixed,
  Loader2,
} from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { ComplaintCategory } from "@/lib/types";
import {
  MAX_BARANGAY_MATCH_KM,
  formatAccuracy,
  getGrantedBrowserPosition,
  getBrowserPosition,
  nearestOption,
} from "@/lib/geo";
import { CategoryIcon, categoryConfig } from "@/components/category-icon";
import { MapPicker } from "@/components/map-picker";
import { CameraCapture } from "@/components/camera-capture";

export default function SubmitReportPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Whether the camera is open lives in the URL, so the bottom-bar camera button
  // can open it directly — even when the resident is already on this form.
  const cameraOpen = searchParams.get("camera") === "1";
  const openCamera = () =>
    router.replace("/reports/submit?camera=1", { scroll: false });
  const closeCamera = () => router.replace("/reports/submit", { scroll: false });
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [pin, setPin] = useState<{ latitude: number; longitude: number } | null>(
    null,
  );
  const [mapOpen, setMapOpen] = useState(false);
  const [barangays, setBarangays] = useState<
    {
      id: string;
      name: string;
      city: string | null;
      latitude: number | null;
      longitude: number | null;
    }[]
  >([]);
  const [selectedBarangayId, setSelectedBarangayId] = useState("");
  const [isLoadingBarangays, setIsLoadingBarangays] = useState(true);
  const [barangayLoadError, setBarangayLoadError] = useState<string | null>(null);
  const [locationBusy, setLocationBusy] = useState<
    "idle" | "locating" | "addressing"
  >("idle");
  const [detectNote, setDetectNote] = useState<string | null>(null);
  const [images, setImages] = useState<{ file: File; previewUrl: string }[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [photoAssistMessage, setPhotoAssistMessage] = useState<string | null>(null);
  const [isPhotoAssisting, setIsPhotoAssisting] = useState(false);
  const [photoDraft, setPhotoDraft] = useState<{
    title: string;
    description: string;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [stepError, setStepError] = useState<string | null>(null);
  const [createdReportId, setCreatedReportId] = useState<string | null>(null);
  const [createdCategory, setCreatedCategory] =
    useState<ComplaintCategory | null>(null);
  const previewUrls = useRef(new Set<string>());

  useEffect(
    () => () => {
      previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
      previewUrls.current.clear();
    },
    [],
  );

  useEffect(() => {
    let active = true;

    const loadBarangays = async () => {
      try {
        const response = await fetch("/api/barangays");
        const result: {
          barangays?: {
            id: string;
            name: string;
            city: string | null;
            latitude: number | null;
            longitude: number | null;
          }[];
          defaultBarangayId?: string | null;
          error?: string;
        } = await response.json();

        if (!response.ok || !result.barangays) {
          throw new Error(result.error ?? "Could not load available barangays.");
        }

        if (active) {
          setBarangays(result.barangays);
          // Only preselect the barangay saved on the profile. Guessing the first
          // active barangay would file reports into the wrong desk for every
          // resident whose barangay is not configured yet.
          setSelectedBarangayId(
            (current) => current || result.defaultBarangayId || "",
          );
        }
      } catch (error) {
        if (active) {
          setBarangayLoadError(
            error instanceof Error
              ? error.message
              : "Could not load available barangays.",
          );
        }
      } finally {
        if (active) setIsLoadingBarangays(false);
      }
    };

    void loadBarangays();

    return () => {
      active = false;
    };
  }, []);

  /**
   * Pick the barangay for a point: the nearest active barangay with a pin, or
   * the barangay named in the reverse-geocoded address when no pin is close.
   * The dropdown stays editable, so a specific barangay can always be chosen.
   */
  const resolveBarangay = async (
    point: { latitude: number | null; longitude: number | null },
    source: "device" | "map",
    accuracy?: number,
  ) => {
    if (typeof point.latitude !== "number" || typeof point.longitude !== "number") {
      return;
    }
    const prefix = source === "map" ? "From your map pin" : "Detected";
    // Show the GPS radius so a ±80 m reading is not mistaken for a street pin.
    const precision =
      typeof accuracy === "number" && Number.isFinite(accuracy)
        ? ` · ${formatAccuracy(accuracy)}`
        : "";
    setDetectNote(null);

    try {
      const response = await fetch("/api/barangays/detect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          latitude: point.latitude,
          longitude: point.longitude,
        }),
      });
      const payload = (await response.json()) as {
        barangay?: { id: string; name: string; city: string | null };
        distanceKm?: number | null;
        place?: { name: string | null; city: string | null } | null;
        error?: string;
      };

      if (response.ok && payload.barangay) {
        const found = payload.barangay;
        const label = `${found.name}${found.city ? `, ${found.city}` : ""}`;
        // Detection can add a barangay nobody had configured yet, so make sure
        // the option exists in the list before selecting it.
        setBarangays((current) =>
          current.some((barangay) => barangay.id === found.id)
            ? current
            : [
                ...current,
                {
                  id: found.id,
                  name: found.name,
                  city: found.city,
                  latitude: null,
                  longitude: null,
                },
              ],
        );
        setSelectedBarangayId(found.id);
        setDetectNote(
          typeof payload.distanceKm === "number"
            ? `${prefix}: ${label} · ${payload.distanceKm.toFixed(1)} km away${precision}.`
            : `${prefix}: ${label} (matched from the address)${precision}.`,
        );
        return;
      }

      // Server match failed: fall back to the pins this page already has, but
      // only when one is genuinely close. Otherwise leave the choice to the
      // resident instead of silently filing into a distant barangay.
      const nearest = nearestOption(point, barangays);
      if (nearest && nearest.km <= MAX_BARANGAY_MATCH_KM) {
        setSelectedBarangayId(nearest.option.id);
        setDetectNote(
          `${prefix}: ${nearest.option.name}${
            nearest.option.city ? `, ${nearest.option.city}` : ""
          } · ${nearest.km.toFixed(1)} km away${precision}.`,
        );
        return;
      }

      const place = payload.place
        ? [payload.place.name, payload.place.city].filter(Boolean).join(", ")
        : "";

      setDetectNote(
        place
          ? `That spot looks like ${place}, which is not set up in eSumbong yet. Ask an administrator to add it.`
          : nearest
            ? `The closest configured barangay is ${nearest.option.name} · ${nearest.km.toFixed(0)} km away, so this pin was not matched. Choose your barangay from the list.`
            : (payload.error ??
              "Could not match that point to a barangay. Choose one from the list."),
      );
    } catch {
      setDetectNote(
        "Could not match that point to a barangay. Choose one from the list.",
      );
    }
  };

  /**
   * Ask the server to name the address a point sits at. Best effort: the
   * resident can always type the address by hand, so a failure only notes it.
   */
  const fillAddressFromPoint = async (point: {
    latitude: number;
    longitude: number;
  }) => {
    try {
      const response = await fetch("/api/location/reverse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(point),
      });
      const payload = (await response.json()) as {
        address?: string;
        error?: string;
      };
      if (response.ok && payload.address) {
        setLocation(payload.address);
        return;
      }
    } catch {
      // Fall through to the manual-entry hint below.
    }
    setDetectNote(
      "We could not turn that spot into a street address. Type the address in the field above.",
    );
  };

  /** One tap opens the browser permission prompt and fills the report location. */
  const locateWithDevice = async () => {
    setDetectNote(null);
    setStepError(null);
    setLocationBusy("locating");
    try {
      const position = await getBrowserPosition();
      if (position.latitude === null || position.longitude === null) {
        throw new Error("Could not read a location from your device.");
      }

      const point = {
        latitude: position.latitude,
        longitude: position.longitude,
      };
      setPin(point);
      setLocationBusy("addressing");
      await fillAddressFromPoint(point);
      await resolveBarangay(point, "device");
    } catch (error) {
      setDetectNote(
        error instanceof Error
          ? error.message
          : "Could not get your location. Type an address or choose a spot on the map.",
      );
    } finally {
      setLocationBusy("idle");
    }
  };

  // Auto-detect category based on title / description
  const detectCategory = (): ComplaintCategory => {
    const text = `${title} ${description}`.toLowerCase();
    if (text.includes("flood") || text.includes("drain") || text.includes("canal") || text.includes("water overflow")) {
      return "flooding";
    }
    if (text.includes("wire") || text.includes("electric") || text.includes("power") || text.includes("blackout") || text.includes("post")) {
      return "electricity";
    }
    if (text.includes("road") || text.includes("pothole") || text.includes("sinkhole") || text.includes("crack") || text.includes("asphalt")) {
      return "road_damage";
    }
    if (text.includes("garbage") || text.includes("waste") || text.includes("trash") || text.includes("smell") || text.includes("litter")) {
      return "waste_management";
    }
    if (text.includes("water") || text.includes("pipe") || text.includes("leak") || text.includes("pressure")) {
      return "water_supply";
    }
    if (text.includes("tree") || text.includes("log") || text.includes("timber")) {
      return "illegal_logging";
    }
    if (text.includes("safe") || text.includes("danger") || text.includes("theft") || text.includes("threat")) {
      return "public_safety";
    }
    if (text.includes("noise") || text.includes("loud") || text.includes("sound")) {
      return "noise_complaint";
    }
    if (text.includes("bridge") || text.includes("building") || text.includes("wall") || text.includes("structure")) {
      return "infrastructure";
    }
    return "other";
  };

  const detectedCategory = detectCategory();

  const addImageFiles = (selectedFiles: File[]) => {
    setUploadError(null);

    if (images.length + selectedFiles.length > 5) {
      setUploadError("Attach no more than 5 images.");
      return false;
    }

    const invalidFile = selectedFiles.find(
      (file) =>
        !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
        file.size > 10 * 1024 * 1024,
    );
    if (invalidFile) {
      setUploadError("Use JPG, PNG, or WEBP images under 10 MB each.");
      return false;
    }

    const newImages = selectedFiles.map((file) => {
      const previewUrl = URL.createObjectURL(file);
      previewUrls.current.add(previewUrl);
      return { file, previewUrl };
    });
    setImages((previous) => [...previous, ...newImages]);
    return selectedFiles.length > 0;
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.currentTarget.files ?? []);
    e.currentTarget.value = "";
    addImageFiles(selectedFiles);
  };

  const draftFromPhoto = async (file: File) => {
    setIsPhotoAssisting(true);
    setPhotoAssistMessage("Reading the photo and drafting report details…");

    try {
      let analysisImage = file;
      try {
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(1, 1440 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Could not prepare the photo for analysis.");
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, "image/jpeg", 0.8),
        );
        if (blob) {
          analysisImage = new File([blob], "report-photo.jpg", {
            type: "image/jpeg",
          });
        }
      } catch {
        // Send the original if the browser cannot decode/resize this format.
      }

      const body = new FormData();
      body.set("image", analysisImage);
      const response = await fetch("/api/reports/draft-from-image", {
        method: "POST",
        body,
      });
      const result = (await response.json()) as {
        title?: string;
        description?: string;
        error?: string;
      };
      if (!response.ok || !result.title || !result.description) {
        throw new Error(result.error ?? "Could not draft a description from this photo.");
      }

      const draft = { title: result.title, description: result.description };
      setPhotoDraft(draft);
      setTitle((current) => current.trim() ? current : draft.title);
      setDescription((current) => current.trim() ? current : draft.description);
      setPhotoAssistMessage(
        "AI draft ready. Blank fields were filled; review and edit everything before submitting.",
      );
    } catch (error) {
      setPhotoAssistMessage(
        error instanceof Error
          ? `${error.message} You can still write the report yourself.`
          : "AI could not read this photo. You can still write the report yourself.",
      );
    } finally {
      setIsPhotoAssisting(false);
    }
  };

  const handleCapturedPhoto = (file: File) => {
    closeCamera();
    if (!addImageFiles([file])) return;

    setStepError(null);
    void locateWithDevice();
    void draftFromPhoto(file);
  };

  const removeImage = (indexToRemove: number) => {
    const image = images[indexToRemove];
    if (image) {
      URL.revokeObjectURL(image.previewUrl);
      previewUrls.current.delete(image.previewUrl);
    }
    setImages(images.filter((_, index) => index !== indexToRemove));
  };

  const clearImages = () => {
    images.forEach(({ previewUrl }) => {
      URL.revokeObjectURL(previewUrl);
      previewUrls.current.delete(previewUrl);
    });
    setImages([]);
    setUploadError(null);
  };

  /**
   * The first field that would block submission, named so the resident knows
   * exactly what to fix instead of re-checking four fields at once.
   */
  const firstMissingDetail = (): string | null => {
    if (title.trim().length < 5) {
      return "Add a report title of at least 5 characters.";
    }
    if (description.trim().length < 10) {
      return "Add a description of at least 10 characters.";
    }
    if (location.trim().length < 3) {
      return "Add the exact location: a street, purok, or nearby landmark.";
    }
    if (!selectedBarangayId) {
      return isLoadingBarangays
        ? "Barangays are still loading. Pick yours in a moment, then continue."
        : "Select the barangay where the issue happened.";
    }
    return null;
  };

  const handleNext = () => {
    setStepError(null);
    if (currentStep === 1) {
      const missing = firstMissingDetail();
      if (missing) {
        setStepError(missing);
        return;
      }
    }
    setCurrentStep((prev) => Math.min(3, prev + 1));
  };

  const handleBack = () => {
    setCurrentStep((prev) => Math.max(1, prev - 1));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmissionError(null);

    // Details can be edited (or cleared) after leaving step 1, so the same
    // check runs here instead of letting the server answer with a generic 400.
    const missing = firstMissingDetail();
    if (missing) {
      setStepError(missing);
      setCurrentStep(1);
      return;
    }

    setIsSubmitting(true);

    try {
      const formData = new FormData();
      formData.set("title", title);
      formData.set("description", description);
      formData.set("address", location);
      formData.set("barangay_id", selectedBarangayId);
      formData.set("category", detectedCategory);

      // A spot the resident placed on the map wins: it is exact, while a device
      // fix can be off by hundreds of metres on a laptop or indoors.
      if (pin) {
        formData.set("latitude", String(pin.latitude));
        formData.set("longitude", String(pin.longitude));
      } else {
        // Otherwise reuse a permission the resident already granted.
        const fix = await getGrantedBrowserPosition();
        if (fix && fix.latitude !== null && fix.longitude !== null) {
          formData.set("latitude", String(fix.latitude));
          formData.set("longitude", String(fix.longitude));
        }
      }

      images.forEach(({ file }) => formData.append("files", file));

      const response = await fetch("/api/reports", {
        method: "POST",
        body: formData,
      });
      let result: { id?: string; category?: string; error?: string };
      try {
        result = await response.json();
      } catch {
        throw new Error("The server returned an invalid response.");
      }

      if (!response.ok || !result.id) {
        throw new Error(result.error ?? "Could not submit your report.");
      }

      setCreatedReportId(result.id);
      setCreatedCategory(
        result.category && categoryConfig[result.category as ComplaintCategory]
          ? (result.category as ComplaintCategory)
          : detectedCategory,
      );
      setShowSuccessDialog(true);
    } catch (error) {
      setSubmissionError(
        error instanceof Error ? error.message : "Could not submit your report.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const progressPercentage = (currentStep / 3) * 100;

  return (
    <div className="mx-auto max-w-6xl space-y-6 animate-fade-in pb-16">
      <header className="relative overflow-hidden rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 via-white to-white p-5 shadow-sm sm:p-7">
        <div className="pointer-events-none absolute -right-8 -top-12 h-44 w-44 rounded-full bg-blue-100/50 blur-3xl" />
        <div className="relative flex items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-blue-700">
                Community reporting
              </span>
              <Badge
                variant="outline"
                className="gap-1 border-blue-200 bg-white/80 text-[11px] font-bold text-blue-700"
              >
                <ShieldCheck className="h-3 w-3" />
                Human reviewed
              </Badge>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl lg:text-4xl">
              Submit Incident Report
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">
              Share what happened and where. Local response teams will review
              your report and route it to the right office.
            </p>
          </div>
          <div className="hidden shrink-0 items-center gap-3 rounded-xl border border-white bg-white/80 px-4 py-3 shadow-sm md:flex">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
              <Clock3 className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-xs font-bold text-slate-800">
                3 simple steps
              </span>
              <span className="mt-0.5 block text-[11px] text-slate-500">
                Usually under 3 minutes
              </span>
            </span>
          </div>
        </div>
      </header>

      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {["Describe issue", "Add evidence", "Review & submit"].map(
            (label, index) => {
              const step = index + 1;
              const isComplete = currentStep > step;
              const isCurrent = currentStep === step;

              return (
                <div
                  key={label}
                  aria-current={isCurrent ? "step" : undefined}
                  className={`flex min-w-0 items-center gap-2 rounded-lg border px-2.5 py-2 sm:gap-3 sm:px-3 ${
                    isCurrent
                      ? "border-blue-200 bg-blue-50"
                      : isComplete
                        ? "border-blue-100 bg-blue-50/60"
                        : "border-transparent bg-slate-50"
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                      isCurrent
                        ? "bg-blue-600 text-white"
                        : isComplete
                          ? "bg-blue-600 text-white"
                          : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {isComplete ? <CheckCircle2 className="h-4 w-4" /> : step}
                  </span>
                  <span
                    className={`truncate text-[11px] font-bold sm:text-xs ${
                      isCurrent
                        ? "text-blue-800"
                        : isComplete
                          ? "text-blue-800"
                          : "text-slate-500"
                    }`}
                  >
                    <span className="mr-1 hidden sm:inline">{step}.</span>
                    {label}
                  </span>
                </div>
              );
            },
          )}
        </div>
        <Progress value={progressPercentage} className="h-1.5 bg-slate-100" />
      </div>

      {/* Step Wizard Container */}
      <Card className="overflow-hidden border-slate-200 shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
        {/* STEP 1: Describe the Issue */}
        {currentStep === 1 && (
          <div className="animate-fade-in">
            <CardHeader className="border-b border-slate-100 bg-slate-50/70 sm:px-8 sm:py-6">
              <CardTitle className="text-lg font-bold flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">
                  1
                </span>
                Describe the Issue
              </CardTitle>
              <CardDescription>
                Be clear and specific so field responders understand the scope.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6 sm:p-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)] lg:gap-8">
              <div className="space-y-5">
                <section className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 sm:p-5">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-blue-700 shadow-sm">
                      <Camera className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-bold text-slate-900">
                        Start with a photo
                      </h3>
                      <p className="mt-1 text-xs leading-5 text-slate-600">
                        AI can draft a title and description. Your phone can add the GPS location; check and edit every detail.
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    onClick={openCamera}
                    disabled={isPhotoAssisting}
                    className="mt-3 h-11 w-full gap-2 bg-[#2563eb] font-semibold text-white hover:bg-[#1d4ed8]"
                  >
                    {isPhotoAssisting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Camera className="h-4 w-4" />
                    )}
                    {isPhotoAssisting ? "Analyzing photo…" : "Take a photo"}
                  </Button>
                  {photoAssistMessage && (
                    <p role="status" className="mt-2 text-xs leading-5 text-slate-600">
                      {photoAssistMessage}
                    </p>
                  )}
                  {photoDraft && (
                    <div className="mt-3 rounded-lg border border-blue-100 bg-white p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-blue-700">
                        AI photo suggestion
                      </p>
                      <p className="mt-1 text-xs font-semibold text-slate-800">
                        {photoDraft.title}
                      </p>
                      <p className="mt-1 line-clamp-3 text-xs leading-5 text-slate-600">
                        {photoDraft.description}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setTitle(photoDraft.title);
                            setDescription(photoDraft.description);
                            setPhotoAssistMessage("AI wording applied. You can edit it below.");
                          }}
                          className="text-xs font-semibold text-blue-700 underline underline-offset-2 hover:text-blue-900"
                        >
                          Use this wording
                        </button>
                        <button
                          type="button"
                          onClick={() => setPhotoDraft(null)}
                          className="text-xs font-medium text-slate-500 underline underline-offset-2 hover:text-slate-700"
                        >
                          Hide suggestion
                        </button>
                      </div>
                    </div>
                  )}
                  <p className="mt-1 text-[10px] leading-4 text-slate-500">
                    The photo is sent to AI for drafting. GPS works when you allow location access.
                  </p>
                </section>

                <div className="space-y-2">
                  <label
                    htmlFor="report-barangay"
                    className="text-sm font-semibold text-foreground"
                  >
                    Barangay <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="report-barangay"
                    value={selectedBarangayId}
                    onChange={(event) => {
                      setSelectedBarangayId(event.target.value);
                      setDetectNote(null);
                    }}
                    disabled={isLoadingBarangays || barangays.length === 0}
                    required
                    className="h-12 w-full rounded-lg border border-input bg-background px-3 text-sm shadow-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <option value="">
                      {isLoadingBarangays
                        ? "Loading barangays..."
                        : "Select barangay"}
                    </option>
                    {barangays.map((barangay) => (
                      <option key={barangay.id} value={barangay.id}>
                        {barangay.name}
                        {barangay.city ? `, ${barangay.city}` : ""}
                      </option>
                    ))}
                  </select>
                  {detectNote && (
                    <p role="status" className="text-xs text-muted-foreground">
                      {detectNote}
                    </p>
                  )}
                  {barangayLoadError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{barangayLoadError}</span>
                    </div>
                  )}
                  {!isLoadingBarangays &&
                    !barangayLoadError &&
                    barangays.length === 0 && (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900"
                      >
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                        <span>
                          No active barangays are configured. Report submission
                          will be available when an administrator enables one.
                        </span>
                      </div>
                    )}
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="report-title"
                    className="text-sm font-semibold text-foreground"
                  >
                    Report Title <span className="text-red-500">*</span>
                  </label>
                  <Input
                    id="report-title"
                    placeholder="e.g., Deep sinkhole near the footbridge"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="h-12 rounded-lg bg-background"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="report-description"
                    className="text-sm font-semibold text-foreground"
                  >
                    Detailed Description <span className="text-red-500">*</span>
                  </label>
                  <Textarea
                    id="report-description"
                    placeholder="Describe what happened, any hazards, how long the issue has persisted, and who may be affected..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="min-h-[190px] rounded-lg bg-background text-sm leading-relaxed"
                    required
                  />
                </div>

                {stepError && (
                  <p
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
                  >
                    {stepError}
                  </p>
                )}
              </div>

              <div className="space-y-5">
                <div className="space-y-2">
                  <label
                    htmlFor="report-location"
                    className="flex items-center gap-1.5 text-sm font-semibold text-foreground"
                  >
                    <MapPin className="h-4 w-4 text-primary" />
                    Exact Location / Address{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <Input
                    id="report-location"
                    placeholder="Street, purok, or nearby landmark"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="h-12 rounded-lg bg-background"
                    required
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void locateWithDevice()}
                    disabled={locationBusy !== "idle"}
                    className="h-11 w-full gap-2 text-sm font-semibold"
                  >
                    {locationBusy === "idle" ? (
                      <LocateFixed className="h-4 w-4" />
                    ) : (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    )}
                    {locationBusy === "locating"
                      ? "Getting your location…"
                                              : locationBusy === "addressing"
                        ? "Finding your address…"
                        : "Use my location"}
                  </Button>
                  <p
                    role="status"
                    className="text-xs leading-5 text-muted-foreground"
                  >
                    {locationBusy === "idle"
                      ? "Fills the address and matches a barangay in one step. You can also choose the exact issue location on the map."
                      : "Allow the browser prompt and we’ll fill in the address for you."}
                  </p>

                  <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                        <MapPin className="h-3.5 w-3.5 text-primary" />
                        Exact map pin
                      </div>
                      <div className="flex items-center gap-2">
                        {pin && (
                          <button
                            type="button"
                            onClick={() => setPin(null)}
                            className="text-[11px] font-semibold text-slate-500 underline underline-offset-2 hover:text-slate-700"
                          >
                            Clear pin
                          </button>
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setMapOpen(true)}
                          className="h-8 gap-1.5 text-xs"
                        >
                          <MapPin className="h-3.5 w-3.5" />
                          {pin ? "Adjust on map" : "Choose on map"}
                        </Button>
                      </div>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                      {pin
                        ? `Pinned at ${pin.latitude.toFixed(6)}, ${pin.longitude.toFixed(6)}.`
                        : "Optional, but the most accurate way to place your report: choose the exact spot on a map instead of relying on device GPS. You can drag and zoom the map to drop the pin exactly where it belongs."}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4">
                  <div className="flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-blue-700 shadow-sm">
                      <Sparkles className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-bold text-slate-900">
                        Suggested Category
                      </h3>
                      <p className="mt-1 text-xs leading-5 text-slate-600">
                        {title || description
                          ? "Quick keyword preview — Gemini confirms the final category on submit."
                          : "Add a title or description to see a suggested category."}
                      </p>
                      {(title || description) && (
                        <Badge
                          variant="outline"
                          className="mt-2 gap-1 border-blue-200 bg-white font-semibold capitalize text-slate-800"
                        >
                          <CategoryIcon category={detectedCategory} size={14} />
                          {detectedCategory.replace(/_/g, " ")}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <h3 className="text-sm font-bold text-slate-900">
                    What happens next
                  </h3>
                  <ul className="mt-3 space-y-3">
                    <li className="flex items-start gap-2.5 text-xs leading-5 text-slate-600">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-100 text-[10px] font-bold text-blue-700">
                        1
                      </span>
                      A barangay reviewer checks the information.
                    </li>
                    <li className="flex items-start gap-2.5 text-xs leading-5 text-slate-600">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-100 text-[10px] font-bold text-blue-700">
                        2
                      </span>
                      The concern is routed to the responsible office.
                    </li>
                    <li className="flex items-start gap-2.5 text-xs leading-5 text-slate-600">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-100 text-[10px] font-bold text-blue-700">
                        3
                      </span>
                      Track status updates from your reports page.
                    </li>
                  </ul>
                </div>
              </div>
            </CardContent>
            <CardFooter className="flex justify-between border-t border-border/50 pt-5 sm:px-8">
              <Button asChild variant="ghost" size="sm">
                <Link href="/reports">Cancel</Link>
              </Button>
              <Button onClick={handleNext} className="gap-2 font-semibold">
                <span>Next: Add Evidence</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </CardFooter>
          </div>
        )}

        {/* STEP 2: Add Evidence */}
        {currentStep === 2 && (
          <div className="animate-fade-in">
            <CardHeader className="border-b border-slate-100 bg-slate-50/70 sm:px-8 sm:py-6">
              <CardTitle className="text-lg font-bold flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">
                  2
                </span>
                Add Evidence
              </CardTitle>
              <CardDescription>
                Add a photo to give local response teams more context.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6 sm:p-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(300px,0.9fr)] lg:gap-8">
              <div className="space-y-4">
                <div className="relative flex min-h-[260px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/80 p-8 text-center transition hover:border-blue-400 hover:bg-blue-50/50">
                  <input
                    type="file"
                    multiple
                    aria-label="Upload evidence images"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFileUpload}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  />
                  <div className="flex flex-col items-center justify-center space-y-3">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-100 text-blue-700">
                      <Upload className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-foreground">
                        Drop images here or click to browse
                      </p>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">
                        JPG, PNG, or WEBP up to 10 MB each. Add up to 5 images.
                      </p>
                    </div>
                  </div>
                </div>

                {uploadError && (
                  <p
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
                  >
                    {uploadError}
                  </p>
                )}
              </div>

              <div className="min-w-0">
                {images.length > 0 ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        Selected Evidence ({images.length})
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={clearImages}
                        className="h-8 text-xs text-destructive hover:text-destructive"
                      >
                        Remove All
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      {images.map((image, idx) => (
                        <div
                          key={image.previewUrl}
                          className="group relative aspect-video overflow-hidden rounded-xl border border-border bg-muted shadow-sm"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={image.previewUrl}
                            alt={`Uploaded evidence ${idx + 1}`}
                            className="h-full w-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => removeImage(idx)}
                            className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white transition-colors hover:bg-destructive"
                            aria-label="Remove image"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="h-full rounded-xl border border-slate-200 bg-white p-5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                      <ShieldCheck className="h-4 w-4" />
                    </div>
                    <h3 className="mt-3 text-sm font-bold text-slate-900">
                      Helpful photo tips
                    </h3>
                    <ul className="mt-3 space-y-2.5 text-xs leading-5 text-slate-600">
                      <li>Capture the problem and a recognizable landmark.</li>
                      <li>Avoid including faces or private documents.</li>
                      <li>Photos are visible to signed-in community members and authorized reviewers.</li>
                    </ul>
                    <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4 text-xs font-medium text-slate-500">
                      <FileCheck className="h-4 w-4 text-blue-600" />
                      Photos are optional — you can continue without them.
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
            <CardFooter className="flex justify-between border-t border-border/50 pt-5 sm:px-8">
              <Button
                variant="outline"
                onClick={handleBack}
                className="gap-2 font-semibold"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </Button>
              <Button onClick={handleNext} className="gap-2 font-semibold">
                <span>Next: Review &amp; Submit</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </CardFooter>
          </div>
        )}

        {/* STEP 3: Review & Submit */}
        {currentStep === 3 && (
          <div className="animate-fade-in">
            <CardHeader className="border-b border-slate-100 bg-slate-50/70 sm:px-8 sm:py-6">
              <CardTitle className="text-lg font-bold flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">
                  3
                </span>
                Review &amp; Submit Report
              </CardTitle>
              <CardDescription>
                Confirm your incident details before sending them to local response teams.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid items-start gap-5 sm:p-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)]">
              <div className="grid gap-4 rounded-xl border border-border bg-muted/20 p-4 text-sm sm:p-5 lg:grid-cols-2">
                <div>
                  <span className="text-xs text-muted-foreground uppercase font-bold tracking-wider">
                    Issue Title
                  </span>
                  <p className="font-bold text-foreground text-base mt-0.5">
                    {title}
                  </p>
                </div>

                <div>
                  <span className="text-xs text-muted-foreground uppercase font-bold tracking-wider">
                    Location
                  </span>
                  <p className="text-foreground mt-0.5 flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-primary" />
                    {location}
                  </p>
                </div>

                <div className="lg:col-span-2">
                  <span className="text-xs text-muted-foreground uppercase font-bold tracking-wider">
                    Description
                  </span>
                  <p className="text-foreground/90 whitespace-pre-line mt-0.5 text-xs sm:text-sm leading-relaxed">
                    {description}
                  </p>
                </div>

                <div>
                  <span className="text-xs text-muted-foreground uppercase font-bold tracking-wider">
                    Attached Photos
                  </span>
                  <p className="text-foreground mt-0.5">
                    {images.length > 0
                      ? `${images.length} photographic evidence file(s) attached`
                      : "No images attached (Text-only report)"}
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-blue-700 shadow-sm">
                      <Sparkles className="h-4 w-4" />
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-sm font-bold text-slate-900">
                        Category suggestion ready
                      </h4>
                      <p className="text-xs leading-5 text-slate-600">
                        On submit, Gemini reads the message in Hiligaynon,
                        Filipino or English, assigns the final category and
                        urgency, merges duplicates in your barangay, and drafts
                        the reply a reviewer approves.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4">
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                    <p className="text-xs leading-5 text-blue-900">
                      Only authorized local response teams can review this
                      report. You can return to edit any detail before sending.
                    </p>
                  </div>
                </div>

                {submissionError && (
                  <p
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
                  >
                    {submissionError}
                  </p>
                )}
              </div>
            </CardContent>
            <CardFooter className="flex justify-between border-t border-border/50 pt-5 sm:px-8">
              <Button
                variant="outline"
                onClick={handleBack}
                disabled={isSubmitting}
                className="gap-2 font-semibold"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="gap-2 font-semibold bg-primary text-primary-foreground min-w-[140px]"
              >
                {isSubmitting ? (
                  <span>Submitting...</span>
                ) : (
                  <>
                    <FileCheck className="h-4 w-4" />
                    <span>Submit Report</span>
                  </>
                )}
              </Button>
            </CardFooter>
          </div>
        )}
      </Card>

      {/* Success Dialog */}
      <Dialog open={showSuccessDialog} onOpenChange={setShowSuccessDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="text-center sm:text-center space-y-3">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blue-100 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <DialogTitle className="text-xl font-bold">
              Report Submitted Successfully!
            </DialogTitle>
            <DialogDescription className="text-sm leading-relaxed">
              Your report has been saved and is available for authorized local
              response teams to review.
            </DialogDescription>
          </DialogHeader>

          <div className="p-4 rounded-xl border border-primary/20 bg-primary/5 text-xs space-y-1.5 my-2">
            <div className="flex items-center justify-between font-semibold text-foreground">
              <span>Report reference:</span>
              <span className="font-mono text-primary">{createdReportId?.slice(0, 8)}</span>
            </div>
            <div className="flex items-center justify-between text-muted-foreground">
              <span>AI-assigned category:</span>
              <span>
                {categoryConfig[createdCategory ?? detectedCategory]?.label ||
                  "Municipal Desk"}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <Button
              asChild
              variant="outline"
              className="flex-1"
              onClick={() => setShowSuccessDialog(false)}
            >
              <Link href="/dashboard">Return to Dashboard</Link>
            </Button>
            <Button
              asChild
              className="flex-1 bg-primary text-primary-foreground"
              onClick={() => setShowSuccessDialog(false)}
            >
              <Link href="/reports">View Community Reports</Link>
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <CameraCapture
        open={cameraOpen}
        onClose={closeCamera}
        onCapture={handleCapturedPhoto}
      />

      {mapOpen && (
        <MapPicker
          initial={
            pin ??
            (() => {
              const barangay = barangays.find(
                (item) => item.id === selectedBarangayId,
              );
              return barangay &&
                barangay.latitude !== null &&
                barangay.longitude !== null
                ? { latitude: barangay.latitude, longitude: barangay.longitude }
                : null;
            })()
          }
          title="Place the report pin"
          onCancel={() => setMapOpen(false)}
          onConfirm={(point) => {
            setPin(point);
            setMapOpen(false);
            void fillAddressFromPoint(point);
            void resolveBarangay(point, "map");
          }}
        />
      )}
    </div>
  );
}
