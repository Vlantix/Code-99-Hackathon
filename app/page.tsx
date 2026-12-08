import Link from "next/link";
import { BrandLockup } from "@/components/brand-lockup";
import { InstallPrompt } from "@/components/install-prompt";
import {
  ArrowUpRight,
  Camera,
  Check,
  CheckCircle2,
  Clock3,
  MapPin,
  MessageSquareText,
  Waves,
  Zap,
} from "lucide-react";

const reports = [
  { title: "Drainage blocked along Rizal Ave.", place: "Poblacion", age: "18 min ago", status: "Assigned", tone: "atlas-status-assigned", pin: "atlas-pin-teal" },
  { title: "Streetlight out on Mabini St.", place: "San Isidro", age: "2 hours ago", status: "In progress", tone: "atlas-status-progress", pin: "atlas-pin-gold" },
  { title: "Broken pavement near the plaza", place: "San Isidro", age: "Yesterday", status: "Resolved", tone: "atlas-status-resolved", pin: "atlas-pin-green" },
];

const steps = [
  { icon: Camera, title: "Show what happened", text: "Add a short description, a photo, and the exact place on the map." },
  { icon: MessageSquareText, title: "It reaches the right desk", text: "Your barangay team receives the details needed to take the next step." },
  { icon: CheckCircle2, title: "Follow the response", text: "Check updates on your report from the first review through resolution." },
];

const categories = ["Flooding", "Road damage", "Streetlights", "Waste collection", "Water service", "Public safety"];

