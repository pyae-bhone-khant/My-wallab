import type { Metadata } from "next";
import { OfflineExperience } from "@/features/offline/components/offline-experience";

export const metadata: Metadata = { title: "Offline" };

export default function OfflinePage() {
  return <OfflineExperience />;
}
