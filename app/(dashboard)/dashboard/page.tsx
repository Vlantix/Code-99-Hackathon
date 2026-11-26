"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Check,
  ChevronDown,
  Clock3,
  FileText,
  Heart,
  ImagePlus,
  Languages,
  MapPin,
  MessageCircle,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import { CivicSidebar } from "@/components/civic-sidebar";
import { createClient } from "@/lib/supabase/client";

type FeedUrgency = "critical" | "high" | "routine";
type FeedFilter = "all" | FeedUrgency | "mine";

type FeedReport = {
  id: string;
  urgency: FeedUrgency;
  time: string;
  content: string;
  category: string;
  mergeLabel: string;
  stateLabel?: string;
  initials: string;
  mine?: boolean;
};

type BarangayOption = {
  id: string;
  name: string;
  city: string | null;
};

const feedReports: FeedReport[] = [
  {
    id: "SBG-2026-0412",
    urgency: "critical",
    time: "8 mins ago",
    content:
      "Grabe na ang baha diri sa Purok 3 lapit sa tulay, nagasulod na sa balay ang tubig kag may live wire nga nagabitatay!",
    category: "Infrastructure & Utilities",
    mergeLabel: "7 Reports Merged",
    initials: "RM",
    mine: true,
  },
  {
    id: "SBG-2026-0415",
    urgency: "high",
    time: "22 mins ago",
    content:
      "Ang streetlight sa likod sang gym daw nagakidlap-kidlap kag madulom kun gab-i, delikado sa mga estudyante.",
    category: "Peace & Order / Safety",
    mergeLabel: "3 Reports Merged",
    stateLabel: "Tanod Assigned",
    initials: "LC",
  },
  {
    id: "SBG-2026-0418",
    urgency: "routine",
    time: "45 mins ago",
    content:
      "Mangadlaw arn wo, paano po kumuba ng Barangay Indigency Certificate para sa scholarship requirement?",
    category: "Document Requests",
    mergeLabel: "Replied by Desk",
    initials: "AS",
    mine: true,
  },
  {
    id: "SBG-2026-0419",
    urgency: "high",
    time: "1 hr ago",
    content:
      "Overflowing garbage bins near the Elementary School gate since Monday morning, attracting stray dogs.",
    category: "Health & Sanitation",
    mergeLabel: "2 Reports Merged",
    initials: "JP",
  },
];

const urgencyStyle: Record<FeedUrgency, string> = {
  critical: "border-red-200 bg-red-50 text-red-700",
  high: "border-amber-200 bg-amber-50 text-amber-800",
  routine: "border-slate-200 bg-slate-100 text-slate-600",
};

const urgencyLabel: Record<FeedUrgency, string> = {
  critical: "CRITICAL",
  high: "HIGH",
  routine: "ROUTINE",
};

const categories = [
  { value: "infrastructure", label: "Infrastructure & Utilities" },
  { value: "public_safety", label: "Peace & Order / Safety" },
  { value: "other", label: "Document Requests" },
  { value: "waste_management", label: "Health & Sanitation" },
  { value: "flooding", label: "Flooding & Drainage" },
  { value: "electricity", label: "Electricity" },
  { value: "road_damage", label: "Road Damage" },
];

const quickReports = [
  {
    label: "Baha & Live Wire",
    text: "Grabe na ang baha diri sa Purok 3 lapit sa tulay, nagasulod na sa balay ang tubig kag may live wire nga nagabitatay!",
    category: "infrastructure",
  },
  {
    label: "Streetlight",
    text: "Ang streetlight sa likod sang gym daw nagakidlap-kidlap kag madulom kun gab-i, delikado sa mga estudyante.",
    category: "public_safety",
  },
  {
    label: "Indigency Cert",
    text: "Paano po kumuha ng Barangay Indigency Certificate para sa scholarship requirement?",
    category: "other",
  },
];

function getBarangayLabel(barangay: BarangayOption) {
  return barangay.city
    ? `Brgy. ${barangay.name} (${barangay.city})`
    : `Brgy. ${barangay.name}`;
}

