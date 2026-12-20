import type { Metadata } from "next";
import FranchiseePortal from "@/components/portal/FranchiseePortal";

export const metadata: Metadata = {
  title: "Franchisee Partner Portal",
  description:
    "Submit franchise applications, upload documents, track approval status, and manage partner support.",
};

export default function FranchiseePage() {
  return <FranchiseePortal />;
}
