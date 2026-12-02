import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  Clock3,
  ListChecks,
  MapPin,
  MessageSquareText,
  UsersRound,
  Waves,
  Zap,
} from "lucide-react";

/**
 * Civic-tech design system: 8pt grid, 12/16px radii, hairline borders.
 * Neutral surfaces carry the page; Action Blue #2563EB is reserved for the
 * primary action only.
 */

const features = [
  {
    icon: ListChecks,
    title: "Sorted before anyone reads it",
    description:
      "Each report is categorised, prioritised and sent to the desk that handles it, so nothing sits unassigned.",
  },
  {
    icon: Camera,
    title: "A photo and an exact location",
    description:
      "A picture and a pinned spot give your barangay team enough to act without a follow-up call.",
  },
  {
    icon: Clock3,
    title: "A status you can check",
    description:
      "See when a report is received, assigned and closed, with the notes the responding team leaves behind.",
  },
];

const steps = [
  {
    number: "01",
    icon: MessageSquareText,
    title: "Write it down",
    text: "Describe the issue, attach a photo, and drop a pin on the exact spot.",
  },
  {
    number: "02",
    icon: ListChecks,
    title: "It reaches the right desk",
    text: "The report is classified and routed to the barangay or department that owns it.",
  },
  {
    number: "03",
    icon: CheckCircle2,
    title: "Track the outcome",
    text: "Follow the updates until the issue is closed, then keep the record for later.",
  },
];

const categories = [
  { icon: Waves, label: "Flooding" },
  { icon: Zap, label: "Electricity" },
  { icon: MapPin, label: "Road damage" },
  { icon: UsersRound, label: "Waste collection" },
];

const stats = [
  { value: "42,022", label: "Barangays mapped nationwide" },
  { value: "3", label: "Steps from report to resolution" },
  { value: "1", label: "Report is enough to start" },
];

