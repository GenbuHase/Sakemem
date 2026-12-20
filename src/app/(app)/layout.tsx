import type { Metadata } from "next";
import { AuthenticatedApp } from "@/components/layout/authenticated-app";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AuthenticatedApp>{children}</AuthenticatedApp>;
}
