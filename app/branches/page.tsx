import type { Metadata } from "next";
import BranchesPortal from "@/components/portal/BranchesPortal";

export const metadata: Metadata = {
  title: "Multi-Branch Management",
  description:
    "Create and manage franchise branches, assign branch managers, and monitor branch performance analytics.",
};

export default function BranchesPage() {
  return <BranchesPortal />;
}
