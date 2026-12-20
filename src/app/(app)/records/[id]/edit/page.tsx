import type { Metadata } from "next";
import { EditRecordPageContent } from "@/components/records/edit-record-page-content";

export const metadata: Metadata = {
  title: "記録を編集",
};

export default function EditRecordPage() {
  return <EditRecordPageContent />;
}
