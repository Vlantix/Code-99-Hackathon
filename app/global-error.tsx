"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-svh items-center justify-center bg-slate-50 px-6 text-slate-900">
        <div className="max-w-md text-center">
          <h1 className="text-3xl font-extrabold tracking-tight">
            Application error
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Something went wrong while starting the application.
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-6 inline-flex h-10 items-center justify-center rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white"
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
