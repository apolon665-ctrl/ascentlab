import type { Metadata } from "next";
import { SupportView } from "@/components/SupportView";

export const metadata: Metadata = {
  title: "Buy Me a Coffee — AscentLab",
  description:
    "Support AscentLab with an Apple, Coffee, Pizza, or Study Party, earn a permanent Supporter badge on your profile, and climb the Supporter Leaderboard.",
};

export default function SupportPage() {
  return <SupportView />;
}
