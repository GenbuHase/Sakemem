import type { Metadata } from "next";
import { ProfileSettingsPageContent } from "@/components/profiles/profile-settings-page-content";

export const metadata: Metadata = {
  title: "プロフィール設定",
};

export default function SettingsProfilePage() {
  return <ProfileSettingsPageContent />;
}
