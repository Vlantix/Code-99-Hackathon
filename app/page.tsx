import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  BrainCircuit,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  FilePlus2,
  MapPin,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
  UsersRound,
  Waves,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const features = [
  {
    icon: BrainCircuit,
    title: "AI that gets the details",
    description:
      "Every report is automatically categorized, prioritized, and matched with the right department.",
    tone: "bg-[#eaf2ff] text-[#3564c5]",
  },
  {
    icon: Camera,
    title: "Show what’s happening",
    description:
      "Add photos and a location so your local team can understand the issue at a glance.",
    tone: "bg-[#fff2df] text-[#ad6c1d]",
  },
  {
    icon: Bell,
    title: "Know when things move",
    description:
      "Get clear updates as your report is reviewed, assigned, and resolved by your community.",
    tone: "bg-[#e7f5ef] text-[#328264]",
  },
];

const categories = [
  { icon: Waves, label: "Flooding", color: "text-sky-700 bg-sky-50" },
  { icon: Zap, label: "Electricity", color: "text-amber-700 bg-amber-50" },
  { icon: MapPin, label: "Road damage", color: "text-orange-700 bg-orange-50" },
  { icon: UsersRound, label: "Waste & more", color: "text-emerald-700 bg-emerald-50" },
];

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#f8fafc] text-[#0f172a]">
      <div className="bg-[#1e3a8a] px-4 py-2 text-center text-xs font-medium tracking-wide text-white/90 sm:text-sm">
        <span className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-[#a7e5b7] align-middle" />
        A more connected community starts with being heard.
      </div>

      <header className="sticky top-0 z-40 border-b border-[#e2e8f0] bg-[#f8fafc]/95 backdrop-blur">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-3" aria-label="CivicLink home">
            <span className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-[#1e3a8a] text-white">
              <ShieldCheck className="h-[21px] w-[21px]" strokeWidth={2.2} />
            </span>
            <span className="leading-tight">
              <span className="block text-[17px] font-extrabold tracking-[-0.04em] text-[#1e3a8a]">
                CIVICLINK
                <span className="ml-1 text-[#2563eb]">AI</span>
              </span>
              <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#64748b]">
                Your community portal
              </span>
            </span>
          </Link>

          <nav className="hidden items-center gap-9 text-sm font-medium text-[#475569] md:flex">
            <a className="transition-colors hover:text-[#1e3a8a]" href="#how-it-works">How it works</a>
            <a className="transition-colors hover:text-[#1e3a8a]" href="#community">Community</a>
            <a className="transition-colors hover:text-[#1e3a8a]" href="#features">What you can report</a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <Button
              variant="ghost"
              size="sm"
              className="hidden font-semibold text-[#1e3a8a] hover:bg-[#eff6ff] sm:inline-flex"
              asChild
            >
              <Link href="/auth/login">Log in</Link>
            </Button>
            <Button
              size="sm"
              className="h-10 rounded-xl bg-[#2563eb] px-4 font-semibold text-white shadow-sm hover:bg-[#1d4ed8] sm:px-5"
              asChild
            >
              <Link href="/auth/sign-up">
                <span className="hidden sm:inline">Join your community</span>
                <span className="sm:hidden">Get started</span>
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <section className="relative">
        <div className="pointer-events-none absolute -right-52 -top-20 h-[560px] w-[560px] rounded-full bg-[#eff6ff] blur-[2px]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 pb-20 pt-14 sm:px-8 sm:pb-24 sm:pt-20 lg:grid-cols-[1.02fr_0.98fr] lg:gap-16 lg:pb-28 lg:pt-24">
          <div className="max-w-[620px]">
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-[#bfdbfe] bg-white/80 px-3.5 py-2 text-xs font-semibold text-[#1e40af] shadow-sm">
              <Sparkles className="h-3.5 w-3.5 text-[#2563eb]" />
              A clearer line between you and local action
            </div>
            <h1 className="max-w-[650px] text-[clamp(3.2rem,6vw,5.6rem)] font-semibold leading-[0.99] tracking-[-0.065em] text-[#1e3a8a]">
              Better streets
              <br />
              start with <span className="font-serif font-medium italic text-[#2563eb]">your voice.</span>
            </h1>
            <p className="mt-7 max-w-[500px] text-base leading-7 text-[#475569] sm:text-lg sm:leading-8">
              From a broken streetlight to a flooded road, report what matters
              and follow every step toward a better neighborhood.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Button
                size="lg"
                className="h-[54px] rounded-xl bg-[#2563eb] px-6 text-[15px] font-semibold text-white shadow-[0_8px_20px_rgba(37,99,235,0.16)] hover:bg-[#1d4ed8]"
                asChild
              >
                <Link href="/auth/login">
                  <FilePlus2 className="h-[18px] w-[18px]" />
                  Report a community issue
                  <ArrowUpRight className="ml-1 h-4 w-4" />
                </Link>
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="h-[54px] rounded-xl border-[#cbd5e1] bg-white/70 px-6 text-[15px] font-semibold text-[#1e3a8a] hover:bg-white"
                asChild
              >
                <a href="#how-it-works">
                  See how it works
                  <ChevronRight className="h-4 w-4" />
                </a>
              </Button>
            </div>
            <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs font-medium text-[#718078]">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#63916e]" />
                Free for every resident
              </span>
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#63916e]" />
                Your report, your updates
              </span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[570px] lg:ml-auto">
            <div className="absolute -left-7 top-16 z-10 hidden rounded-2xl border border-[#e8e9df] bg-white px-4 py-3 shadow-[0_12px_35px_rgba(29,55,43,0.1)] sm:block">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#e8f4eb] text-[#47785a]">
                  <Check className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-xs font-bold text-[#233b2f]">Report received</span>
                  <span className="mt-0.5 block text-[10px] text-[#89948c]">Your voice is in good hands</span>
                </span>
              </div>
            </div>

            <div className="overflow-hidden rounded-[28px] border border-[#e4e6dc] bg-white p-3 shadow-[0_30px_90px_-40px_rgba(31,60,44,0.3)] sm:rounded-[32px] sm:p-4">
              <div className="flex items-center justify-between px-2 pb-3 pt-1 sm:px-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#89958c]">Community pulse</p>
                  <p className="mt-1 text-sm font-bold text-[#233b2f]">Around your neighborhood</p>
                </div>
                <span className="flex items-center gap-1.5 rounded-full bg-[#eff6ee] px-2.5 py-1.5 text-[10px] font-semibold text-[#507452]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#70a477]" />
                  Live updates
                </span>
              </div>

              <div className="relative h-[225px] overflow-hidden rounded-[21px] bg-[#edf1e8] sm:h-[260px]">
                <div className="absolute inset-0 opacity-60" aria-hidden="true">
                  <div className="absolute -left-10 top-10 h-24 w-[120%] -rotate-[12deg] rounded-[50%] border-[13px] border-white/90" />
                  <div className="absolute -left-8 top-[112px] h-24 w-[120%] rotate-[13deg] rounded-[50%] border-[11px] border-white/90" />
                  <div className="absolute left-[27%] top-[-60px] h-[360px] w-20 rotate-[28deg] rounded-[50%] border-[12px] border-white/90" />
                  <div className="absolute right-[15%] top-[-50px] h-[350px] w-14 -rotate-[23deg] rounded-[50%] border-[10px] border-white/90" />
                  <div className="absolute left-[8%] top-[20%] h-12 w-20 rotate-[-12deg] rounded-[45%] bg-[#dce8d3]" />
                  <div className="absolute right-[8%] top-[52%] h-16 w-24 rotate-[12deg] rounded-[45%] bg-[#dce8d3]" />
                  <div className="absolute bottom-[-18px] left-[42%] h-16 w-24 rotate-[-8deg] rounded-[45%] bg-[#dce8d3]" />
                </div>
                <div className="absolute left-[19%] top-[31%] flex h-10 w-10 items-center justify-center rounded-full border-[4px] border-white bg-[#e9a451] text-white shadow-md">
                  <Zap className="h-4 w-4" />
                </div>
                <div className="absolute left-[58%] top-[20%] flex h-10 w-10 items-center justify-center rounded-full border-[4px] border-white bg-[#538c75] text-white shadow-md">
                  <Waves className="h-4 w-4" />
                </div>
                <div className="absolute right-[17%] top-[59%] flex h-10 w-10 items-center justify-center rounded-full border-[4px] border-white bg-[#d87e62] text-white shadow-md">
                  <MapPin className="h-4 w-4" />
                </div>
                <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-xl border border-white/80 bg-white/90 px-3 py-2 shadow-sm backdrop-blur">
                  <MapPin className="h-3.5 w-3.5 text-[#547961]" />
                  <span className="text-[11px] font-semibold text-[#53645a]">San Isidro &amp; nearby</span>
                </div>
                <div className="absolute bottom-3 right-3 rounded-xl border border-white/80 bg-white/90 px-3 py-2 text-[10px] font-semibold text-[#6c796f] shadow-sm backdrop-blur">
                  12 community reports
                </div>
              </div>

              <div className="mt-3 rounded-[20px] border border-[#eef0e9] bg-[#fcfcfa] p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#fff1de] text-[#bd7827]">
                      <Zap className="h-[17px] w-[17px]" />
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-sm font-bold text-[#263a2e]">Streetlight out on Mabini St.</h2>
                        <span className="rounded-full bg-[#fff3df] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#a46b27]">In progress</span>
                      </div>
                      <p className="mt-1.5 flex items-center gap-1 text-[11px] text-[#879188]">
                        <MapPin className="h-3 w-3" />
                        Barangay San Isidro
                        <span className="mx-1">·</span>
                        <Clock3 className="h-3 w-3" />
                        2 hours ago
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-[#9ba49c]" />
                </div>
                <div className="mt-4 flex items-center gap-2 border-t border-[#edf0e9] pt-3">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#e4eee3] text-[9px] font-bold text-[#527455]">AI</span>
                  <p className="text-[10px] leading-4 text-[#77847a]">
                    Matched with <span className="font-semibold text-[#536c59]">Electrical Services</span>
                  </p>
                  <span className="ml-auto text-[10px] font-semibold text-[#d97706]">High priority</span>
                </div>
              </div>
            </div>

            <div className="absolute -bottom-5 right-5 hidden items-center gap-2.5 rounded-2xl border border-[#e8e9df] bg-white px-4 py-3 shadow-[0_12px_35px_rgba(29,55,43,0.1)] sm:flex">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#eaf4ed] text-[#568368]">
                <UsersRound className="h-4 w-4" />
              </span>
              <span className="text-xs font-bold text-[#294132]">Neighbors working together</span>
            </div>
          </div>
        </div>
      </section>

      <section id="community" className="border-y border-[#e2e8f0] bg-white">
        <div className="mx-auto grid max-w-7xl gap-6 px-5 py-8 sm:px-8 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.17em] text-[#64748b]">One small report can make a real difference</p>
            <p className="mt-1.5 text-lg font-semibold tracking-[-0.025em] text-[#1e3a8a]">A better-informed community is a stronger community.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {categories.map(({ icon: Icon, label, color }) => (
              <span key={label} className={`inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold ${color}`}>
                <Icon className="h-3.5 w-3.5" />
                {label}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-end">
          <div>
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.18em] text-[#1e40af]">Small steps. Meaningful change.</p>
            <h2 className="max-w-[440px] text-4xl font-semibold leading-[1.08] tracking-[-0.055em] text-[#1e3a8a] sm:text-5xl">
              Your neighborhood, moving forward.
            </h2>
          </div>
          <p className="max-w-[520px] text-[15px] leading-7 text-[#475569] lg:justify-self-end">
            CIVICLINK brings residents and local teams together around the things
            that make a community work—clear reports, thoughtful responses, and
            progress everyone can follow.
          </p>
        </div>

        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {features.map(({ icon: Icon, title, description, tone }, index) => (
            <article key={title} className="group rounded-[24px] border border-[#e2e8f0] bg-white p-6 transition-all duration-200 hover:-translate-y-1 hover:border-[#bfdbfe] hover:shadow-[0_18px_40px_-28px_rgba(30,58,138,0.18)] sm:p-7">
              <div className="flex items-center justify-between">
                <span className={`flex h-12 w-12 items-center justify-center rounded-[15px] ${tone}`}>
                  <Icon className="h-[21px] w-[21px]" />
                </span>
                <span className="text-xs font-semibold tracking-[0.13em] text-[#b2bbb0]">0{index + 1}</span>
              </div>
              <h3 className="mt-7 text-lg font-bold tracking-[-0.025em] text-[#0f172a]">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-[#64748b]">{description}</p>
              <div className="mt-6 flex items-center gap-2 text-xs font-semibold text-[#1e40af]">
                Designed around people
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </div>
            </article>
          ))}
        </div>
      </section>

      <section id="how-it-works" className="bg-[#f1f5f9]">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
          <div className="text-center">
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.18em] text-[#1e40af]">Simple by design</p>
            <h2 className="text-3xl font-semibold tracking-[-0.05em] text-[#1e3a8a] sm:text-4xl">From your report to real progress.</h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-[#475569] sm:text-base">
              No guessing where to send it. No wondering what happened next.
            </p>
          </div>

          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {[
              {
                number: "01",
                icon: MessageSquareText,
                title: "Tell us what’s happening",
                text: "Describe the concern, add a photo, and pin the place it needs attention.",
              },
              {
                number: "02",
                icon: BrainCircuit,
                title: "We help get it there",
                text: "AI helps organize your report and suggests the team best suited to help.",
              },
              {
                number: "03",
                icon: CheckCircle2,
                title: "Follow the response",
                text: "See updates from your local team and know when your concern is resolved.",
              },
            ].map(({ number, icon: Icon, title, text }) => (
              <article key={number} className="relative rounded-[22px] border border-[#e2e8f0] bg-white p-6 sm:p-7">
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[#eff6ff] text-[#1e40af]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="font-serif text-2xl italic text-[#9caf99]">{number}</span>
                </div>
                <h3 className="mt-6 text-base font-bold text-[#0f172a]">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#64748b]">{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="px-5 py-16 sm:px-8 sm:py-24">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[28px] bg-[#1e3a8a] px-6 py-12 text-center sm:rounded-[34px] sm:px-12 sm:py-16">
          <div className="pointer-events-none absolute -right-20 -top-32 h-72 w-72 rounded-full border border-white/10" />
          <div className="pointer-events-none absolute -right-8 -top-20 h-52 w-52 rounded-full border border-white/10" />
          <div className="pointer-events-none absolute -bottom-36 -left-24 h-80 w-80 rounded-full bg-[#2563eb]/20 blur-2xl" />
          <div className="relative mx-auto max-w-2xl">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-[#bfdbfe]">
              <Building2 className="h-6 w-6" />
            </span>
            <p className="mt-5 text-xs font-bold uppercase tracking-[0.18em] text-[#bfdbfe]">Your voice belongs here</p>
            <h2 className="mt-3 text-3xl font-semibold leading-tight tracking-[-0.05em] text-white sm:text-4xl">
              Let’s make your neighborhood a little better.
            </h2>
            <p className="mx-auto mt-4 max-w-lg text-sm leading-6 text-white/70 sm:text-base">
              Create an account to share a concern, stay in the loop, and be part of local progress.
            </p>
            <Button
              size="lg"
              className="mt-8 h-[52px] rounded-xl bg-white px-6 font-semibold text-[#1e3a8a] hover:bg-[#eff6ff]"
              asChild
            >
              <Link href="/auth/sign-up">
                Get started for free
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#e2e8f0] bg-[#f8fafc]">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-8 sm:px-8 md:flex-row md:items-center md:justify-between">
          <Link href="/" className="flex items-center gap-2.5" aria-label="CivicLink home">
            <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#1e3a8a] text-white">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <span className="text-sm font-extrabold tracking-[-0.03em] text-[#1e3a8a]">CIVICLINK AI</span>
          </Link>
          <nav className="flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-[#64748b]">
            <a className="hover:text-[#1e40af]" href="#how-it-works">How it works</a>
            <a className="hover:text-[#1e40af]" href="#community">Community</a>
            <Link className="hover:text-[#1e40af]" href="/auth/login">Log in</Link>
            <Link className="hover:text-[#1e40af]" href="/auth/sign-up">Create account</Link>
          </nav>
          <p className="text-xs text-[#8b948b]">© 2026 CIVICLINK AI. Built for better communities.</p>
        </div>
      </footer>
    </main>
  );
}
