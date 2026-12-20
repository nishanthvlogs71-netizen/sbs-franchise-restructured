"use client";

import Button from "@/components/ui/Button";

// Error UI for runtime errors inside the dashboard (admin panel) route.
export default function DashboardError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-navy-900 px-6 text-center text-white">
      <h1 className="font-display text-2xl font-bold text-white">Something went wrong</h1>
      <p className="max-w-md text-royal-200">
        The admin dashboard could not be displayed. Please try again.
      </p>
      <Button onClick={() => reset()} variant="primary">
        Try again
      </Button>
    </div>
  );
}
