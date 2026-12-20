import type { Metadata } from "next";
import AuthPortal from "@/components/portal/AuthPortal";

export const metadata: Metadata = {
  title: "Partner Portal Sign In & Registration",
  description:
    "Sign in or register as a Franchisor or Franchisee on the SBS Technologies Franchise Partner Network.",
};

export default function AuthPage() {
  return <AuthPortal />;
}
