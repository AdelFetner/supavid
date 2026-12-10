import type { Metadata } from "next";
import { WallScreen } from "@/components/wall/wall-screen";

export const metadata: Metadata = {
  title: "Supavid wall",
  description: "Live wall of the newest Supavid videos, with a code to make your own.",
  robots: { index: false, follow: false },
};

export default function WallPage() {
  return <WallScreen />;
}
