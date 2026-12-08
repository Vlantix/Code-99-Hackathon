/**
 * Shared loading skeletons. They mirror the house layout (1180px column, white
 * rounded cards, 8px rhythm) so a pending route looks like the page that is
 * about to replace it instead of flashing an empty screen.
 */

function Block({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-lg bg-slate-200/70 ${className}`} />;
}

function Header() {
  return (
    <div>
      <Block className="h-5 w-48" />
      <Block className="mt-2 h-3 w-72" />
    </div>
  );
}

function CardRows({ rows }: { rows: number }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className="flex items-start gap-3 border-b border-slate-100 py-3 last:border-0 last:pb-0 first:pt-0"
        >
          <Block className="h-9 w-9 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1">
            <Block className="h-3 w-2/3" />
            <Block className="mt-2 h-2.5 w-full" />
            <Block className="mt-1.5 h-2.5 w-1/2" />
          </div>
          <Block className="h-6 w-16 shrink-0 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function PageSkeleton({
  variant = "list",
  rows = 4,
}: {
  variant?: "list" | "grid" | "detail" | "form" | "feed";
  rows?: number;
}) {
  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 py-5 sm:px-6">
      <Header />

      {variant === "grid" && (
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="rounded-xl border border-slate-200 bg-white p-4"
            >
              <Block className="h-3 w-24" />
              <Block className="mt-3 h-7 w-16" />
              <Block className="mt-2 h-2.5 w-20" />
            </div>
          ))}
        </div>
      )}

      {variant === "form" && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
          <Block className="h-3 w-32" />
          <Block className="mt-3 h-9 w-full" />
          <Block className="mt-3 h-20 w-full" />
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Block className="h-9 w-full" />
            <Block className="h-9 w-full" />
          </div>
          <Block className="mt-4 h-8 w-36" />
        </div>
      )}

      {variant === "detail" && (
        <>
          <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
            <Block className="h-4 w-1/2" />
            <Block className="mt-3 h-3 w-full" />
            <Block className="mt-2 h-3 w-5/6" />
            <Block className="mt-4 h-44 w-full rounded-lg" />
          </div>
          <div className="mt-3 rounded-xl border border-slate-200 bg-white p-4">
            <Block className="h-3 w-28" />
            <Block className="mt-3 h-3 w-full" />
            <Block className="mt-2 h-3 w-2/3" />
          </div>
        </>
      )}

      {variant === "feed" && (
        <>
          <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
            <Block className="h-3 w-40" />
            <Block className="mt-3 h-16 w-full" />
            <Block className="mt-3 h-8 w-28" />
          </div>
          <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1fr)_300px]">
            <CardRows rows={2} />
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <Block className="h-3 w-24" />
              <Block className="mt-3 h-2.5 w-full" />
              <Block className="mt-2 h-2.5 w-4/5" />
              <Block className="mt-2 h-2.5 w-3/5" />
            </div>
          </div>
        </>
      )}

      {(variant === "list" || variant === "grid") && (
        <div className="mt-3">
          <CardRows rows={rows} />
        </div>
      )}
    </div>
  );
}

/** Two-column triage queue (ticket rail + case panel). */
export function TriageSkeleton() {
  return (
    <div className="grid min-h-dvh grid-cols-1 bg-white lg:h-dvh lg:grid-cols-[432px_minmax(0,1fr)]">
      <section className="flex min-h-0 flex-col border-b border-slate-200 p-4 lg:h-dvh lg:border-b-0 lg:border-r">
        <Block className="h-5 w-56" />
        <Block className="mt-2 h-3 w-64" />
        <div className="mt-3 flex gap-1.5">
          {Array.from({ length: 4 }).map((_, index) => (
            <Block key={index} className="h-7 w-20 rounded-full" />
          ))}
        </div>
        <div className="mt-3 space-y-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="rounded-xl border border-slate-200 bg-white px-3 py-3"
            >
              <div className="flex items-center justify-between">
                <Block className="h-5 w-20 rounded-full" />
                <Block className="h-2.5 w-24" />
              </div>
              <Block className="mt-3 h-3 w-full" />
              <Block className="mt-1.5 h-3 w-4/5" />
              <div className="mt-2 flex gap-1.5">
                <Block className="h-5 w-24 rounded-md" />
                <Block className="h-5 w-20 rounded-md" />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="min-h-0 p-5">
        <div className="mx-auto w-full max-w-[900px]">
          <Block className="h-4 w-40" />
          <Block className="mt-3 h-24 w-full rounded-xl" />
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index}>
                <Block className="h-3 w-28" />
                <Block className="mt-2 h-9 w-full" />
              </div>
            ))}
          </div>
          <Block className="mt-4 h-3 w-32" />
          <Block className="mt-2 h-28 w-full rounded-xl" />
        </div>
      </section>
    </div>
  );
}

/** Staff directory: the two creation forms plus the account list. */
export function StaffSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1080px] px-4 py-5 sm:px-6">
      <Header />
      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, index) => (
          <div
            key={index}
            className="rounded-xl border border-slate-200 bg-white p-4"
          >
            <Block className="h-3 w-36" />
            <Block className="mt-3 h-8 w-full" />
            <Block className="mt-2 h-8 w-full" />
            <Block className="mt-2 h-8 w-full" />
            <Block className="mt-3 h-8 w-full" />
          </div>
        ))}
      </div>
      <div className="mt-3 rounded-xl border border-slate-200 bg-white p-4">
        <Block className="h-3 w-28" />
        <div className="mt-4 space-y-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <Block className="h-3 w-40" />
                <Block className="mt-2 h-2.5 w-56" />
              </div>
              <Block className="h-7 w-28 rounded-md" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Full app shell while the session is verified: the dark sidebar, the office
 * card and nav rows, plus the content skeleton. Shown for residents, barangay
 * officials and administrators alike until their role is known.
 */
export function AppShellSkeleton() {
  return (
    <div className="min-h-dvh bg-white lg:grid lg:grid-cols-[312px_minmax(0,1fr)]">
      <aside className="flex flex-col gap-3 border-b border-slate-800 bg-slate-900 px-3.5 py-4 lg:sticky lg:top-0 lg:h-dvh lg:min-h-0 lg:border-b-0 lg:border-r">
        <div className="flex animate-pulse items-center gap-2.5 px-0.5 pb-1">
          <div className="h-8 w-8 rounded-[10px] bg-slate-700/80" />
          <div className="min-w-0">
            <div className="h-3 w-28 rounded bg-slate-700/80" />
            <div className="mt-1.5 h-2 w-32 rounded bg-slate-800" />
          </div>
        </div>

        <div className="animate-pulse rounded-xl border border-slate-800 bg-slate-800/40 px-3 py-2.5">
          <div className="h-2 w-20 rounded bg-slate-700/70" />
          <div className="mt-2 h-3 w-40 rounded bg-slate-700/80" />
        </div>

        <div className="flex gap-1 overflow-hidden pb-1 lg:flex-col lg:gap-1 lg:pb-0">
          {Array.from({ length: 7 }).map((_, index) => (
            <div
              key={index}
              className="h-9 w-32 shrink-0 animate-pulse rounded-lg bg-slate-800 lg:w-full"
            />
          ))}
        </div>

        <div className="mt-auto hidden animate-pulse border-t border-slate-800 pt-3 lg:block">
          <div className="flex items-center gap-2 px-0.5">
            <div className="h-8 w-8 rounded-full bg-slate-700/80" />
            <div className="min-w-0 flex-1">
              <div className="h-3 w-24 rounded bg-slate-700/80" />
              <div className="mt-1.5 h-2 w-20 rounded bg-slate-800" />
            </div>
          </div>
        </div>
      </aside>

      <main className="min-w-0">
        <PageSkeleton rows={4} />
      </main>
    </div>
  );
}

/** Incident map: category chips, the map canvas and the incident rail. */
export function MapSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-4 sm:px-6 sm:py-5">
      <Header />
      <div className="mt-4 flex gap-1.5 overflow-hidden">
        {Array.from({ length: 6 }).map((_, index) => (
          <Block key={index} className="h-7 w-24 shrink-0 rounded-md" />
        ))}
      </div>
      <div className="mt-3 grid min-w-0 gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Block className="h-[min(58dvh,420px)] min-h-[300px] w-full rounded-xl sm:h-[500px]" />
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <Block className="h-3 w-28" />
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="mt-3">
              <Block className="h-3 w-full" />
              <Block className="mt-1.5 h-2.5 w-2/3" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
