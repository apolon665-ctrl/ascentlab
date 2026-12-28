import type { Metadata } from "next";
import { LeaderboardView } from "@/components/LeaderboardView";

export const metadata: Metadata = {
  title: "Summit Leaderboard",
  description:
    "Climb the AscentLab mountain of mastery. Compare Ascent XP, Clarity Scores, and daily Feynman streaks across learners.",
};

export default function LeaderboardPage() {
  return <LeaderboardView />;
}
