// Loading UI shown while the dashboard (admin panel) route is being fetched.
export default function DashboardLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-screen items-center justify-center bg-navy-900"
    >
      <span className="size-10 animate-spin rounded-full border-4 border-white/20 border-t-gold-400" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