const reports = [
  {
    title: "Streetlight out on Mabini St.",
    meta: "Barangay San Isidro · 2 hours ago",
    status: "In progress",
    statusTone: "text-[#D97706]",
    dot: "bg-[#D97706]",
  },
  {
    title: "Drainage blocked along Rizal Ave.",
    meta: "Barangay Poblacion · Yesterday",
    status: "Assigned",
    statusTone: "text-[#2563EB]",
    dot: "bg-[#2563EB]",
  },
  {
    title: "Broken pavement near the plaza",
    meta: "Barangay San Isidro · 3 days ago",
    status: "Resolved",
    statusTone: "text-[#059669]",
    dot: "bg-[#059669]",
  },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-[#FAFAFA] text-[#0F172A]">
      <header className="sticky top-0 z-40 border-b border-[#E5E5E5] bg-[#FAFAFA]">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link href="/" aria-label="eSumbong home" className="flex items-center gap-2.5">
            <Image
              src="/brand-emblem.png"
              alt=""
              aria-hidden
              width={320}
              height={347}
              priority
              className="h-8 w-auto"
            />
            <Image
              src="/brand-wordmark-v2.png"
              alt="eSumbong"
              width={404}
              height={87}
              priority
              className="h-[18px] w-auto"
            />
          </Link>

          <nav className="hidden items-center gap-7 text-[13px] text-[#52525B] md:flex">
            <a className="transition-colors duration-150 hover:text-[#0F172A]" href="#how-it-works">
              How it works
            </a>
            <a className="transition-colors duration-150 hover:text-[#0F172A]" href="#features">
              What you can report
            </a>
            <a className="transition-colors duration-150 hover:text-[#0F172A]" href="#community">
              Community
            </a>
          </nav>

          <div className="flex items-center gap-1">
            <Link
              href="/auth/login"
              className="hidden rounded-lg px-3 py-2 text-[13px] font-medium text-[#52525B] transition-colors duration-150 hover:bg-[#F4F4F5] hover:text-[#0F172A] sm:inline-flex"
            >
              Log in
            </Link>
            <Link
              href="/auth/sign-up"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 text-[13px] font-medium text-white transition-colors duration-150 hover:bg-[#1D4ED8]"
            >
              <span className="hidden sm:inline">Join your community</span>
              <span className="sm:hidden">Get started</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
          </div>
        </div>
      </header>

      {/* ------------------------------------------------------------------ hero */}
      <section className="border-b border-[#E5E5E5] bg-[#FAFAFA]">
        <div className="mx-auto grid max-w-6xl items-start gap-14 px-6 pb-20 pt-16 lg:grid-cols-[1.02fr_0.98fr] lg:pb-24 lg:pt-20">
          <div className="max-w-[560px]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#71717A]">
              Community reporting for barangays
            </p>
            <h1 className="mt-5 text-[clamp(2.4rem,4.4vw,3.5rem)] font-semibold leading-[1.06] tracking-[-0.03em] text-[#0F172A]">
              Report what&apos;s wrong on your street. Follow it until it&apos;s
              fixed.
            </h1>
            <p className="mt-6 max-w-[52ch] text-[16px] leading-[1.65] text-[#52525B]">
              Send a photo and a location to your barangay desk, and track every
              report from received to resolved.
            </p>
            <div className="mt-8 flex flex-col gap-2.5 sm:flex-row">
              <Link
                href="/auth/login"
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-5 text-[14px] font-medium text-white transition-colors duration-150 hover:bg-[#1D4ED8]"
              >
                Report an issue
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex h-11 items-center justify-center rounded-lg border border-[#E5E5E5] bg-white px-5 text-[14px] font-medium text-[#0F172A] transition-colors duration-150 hover:bg-[#F4F4F5]"
              >
                See how it works
              </a>
            </div>
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-[12.5px] text-[#71717A]">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[#A1A1AA]" strokeWidth={1.5} />
                Free for every resident
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[#A1A1AA]" strokeWidth={1.5} />
                Updates stay on your report
              </span>
            </div>
          </div>

          {/* Report list panel */}
          <div className="w-full overflow-hidden rounded-2xl border border-[#E5E5E5] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
            <div className="flex items-center justify-between border-b border-[#E5E5E5] px-5 py-4">
              <div>
                <p className="text-[13px] font-semibold text-[#0F172A]">
                  Reports near San Isidro
                </p>
                <p className="mt-0.5 text-[11.5px] text-[#71717A]">
                  Barangay desk · last 30 days
                </p>
              </div>
              <span className="rounded-md border border-[#E5E5E5] px-2 py-1 text-[11px] font-medium tabular-nums text-[#52525B]">
                12 open
              </span>
            </div>

            <ul className="divide-y divide-[#E5E5E5]">
              {reports.map((report) => (
                <li key={report.title} className="px-5 py-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-[13.5px] font-medium leading-5 text-[#0F172A]">
                        {report.title}
                      </p>
                      <p className="mt-1 text-[11.5px] text-[#71717A]">{report.meta}</p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 text-[11.5px] font-medium ${report.statusTone}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${report.dot}`} />
                      {report.status}
                    </span>
                  </div>
                </li>
              ))}
            </ul>

            <div className="flex items-center justify-between border-t border-[#E5E5E5] bg-[#FAFAFA] px-5 py-3 text-[11.5px] text-[#71717A]">
              <span className="tabular-nums">Updated 2 minutes ago</span>
              <span className="inline-flex items-center gap-1 font-medium text-[#0F172A]">
                View all reports
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------------------- stats */}
      <section className="border-b border-[#E5E5E5] bg-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-6 py-8 sm:grid-cols-3">
          {stats.map(({ value, label }) => (
            <div key={label} className="flex items-baseline gap-3">
              <span className="text-[22px] font-semibold tabular-nums tracking-[-0.02em] text-[#0F172A]">
                {value}
              </span>
              <span className="text-[12.5px] leading-5 text-[#71717A]">{label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* -------------------------------------------------------------- features */}
      <section id="features" className="bg-[#FAFAFA]">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-end">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#71717A]">
                What changes
              </p>
              <h2 className="mt-3 max-w-[420px] text-[28px] font-semibold leading-[1.15] tracking-[-0.025em] text-[#0F172A] sm:text-[34px]">
                Less chasing. More closed reports.
              </h2>
            </div>
            <p className="max-w-[52ch] text-[14.5px] leading-[1.7] text-[#52525B] lg:justify-self-end">
              Reports arrive with the details a desk needs, go to the right team the
              first time, and keep a record anyone can check later.
            </p>
          </div>

          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {features.map(({ icon: Icon, title, description }, index) => (
              <article
                key={title}
                className="rounded-xl border border-[#E5E5E5] bg-white p-6 transition-colors duration-150 hover:border-[#D4D4D4]"
              >
                <div className="flex items-start justify-between">
                  <Icon className="h-[18px] w-[18px] text-[#52525B]" strokeWidth={1.5} />
                  <span className="text-[11px] font-medium tabular-nums text-[#A1A1AA]">
                    0{index + 1}
                  </span>
                </div>
                <h3 className="mt-5 text-[15px] font-semibold tracking-[-0.01em] text-[#0F172A]">
                  {title}
                </h3>
                <p className="mt-2 text-[13.5px] leading-6 text-[#71717A]">
                  {description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------- how it works */}
      <section id="how-it-works" className="border-y border-[#E5E5E5] bg-white">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <div className="max-w-[520px]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#71717A]">
              How it works
            </p>
            <h2 className="mt-3 text-[28px] font-semibold leading-[1.15] tracking-[-0.025em] text-[#0F172A] sm:text-[34px]">
              Three steps, no guesswork.
            </h2>
          </div>

          <div className="mt-12 grid gap-x-10 gap-y-8 md:grid-cols-3">
            {steps.map(({ number, icon: Icon, title, text }) => (
              <article key={number} className="border-t border-[#E5E5E5] pt-6">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium tabular-nums text-[#A1A1AA]">
                    {number}
                  </span>
                  <Icon className="h-[18px] w-[18px] text-[#52525B]" strokeWidth={1.5} />
                </div>
                <h3 className="mt-4 text-[15px] font-semibold tracking-[-0.01em] text-[#0F172A]">
                  {title}
                </h3>
                <p className="mt-2 text-[13.5px] leading-6 text-[#71717A]">{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ community */}
      <section id="community" className="bg-[#FAFAFA]">
        <div className="mx-auto max-w-6xl px-6 py-16">
          <div className="grid items-center gap-8 rounded-2xl border border-[#E5E5E5] bg-white p-8 md:grid-cols-[1.1fr_0.9fr] md:p-10">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#71717A]">
                What you can report
              </p>
              <h2 className="mt-3 max-w-[46ch] text-[22px] font-semibold leading-snug tracking-[-0.02em] text-[#0F172A] sm:text-[26px]">
                If it affects your neighborhood, it belongs here.
              </h2>
              <p className="mt-3 max-w-[52ch] text-[13.5px] leading-6 text-[#71717A]">
                Flooded streets, downed lines, broken pavement, uncollected waste —
                report it and the barangay desk takes it from there.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {categories.map(({ icon: Icon, label }) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#E5E5E5] bg-[#FAFAFA] px-3 py-2.5 text-[12.5px] font-medium text-[#3F3F46]"
                >
                  <Icon className="h-4 w-4 text-[#71717A]" strokeWidth={1.5} />
                  {label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------ CTA */}
      <section className="px-6 pb-20">
        <div className="mx-auto max-w-6xl rounded-2xl bg-[#0F172A] px-6 py-14 text-center sm:px-12">
          <h2 className="mx-auto max-w-[24ch] text-[26px] font-semibold leading-tight tracking-[-0.025em] text-white sm:text-[32px]">
            Start with one report.
          </h2>
          <p className="mx-auto mt-3 max-w-[46ch] text-[13.5px] leading-6 text-[#A1A1AA]">
            Create an account to report an issue in your barangay and follow it
            through to the outcome.
          </p>
          <Link
            href="/auth/sign-up"
            className="mt-8 inline-flex h-11 items-center gap-1.5 rounded-lg bg-[#2563EB] px-5 text-[14px] font-medium text-white transition-colors duration-150 hover:bg-[#1D4ED8]"
          >
            Create an account
            <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
          </Link>
        </div>
      </section>

      {/* --------------------------------------------------------------- footer */}
      <footer className="border-t border-[#E5E5E5] bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-8 md:flex-row md:items-center md:justify-between">
          <Link href="/" aria-label="eSumbong home" className="flex items-center gap-2.5">
            <Image
              src="/brand-emblem.png"
              alt=""
              aria-hidden
              width={320}
              height={347}
              className="h-7 w-auto"
            />
            <Image
              src="/brand-wordmark-v2.png"
              alt="eSumbong"
              width={404}
              height={87}
              className="h-4 w-auto"
            />
          </Link>
          <nav className="flex flex-wrap gap-x-6 gap-y-2 text-[12.5px] text-[#71717A]">
            <a className="transition-colors duration-150 hover:text-[#0F172A]" href="#how-it-works">
              How it works
            </a>
            <a className="transition-colors duration-150 hover:text-[#0F172A]" href="#features">
              What you can report
            </a>
            <Link className="transition-colors duration-150 hover:text-[#0F172A]" href="/auth/login">
              Log in
            </Link>
            <Link className="transition-colors duration-150 hover:text-[#0F172A]" href="/auth/sign-up">
              Create account
            </Link>
          </nav>
          <p className="text-[12px] text-[#A1A1AA]">
            © 2026 eSumbong. Built for better communities.
          </p>
        </div>
      </footer>
    </main>
  );
}