export default function Home() {
  return (
    <main className="atlas-home min-h-screen bg-[#F0F4F2] text-[#163A36]">
      <InstallPrompt />
      <header className="sticky top-0 z-40 border-b border-[#D9E3DF] bg-[#F0F4F2]/95 backdrop-blur">
        <div className="mx-auto flex h-[76px] max-w-[1240px] items-center justify-between px-5 sm:px-8">
          <Link href="/" aria-label="eSumbong home" className="flex shrink-0 items-center"><BrandLockup tone="light" size="sm" /></Link>
          <nav aria-label="Main navigation" className="hidden items-center gap-8 text-[13px] font-medium text-[#49615C] md:flex">
            <a href="#how-it-works" className="hover:text-[#163A36]">How it works</a>
            <a href="#report-types" className="hover:text-[#163A36]">What you can report</a>
            <a href="#neighborhood" className="hover:text-[#163A36]">Neighborhood</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/auth/login" className="inline-flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-md border-2 border-[#168A83] bg-white px-3 text-[13px] font-bold text-[#116F69] shadow-sm transition hover:bg-[#E4F2EE] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168A83]">Log in</Link>
            <Link href="/auth/sign-up" className="inline-flex h-10 shrink-0 items-center gap-1 rounded-md bg-[#168A83] px-2.5 text-[11px] font-semibold text-white transition hover:bg-[#116F69] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168A83] min-[420px]:gap-2 min-[420px]:px-4 min-[420px]:text-[13px]">
              <span className="min-[420px]:hidden">Join</span><span className="hidden min-[420px]:inline">Join your community</span><ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <section className="atlas-hero border-b border-[#D9E3DF]">
        <div className="mx-auto grid max-w-[1240px] items-center gap-12 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[0.88fr_1.12fr] lg:gap-16 lg:py-24">
          <div className="max-w-[550px]">
            <p className="mb-5 flex items-center gap-2 text-[12px] font-semibold text-[#168A83]"><span className="h-2 w-2 rounded-full bg-[#E8B84F]" /> Barangay reporting, made visible</p>
            <h1 className="max-w-[12ch] text-[clamp(2.75rem,5vw,4.75rem)] font-bold leading-[0.99] tracking-[-0.045em] text-[#163A36]">
              Make your street a better place to live.
            </h1>
            <p className="mt-6 max-w-[48ch] text-[16px] leading-7 text-[#49615C]">
              Report a local problem with a photo and a pin. Your barangay team can act on the details, and you can follow what happens next.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/auth/login" className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-[#168A83] px-5 text-[14px] font-semibold text-white transition hover:bg-[#116F69]">File a report <ArrowUpRight className="h-4 w-4" /></Link>
              <a href="#how-it-works" className="inline-flex h-12 items-center justify-center rounded-md border border-[#B9CBC5] bg-white/70 px-5 text-[14px] font-semibold text-[#163A36] transition hover:bg-white">See how it works</a>
            </div>
            <div className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-[12px] font-medium text-[#58716A]">
              <span className="inline-flex items-center gap-1.5"><Check className="h-4 w-4 text-[#168A83]" /> Free for residents</span>
              <span className="inline-flex items-center gap-1.5"><Check className="h-4 w-4 text-[#168A83]" /> Updates stay with your report</span>
            </div>
          </div>

          <div id="neighborhood" className="atlas-board relative overflow-hidden border border-[#B9CBC5] bg-[#E4ECE8] p-3 shadow-[0_24px_60px_-38px_rgba(22,58,54,.45)] sm:p-5">
            <div className="flex items-center justify-between gap-4 border-b border-[#CAD8D2] px-2 pb-3">
              <div><p className="text-[13px] font-bold text-[#163A36]">Neighborhood reports</p><p className="mt-0.5 text-[11px] text-[#58716A]">Barangay San Isidro</p></div>
              <span className="inline-flex items-center gap-1.5 rounded-sm bg-white px-2.5 py-1.5 text-[10px] font-semibold text-[#49615C]"><span className="h-1.5 w-1.5 rounded-full bg-[#168A83]" /> Updated just now</span>
            </div>
            <div className="atlas-map relative mt-3 h-[218px] overflow-hidden border border-[#D2DED8] sm:h-[270px]" aria-label="Illustrated neighborhood map with report locations">
              <div className="atlas-road atlas-road-one" /><div className="atlas-road atlas-road-two" /><div className="atlas-road atlas-road-three" /><div className="atlas-road atlas-road-four" />
              <span className="atlas-map-label atlas-label-one">RIZAL AVE.</span><span className="atlas-map-label atlas-label-two">MABINI ST.</span><span className="atlas-map-label atlas-label-three">SAN ISIDRO</span>
              <span className="atlas-map-pin atlas-marker-one"><MapPin className="h-5 w-5" fill="currentColor" /></span>
              <span className="atlas-map-pin atlas-marker-two"><MapPin className="h-5 w-5" fill="currentColor" /></span>
              <span className="atlas-map-pin atlas-marker-three"><MapPin className="h-5 w-5" fill="currentColor" /></span>
              <span className="atlas-map-pin atlas-marker-alert" aria-label="Urgent report location"><MapPin className="h-5 w-5" fill="currentColor" /></span>
              <span className="atlas-map-key"><span className="h-2 w-2 rounded-full bg-[#DC4B43]" /> Urgent <span className="h-2 w-2 rounded-full bg-[#168A83]" /> Active <span className="h-2 w-2 rounded-full bg-[#E8B84F]" /> In progress</span>
            </div>
            <ul className="divide-y divide-[#DFE7E3] bg-white">
              {reports.map((report) => <li key={report.title} className="flex items-center gap-3 px-3 py-3.5 sm:px-4">
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${report.pin}`} />
                <span className="min-w-0 flex-1"><span className="block truncate text-[12px] font-semibold text-[#163A36]">{report.title}</span><span className="mt-0.5 block text-[10px] text-[#6B817A]">Brgy. {report.place} · {report.age}</span></span>
                <span className={`shrink-0 text-[10px] font-semibold ${report.tone}`}>{report.status}</span>
              </li>)}
            </ul>
          </div>
        </div>
      </section>

      <section className="border-b border-[#D9E3DF] bg-white">
        <div className="mx-auto grid max-w-[1240px] gap-4 px-5 py-7 sm:grid-cols-3 sm:px-8 sm:py-9">
          <div className="flex items-center gap-3 sm:border-r sm:border-[#D9E3DF]"><span className="font-heading text-[28px] font-bold leading-none text-[#168A83]">42,022</span><span className="max-w-[16ch] text-[12px] leading-5 text-[#58716A]">barangays mapped nationwide</span></div>
          <div className="flex items-center gap-3 sm:border-r sm:border-[#D9E3DF] sm:pl-8"><span className="font-heading text-[28px] font-bold leading-none text-[#168A83]">One</span><span className="max-w-[16ch] text-[12px] leading-5 text-[#58716A]">clear record for every concern</span></div>
          <div className="flex items-center gap-3 sm:pl-8"><span className="font-heading text-[28px] font-bold leading-none text-[#168A83]">Local</span><span className="max-w-[16ch] text-[12px] leading-5 text-[#58716A]">updates from the desk that responds</span></div>
        </div>
      </section>

      <section id="how-it-works" className="mx-auto max-w-[1240px] px-5 py-16 sm:px-8 sm:py-24">
        <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-end">
          <div><p className="text-[12px] font-semibold text-[#168A83]">A report people can act on</p><h2 className="mt-3 max-w-[14ch] text-[clamp(2rem,3vw,2.8rem)] font-bold leading-[1.05] tracking-[-0.035em] text-[#163A36]">From your street to the right desk.</h2></div>
          <p className="max-w-[54ch] text-[14px] leading-7 text-[#58716A] lg:justify-self-end">A useful report tells the team what happened, where to find it, and how to reach you with an update. eSumbong keeps those details and the response together.</p>
        </div>
        <div className="mt-12 grid gap-8 md:grid-cols-3 md:gap-10">
          {steps.map(({ icon: Icon, title, text }, index) => <article key={title} className="border-t-2 border-[#B9CBC5] pt-5">
            <div className="flex items-center justify-between"><Icon className="h-5 w-5 text-[#168A83]" strokeWidth={1.8} /><span className="font-heading text-[12px] font-semibold text-[#82968F]">{String(index + 1).padStart(2, "0")}</span></div>
            <h3 className="mt-5 text-[17px] font-bold text-[#163A36]">{title}</h3><p className="mt-2 max-w-[34ch] text-[13px] leading-6 text-[#6B817A]">{text}</p>
          </article>)}
        </div>
      </section>

      <section id="report-types" className="border-y border-[#D9E3DF] bg-[#E4ECE8]">
        <div className="mx-auto grid max-w-[1240px] gap-10 px-5 py-14 sm:px-8 sm:py-20 md:grid-cols-[0.8fr_1.2fr] md:items-center">
          <div><p className="text-[12px] font-semibold text-[#168A83]">What belongs on the map</p><h2 className="mt-3 max-w-[14ch] text-[clamp(1.8rem,3vw,2.5rem)] font-bold leading-[1.08] tracking-[-0.03em] text-[#163A36]">If it affects your neighborhood, report it.</h2><p className="mt-4 max-w-[44ch] text-[13px] leading-6 text-[#58716A]">Give your local team a clearer view of everyday problems and a way to share progress with the people who reported them.</p></div>
          <div className="grid grid-cols-2 gap-px border border-[#C9D8D2] bg-[#C9D8D2] sm:grid-cols-3">{categories.map((category, index) => <div key={category} className="flex min-h-[82px] items-center gap-3 bg-[#F7F9F7] px-3 sm:px-4"><span className="flex h-8 w-8 items-center justify-center bg-[#E4ECE8] text-[#168A83]">{index === 0 ? <Waves className="h-4 w-4" /> : index === 2 ? <Zap className="h-4 w-4" /> : index === 4 ? <Clock3 className="h-4 w-4" /> : <MapPin className="h-4 w-4" />}</span><span className="text-[12px] font-semibold text-[#284A44]">{category}</span></div>)}</div>
        </div>
      </section>

      <section className="bg-[#102B2D] text-white">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-7 px-5 py-12 sm:px-8 sm:py-16 md:flex-row md:items-center md:justify-between">
          <div><p className="text-[12px] font-semibold text-[#9FD6C9]">Start where you live</p><h2 className="mt-2 max-w-[18ch] text-[clamp(1.8rem,3vw,2.5rem)] font-bold leading-tight tracking-[-0.03em]">One clear report can help move things forward.</h2><p className="mt-3 max-w-[52ch] text-[13px] leading-6 text-[#B7C9C4]">Join your barangay and keep the report—and the response—in view.</p></div>
          <Link href="/auth/sign-up" className="inline-flex h-12 shrink-0 items-center justify-center gap-2 self-start rounded-md bg-[#E8B84F] px-5 text-[14px] font-bold text-[#193D37] transition hover:bg-[#F0CA70] md:self-center">Create your account <ArrowUpRight className="h-4 w-4" /></Link>
        </div>
      </section>

      <footer className="bg-[#F0F4F2]">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-5 py-7 sm:px-8 md:flex-row md:items-center md:justify-between">
          <Link href="/" aria-label="eSumbong home"><BrandLockup tone="light" size="md" /></Link>
          <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-6 gap-y-2 text-[12px] font-medium text-[#58716A]"><a href="#how-it-works" className="hover:text-[#163A36]">How it works</a><a href="#report-types" className="hover:text-[#163A36]">What you can report</a><Link href="/auth/login" className="hover:text-[#163A36]">Log in</Link><Link href="/auth/sign-up" className="hover:text-[#163A36]">Create account</Link></nav>
          <p className="text-[11px] text-[#82968F]">© 2026 eSumbong. For stronger neighborhoods.</p>
        </div>
      </footer>
    </main>
  );
}