export default function DashboardPage() {
  const router = useRouter();
  const [dashboardAccess, setDashboardAccess] = useState<
    "checking" | "citizen" | "error"
  >("checking");
  const [activeFilter, setActiveFilter] = useState<FeedFilter>("all");
  const [reportText, setReportText] = useState(quickReports[0].text);
  const [location, setLocation] = useState("Purok 3 lapit sa tulay");
  const [category, setCategory] = useState("infrastructure");
  const [selectedBarangayId, setSelectedBarangayId] = useState("");
  const [barangays, setBarangays] = useState<BarangayOption[]>([]);
  const [barangayLoadMessage, setBarangayLoadMessage] = useState<string | null>(
    null,
  );
  const [files, setFiles] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionMessage, setSubmissionMessage] = useState<{
    type: "error" | "success";
    text: string;
    reportId?: string;
  } | null>(null);
  const [joinedCluster, setJoinedCluster] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;

    const verifyDashboardAccess = async () => {
      const supabase = createClient();
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user) {
        if (active) setDashboardAccess("citizen");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) throw profileError;
      if (!profile) {
        throw new Error("The signed-in account does not have a profile.");
      }
      if (!active) return;

      if (profile.role !== "citizen") {
        router.replace("/government");
        return;
      }

      setDashboardAccess("citizen");
    };

    void verifyDashboardAccess().catch((error: unknown) => {
      console.error("Could not verify community dashboard access:", error);
      if (active) setDashboardAccess("error");
    });

    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    let active = true;

    const loadBarangays = async () => {
      try {
        const response = await fetch("/api/barangays");
        const result: {
          barangays?: BarangayOption[];
          error?: string;
        } = await response.json();

        if (!response.ok || !result.barangays) {
          if (active) {
            setBarangayLoadMessage(
              result.error ?? "Could not load available barangays.",
            );
          }
          return;
        }
        if (!active) return;

        setBarangays(result.barangays);
        if (result.barangays.length === 0) {
          setBarangayLoadMessage(
            "No active barangays are configured. Contact an administrator to enable report submission.",
          );
        }
        const preferred = result.barangays.find((item) =>
          item.name.toLowerCase().includes("jaro"),
        );
        setSelectedBarangayId((preferred ?? result.barangays[0])?.id ?? "");
      } catch {
        if (active) {
          setBarangayLoadMessage(
            "Could not reach the barangay list. Try again before submitting.",
          );
        }
      }
    };

    void loadBarangays();
    return () => {
      active = false;
    };
  }, []);

  const visibleReports = useMemo(() => {
    if (activeFilter === "all") return feedReports;
    if (activeFilter === "mine") {
      return feedReports.filter((report) => report.mine);
    }
    return feedReports.filter((report) => report.urgency === activeFilter);
  }, [activeFilter]);

  const selectedBarangay = barangays.find(
    (barangay) => barangay.id === selectedBarangayId,
  );
  const barangayLabel = selectedBarangay
    ? getBarangayLabel(selectedBarangay)
    : "Brgy. Jaro Hall (Iloilo)";

  const chooseQuickReport = (text: string, value: string) => {
    setReportText(text);
    setCategory(value);
    setSubmissionMessage(null);
  };

  const clearForm = () => {
    setReportText("");
    setLocation("");
    setCategory("infrastructure");
    setFiles([]);
    setSubmissionMessage(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    const invalidFile = selected.find(
      (file) => !allowedTypes.includes(file.type) || file.size > 10 * 1024 * 1024,
    );

    if (invalidFile) {
      setSubmissionMessage({
        type: "error",
        text: "Use JPG, PNG, or WEBP images under 10 MB each.",
      });
      return;
    }

    if (files.length + selected.length > 5) {
      setSubmissionMessage({
        type: "error",
        text: "Attach no more than 5 images.",
      });
      return;
    }

    setFiles((current) => [...current, ...selected]);
    setSubmissionMessage(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmissionMessage(null);

    if (reportText.trim().length < 10) {
      setSubmissionMessage({
        type: "error",
        text: "Add a few details so the barangay team can understand the concern.",
      });
      return;
    }
    if (location.trim().length < 3) {
      setSubmissionMessage({
        type: "error",
        text: "Enter a nearby purok, street, or landmark.",
      });
      return;
    }
    if (!selectedBarangayId) {
      setSubmissionMessage({
        type: "error",
        text:
          barangayLoadMessage ??
          "Sign in and choose an active barangay before sending your report.",
      });
      return;
    }

    const firstSentence = reportText.trim().split(/[.!?]/, 1)[0].trim();
    const title = (firstSentence || reportText.trim()).slice(0, 160);
    const formData = new FormData();
    formData.set("title", title.length >= 5 ? title : "Community concern");
    formData.set("description", reportText.trim());
    formData.set("address", location.trim());
    formData.set("category", category);
    formData.set("barangay_id", selectedBarangayId);
    files.forEach((file) => formData.append("files", file));

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        body: formData,
      });
      const result: { id?: string; error?: string } = await response.json();

      if (!response.ok || !result.id) {
        throw new Error(result.error ?? "Could not submit your report.");
      }

      setSubmissionMessage({
        type: "success",
        text: "Your report was sent to the barangay for review.",
        reportId: result.id,
      });
      setReportText("");
      setLocation("");
      setFiles([]);
      setCategory("infrastructure");
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (error) {
      setSubmissionMessage({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Could not submit your report. Please try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const filters: { id: FeedFilter; label: string; count?: number }[] = [
    { id: "all", label: "All", count: feedReports.length },
    { id: "critical", label: "Critical" },
    { id: "high", label: "High" },
    { id: "routine", label: "Routine" },
    { id: "mine", label: "My Tickets", count: 2 },
  ];

  if (dashboardAccess !== "citizen") {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-slate-50 p-6 text-slate-900">
        <p
          role={dashboardAccess === "error" ? "alert" : "status"}
          className="rounded-lg border border-slate-200 bg-white px-5 py-4 text-sm shadow-sm"
        >
          {dashboardAccess === "error"
            ? "We could not verify your account permissions. Reload the page or contact an administrator."
            : "Checking account permissions..."}
        </p>
      </main>
    );
  }

  return (
    <div id="civic-dashboard" className="light min-h-dvh bg-slate-50 text-slate-900 lg:grid lg:h-dvh lg:grid-cols-[180px_260px_minmax(0,1fr)] lg:overflow-hidden xl:grid-cols-[200px_300px_minmax(0,1fr)] 2xl:grid-cols-[240px_400px_minmax(0,1fr)]">
      <CivicSidebar
        barangays={barangays}
        selectedBarangayId={selectedBarangayId}
        onBarangayChange={setSelectedBarangayId}
      />

      <section className="flex min-h-[420px] flex-col border-b border-slate-200 bg-white lg:min-h-0 lg:border-b-0 lg:border-r">
        <header className="border-b border-slate-200 px-4 pb-3 pt-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h1 className="truncate text-[14px] font-extrabold tracking-tight text-slate-900">
                {barangayLabel} — Community Feed
              </h1>
              <p className="mt-1 text-[10px] text-slate-500">
                Live public reports &amp; verified barangay updates
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                document
                  .getElementById("sumbong-form")
                  ?.scrollIntoView({ behavior: "smooth", block: "start" })
              }
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md bg-blue-600 px-2 text-[9px] font-bold text-white transition hover:bg-blue-700"
            >
              <Plus className="h-3 w-3" />
              New Sumbong
            </button>
          </div>
        </header>

        <div className="border-b border-slate-200 px-3 py-2.5">
          <div className="flex gap-1 overflow-x-auto pb-0.5">
            {filters.map((filter) => (
              <button
                key={filter.id}
                type="button"
                onClick={() => setActiveFilter(filter.id)}
                aria-pressed={activeFilter === filter.id}
                className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-md px-2 text-[9px] font-semibold transition ${
                  activeFilter === filter.id
                    ? "bg-blue-50 text-blue-700 ring-1 ring-blue-200"
                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                }`}
              >
                {filter.label}
                {filter.count !== undefined && (
                  <span className="text-[8px] opacity-70">{filter.count}</span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3">
          {visibleReports.map((report) => (
            <article
              key={report.id}
              className="rounded-lg border border-slate-200 bg-white p-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-slate-300 hover:shadow-sm"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <span
                  className={`rounded border px-1.5 py-0.5 text-[8px] font-extrabold tracking-wide ${urgencyStyle[report.urgency]}`}
                >
                  {urgencyLabel[report.urgency]}
                </span>
                <span className="text-[8px] font-medium text-slate-400">
                  {report.id} <span className="mx-0.5">·</span> {report.time}
                </span>
              </div>
              <p className="text-[10px] leading-[1.55] text-slate-700">
                {report.content}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-1">
                <span className="rounded bg-slate-100 px-1.5 py-1 text-[8px] font-medium text-slate-600">
                  {report.category}
                </span>
                <span className="inline-flex items-center gap-1 rounded bg-violet-50 px-1.5 py-1 text-[8px] font-semibold text-violet-700">
                  <Users className="h-2.5 w-2.5" />
                  {report.mergeLabel}
                </span>
                {report.stateLabel && (
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-1 text-[8px] font-semibold text-emerald-700">
                    <ShieldCheck className="h-2.5 w-2.5" />
                    {report.stateLabel}
                  </span>
                )}
              </div>
              <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2">
                <span className="flex items-center gap-1.5 text-[8px] text-slate-400">
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-slate-100 text-[7px] font-bold text-slate-500">
                    {report.initials}
                  </span>
                  Nearby resident
                </span>
                <span className="flex items-center gap-2.5 text-slate-400">
                  <span className="inline-flex items-center gap-1 text-[8px]">
                    <Heart className="h-3 w-3" />
                    12
                  </span>
                  <span className="inline-flex items-center gap-1 text-[8px]">
                    <MessageCircle className="h-3 w-3" />
                    4
                  </span>
                </span>
              </div>
            </article>
          ))}
          {visibleReports.length === 0 && (
            <div className="rounded-lg border border-dashed border-slate-200 px-4 py-8 text-center">
              <FileText className="mx-auto h-5 w-5 text-slate-300" />
              <p className="mt-2 text-[10px] font-semibold text-slate-600">
                No tickets in this view yet
              </p>
              <p className="mt-1 text-[9px] text-slate-400">
                Your submitted reports will appear here.
              </p>
            </div>
          )}
          <button
            type="button"
            className="flex w-full items-center justify-center gap-1.5 py-2 text-[9px] font-bold text-blue-700 hover:text-blue-800"
          >
            View all community reports
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        <div className="hidden border-t border-slate-200 px-3 py-2 text-[8px] text-slate-400 lg:block">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="h-3 w-3 text-emerald-600" />
            Community feed · visible to signed-in members
          </div>
        </div>
      </section>

      <main className="flex min-w-0 flex-col bg-slate-50 lg:min-h-0">
        <header className="flex min-h-[58px] items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-2.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[15px] font-extrabold tracking-tight text-slate-900">
                New Citizen Sumbong
              </h2>
              <span className="inline-flex items-center gap-1 rounded bg-blue-50 px-1.5 py-1 text-[8px] font-extrabold tracking-wide text-blue-700">
                <Sparkles className="h-2.5 w-2.5" />
                AUTO-TRIAGE READY
              </span>
              <span className="inline-flex items-center gap-1 rounded border border-slate-200 px-1.5 py-1 text-[8px] font-semibold text-slate-500">
                <Languages className="h-2.5 w-2.5" />
                Hiligaynon / Tagalog / EN
              </span>
            </div>
            <p className="mt-1 text-[9px] text-slate-500">
              {barangayLabel} <span className="mx-1 text-slate-300">·</span>
              No login required to browse; sign in to submit securely
            </p>
          </div>
          <span className="hidden shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[9px] font-bold text-emerald-700 sm:inline-flex">
            <ShieldCheck className="h-3 w-3" />
            Privacy Shield · PII Masked
          </span>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <form
            id="sumbong-form"
            onSubmit={handleSubmit}
            className="mx-auto w-full max-w-[1080px] space-y-4 px-5 py-5 pb-8 xl:px-8 2xl:max-w-[1280px]"
          >
            <section>
              <label
                htmlFor="sumbong-description"
                className="mb-2 block text-[9px] font-extrabold uppercase tracking-[0.12em] text-slate-500"
              >
                Your sumbong or request
                <span className="ml-1 font-medium normal-case tracking-normal text-slate-400">
                  (Write in Hiligaynon, Tagalog, or English)
                </span>
              </label>
              <div className="mb-2 flex flex-wrap gap-1.5">
                <span className="mr-0.5 self-center text-[8px] font-semibold text-slate-400">
                  Quick fill:
                </span>
                {quickReports.map((quickReport) => (
                  <button
                    key={quickReport.label}
                    type="button"
                    onClick={() =>
                      chooseQuickReport(quickReport.text, quickReport.category)
                    }
                    className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[8px] font-semibold text-slate-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                  >
                    {quickReport.label}
                  </button>
                ))}
              </div>
              <textarea
                id="sumbong-description"
                required
                minLength={10}
                maxLength={5000}
                value={reportText}
                onChange={(event) => {
                  setReportText(event.target.value);
                  setSubmissionMessage(null);
                }}
                placeholder="Ilarawan ang concern sa inyong komunidad..."
                className="min-h-[86px] w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-[11px] leading-[1.6] text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
              />
              <div className="mt-1 flex items-center justify-between text-[8px] text-slate-400">
                <span>AI can understand local languages and common spelling.</span>
                <span>{reportText.length}/5000</span>
              </div>
            </section>

            <section className="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_auto]">
              <label className="block">
                <span className="mb-1.5 flex items-center gap-1 text-[9px] font-bold text-slate-600">
                  <MapPin className="h-3 w-3 text-blue-600" />
                  Where is it happening?
                </span>
                <input
                  required
                  minLength={3}
                  maxLength={300}
                  value={location}
                  onChange={(event) => setLocation(event.target.value)}
                  placeholder="Purok, street, or nearby landmark"
                  className="h-9 w-full rounded-md border border-slate-200 bg-white px-2.5 text-[10px] text-slate-800 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                />
                {barangayLoadMessage && (
                  <span className="mt-1 block text-[8px] leading-3 text-amber-700">
                    {barangayLoadMessage}
                  </span>
                )}
              </label>
              <div className="flex items-end gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={handleFiles}
                  className="sr-only"
                  id="sumbong-images"
                />
                <label
                  htmlFor="sumbong-images"
                  className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-[9px] font-bold text-slate-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  Attach photo
                </label>
              </div>
              {files.length > 0 && (
                <div className="flex flex-wrap gap-1 sm:col-span-2">
                  {files.map((file, index) => (
                    <span
                      key={`${file.name}-${index}`}
                      className="inline-flex max-w-full items-center gap-1 rounded bg-slate-100 px-2 py-1 text-[8px] text-slate-600"
                    >
                      <span className="max-w-[200px] truncate">{file.name}</span>
                      <button
                        type="button"
                        aria-label={`Remove ${file.name}`}
                        onClick={() =>
                          setFiles((current) =>
                            current.filter((_, fileIndex) => fileIndex !== index),
                          )
                        }
                        className="text-slate-400 hover:text-red-600"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </section>

            <section className="grid gap-2.5 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 flex items-center gap-1 text-[9px] font-bold text-slate-600">
                  <Sparkles className="h-3 w-3 text-blue-600" />
                  AI-detected category
                </span>
                <span className="relative block">
                  <select
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                    className="h-9 w-full appearance-none rounded-md border border-slate-200 bg-white px-2.5 pr-8 text-[10px] font-semibold text-slate-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                  >
                    {categories.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                </span>
              </label>
              <label className="block">
                <span className="mb-1.5 flex items-center gap-1 text-[9px] font-bold text-slate-600">
                  <Zap className="h-3 w-3 text-red-600" />
                  Urgency priority assessment
                </span>
                <span className="relative block">
                  <select
                    defaultValue="critical"
                    aria-label="AI urgency recommendation"
                    className="h-9 w-full appearance-none rounded-md border border-red-200 bg-red-50 px-2.5 pr-8 text-[10px] font-extrabold text-red-700 outline-none focus:ring-2 focus:ring-red-100"
                  >
                    <option value="critical">CRITICAL · Immediate dispatch</option>
                    <option value="high">HIGH · Urgent response</option>
                    <option value="normal">NORMAL · Standard review</option>
                    <option value="low">LOW · Routine request</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-2.5 h-3.5 w-3.5 text-red-500" />
                </span>
              </label>
            </section>
            <p className="-mt-2 text-[8px] leading-4 text-slate-400">
              Priority is a recommendation only. Barangay personnel verify urgency
              before dispatch.
            </p>

            <section className="rounded-lg border border-violet-200 bg-violet-50/70 p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-violet-100 text-violet-700">
                    <Users className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="text-[10px] font-extrabold text-slate-800">
                        7 Active Neighbor Cluster Nearby
                      </h3>
                      <span className="rounded-full bg-violet-100 px-1.5 py-0.5 text-[8px] font-bold text-violet-700">
                        7 related reports
                      </span>
                    </div>
                    <p className="mt-1 max-w-[410px] text-[9px] leading-[1.5] text-slate-600">
                      Similar flooding and downed-wire reports were submitted near
                      the Purok 3 bridge. Joining helps responders see the full
                      impact without duplicating dispatches.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-pressed={joinedCluster}
                  onClick={() => setJoinedCluster((joined) => !joined)}
                  className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-md border px-2.5 text-[8px] font-bold transition ${
                    joinedCluster
                      ? "border-violet-300 bg-violet-100 text-violet-800"
                      : "border-violet-200 bg-white text-violet-700 hover:bg-violet-100"
                  }`}
                >
                  {joinedCluster ? (
                    <>
                      <Check className="h-3 w-3" />
                      Joined
                    </>
                  ) : (
                    <>
                      <Plus className="h-3 w-3" />
                      Join me too · Boost
                    </>
                  )}
                </button>
              </div>
            </section>

            <section className="rounded-lg border border-slate-200 bg-white p-3">
              <div className="flex items-start gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-600">
                  <Bell className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="text-[10px] font-extrabold text-slate-800">
                      Optional SMS / tracking updates
                    </h3>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[7px] font-bold uppercase tracking-wide text-slate-500">
                      Private · Never public
                    </span>
                  </div>
                  <p className="mt-1 text-[8px] leading-4 text-slate-500">
                    Contact fields are not connected to SMS notifications yet and
                    won&apos;t be included in this report.
                  </p>
                </div>
              </div>
              <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                <label>
                  <span className="mb-1 block text-[8px] font-semibold text-slate-500">
                    Name or alias <span className="font-normal">(optional)</span>
                  </span>
                  <input
                    type="text"
                    autoComplete="name"
                    placeholder="Your name or alias"
                    className="h-8 w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 text-[9px] text-slate-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                  />
                </label>
                <label>
                  <span className="mb-1 block text-[8px] font-semibold text-slate-500">
                    Mobile number <span className="font-normal">(optional)</span>
                  </span>
                  <input
                    type="tel"
                    autoComplete="tel"
                    placeholder="+63 9XX XXX XXXX"
                    className="h-8 w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 text-[9px] text-slate-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                  />
                </label>
              </div>
            </section>

            <div className="flex items-center gap-1.5 rounded-md border border-blue-100 bg-blue-50/70 px-2.5 py-2 text-[8px] leading-4 text-blue-800">
              <ShieldCheck className="h-3 w-3 shrink-0" />
              <span>
                Human-in-the-loop: Sec. Jona Reyes or an authorized barangay
                reviewer verifies reports before dispatch.
              </span>
            </div>

            {submissionMessage && (
              <div
                role={submissionMessage.type === "error" ? "alert" : "status"}
                className={`rounded-md border px-3 py-2 text-[9px] ${
                  submissionMessage.type === "error"
                    ? "border-red-200 bg-red-50 text-red-700"
                    : "border-emerald-200 bg-emerald-50 text-emerald-800"
                }`}
              >
                <div className="flex items-start gap-1.5">
                  {submissionMessage.type === "error" ? (
                    <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                  ) : (
                    <Check className="mt-0.5 h-3 w-3 shrink-0" />
                  )}
                  <span className="flex-1">{submissionMessage.text}</span>
                  {submissionMessage.reportId && (
                    <Link
                      href={`/reports/${submissionMessage.reportId}`}
                      className="inline-flex shrink-0 items-center gap-1 font-bold underline underline-offset-2"
                    >
                      Track report
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  )}
                </div>
              </div>
            )}
          </form>
        </div>

        <footer className="sticky bottom-0 flex items-center justify-between gap-3 border-t border-slate-200 bg-white px-5 py-3 shadow-[0_-4px_12px_rgba(15,23,42,0.03)]">
          <div className="hidden items-center gap-1.5 text-[8px] text-slate-500 sm:flex">
            <ShieldCheck className="h-3 w-3 text-emerald-600" />
            Your details stay private; only the report is shared.
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={clearForm}
              disabled={isSubmitting}
              className="h-8 rounded-md border border-slate-200 px-3 text-[9px] font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Clear form
            </button>
            <button
              type="submit"
              form="sumbong-form"
              disabled={isSubmitting}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-blue-600 px-3.5 text-[9px] font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Clock3 className="h-3 w-3 animate-pulse" />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="h-3 w-3" />
                  Send Sumbong
                </>
              )}
            </button>
          </div>
        </footer>
      </main>
    </div>
  );
}
