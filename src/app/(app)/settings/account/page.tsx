import type { Metadata } from "next";
import { AccountSettingsPageContent } from "@/components/profiles/account-settings-page-content";

export const metadata: Metadata = {
  title: "アカウント設定",
};

export default function SettingsAccountPage() {
  return <AccountSettingsPageContent />;
}
