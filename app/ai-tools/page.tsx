import type { Metadata } from "next";
import AiToolsHub from "@/components/ai/AiToolsHub";

export const metadata: Metadata = {
  title: "AI Franchise Advisor, ROI Predictor & Location Intelligence",
  description:
    "Evaluate franchise budget fit, projected setup costs, break-even timelines, and city suitability.",
};

export default function AiToolsPage() {
  return <AiToolsHub />;
}
