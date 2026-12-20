import type { Metadata } from "next";
import Logo from "@/components/ui/Logo";
import Button from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Page Not Found",
  robots: { index: false, follow: false },
};

// Custom 404 page for unknown routes (shown inside the root layout).
export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-navy-900 px-6 text-center text-white">
      <Logo tone="light" />
      <p className="font-display text-6xl font-extrabold text-gold-400">404</p>
      <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
        Page not found
      </h1>
      <p className="max-w-md text-royal-200">
        The page you are looking for does not exist or may have been moved.
      </p>
      <Button href="/" variant="primary" withArrow>
        Back to Home
      </Button>
    </main>
  );
}
