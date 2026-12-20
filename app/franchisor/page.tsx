import type { Metadata } from "next";
import FranchisorPortal from "@/components/portal/FranchisorPortal";

export const metadata: Metadata = {
  title: "Franchisor Brand Portal",
  description:
    "Create and manage franchise brands, investment packages, brochures, and franchise applications.",
};

export default function FranchisorPage() {
  return <FranchisorPortal />;
}
