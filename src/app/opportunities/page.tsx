import type { Metadata } from "next";
import OpportunitiesCatalog from "@/components/portal/OpportunitiesCatalog";

export const metadata: Metadata = {
  title: "Franchise Opportunities & Packages",
  description:
    "Explore live SBS Technologies franchise opportunities, investment tiers, inclusions, and apply online.",
};

export default function OpportunitiesPage() {
  return <OpportunitiesCatalog />;
}
