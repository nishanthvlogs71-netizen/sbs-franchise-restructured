// Loading UI shown while the /admin route is being fetched.
export default function AdminLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-screen items-center justify-center bg-white"
    >
      <div className="size-10 animate-spin rounded-full border-4 border-royal-200 border-t-royal-600" />
      <span className="sr-only">Loading admin panel…</span>
    </div>
  );
}
