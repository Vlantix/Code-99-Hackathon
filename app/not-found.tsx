import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-svh items-center justify-center bg-slate-50 px-6 text-slate-900">
      <div className="max-w-md text-center">
        <p className="text-sm font-bold uppercase tracking-widest text-teal-600">
          404
        </p>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight">
          We couldn&apos;t find that page
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          The link may be outdated, or the report may no longer be available.
        </p>
        <Link
          href="/dashboard"
          className="mt-6 inline-flex h-10 items-center justify-center rounded-xl bg-teal-600 px-5 text-sm font-semibold text-white transition hover:bg-teal-700"
        >
          Back to dashboard
        </Link>
      </div>
    </main>
  );
}
