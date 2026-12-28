import type { Metadata } from "next";
import { PricingView } from "@/components/PricingView";

export const metadata: Metadata = {
  title: "AscentLab Pro Pricing",
  description:
    "Compare Free vs. AscentLab Pro plans, redeem school activation codes, and unlock unlimited Feynman voice & whiteboard mastery.",
};

export default function PricingPage() {
  return <PricingView />;
}
