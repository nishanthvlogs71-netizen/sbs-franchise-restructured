"use client";

// Error UI for runtime errors inside the /admin route.
export default function AdminError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex min-h-screen flex-col items-center justify-center gap-4 bg-white px-4 text-center"
    >
      <h2 className="text-xl font-semibold text-navy-900">
        Something went wrong
      </h2>
      <p className="text-sm text-slate-600">
        The admin panel hit an unexpected error. Please try again.
      </p>
      <button
        type="button"
        onClick={() => reset()}
        className="rounded-lg bg-royal-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-royal-700"
      >
        Try again
      </button>
    </div>
  );
}
