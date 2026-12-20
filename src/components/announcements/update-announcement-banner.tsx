"use client";

import { Megaphone, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useSyncExternalStore } from "react";
import {
  dismissAnnouncement,
  getDismissedAnnouncementIds,
  subscribeDismissedAnnouncements,
} from "@/lib/announcements/dismiss-storage";
import type { Announcement } from "@/lib/announcements/types";
import { cx } from "@/components/ui/styles";

type UpdateAnnouncementBannerProps = {
  announcement: Announcement;
};

export function UpdateAnnouncementBanner({
  announcement,
}: UpdateAnnouncementBannerProps) {
  const getSnapshot = useCallback(
    () => getDismissedAnnouncementIds().includes(announcement.id),
    [announcement.id],
  );
  const isDismissed = useSyncExternalStore(
    subscribeDismissedAnnouncements,
    getSnapshot,
    () => true,
  );

  if (isDismissed) {
    return null;
  }

  function handleDismiss() {
    dismissAnnouncement(announcement.id);
  }

  return (
    <div
      role="status"
      className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
    >
      <div className="flex items-start gap-3">
        <Megaphone className="mt-0.5 h-[18px] w-[18px] shrink-0 text-amber-600" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="font-medium">{announcement.title}</p>
          <p className="mt-1 leading-relaxed text-amber-900/90">
            {announcement.body}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
            <Link
              href="/changelog"
              className="font-medium text-amber-800 underline-offset-2 hover:underline"
            >
              すべて見る
            </Link>
            {announcement.link ? (
              <Link
                href={announcement.link.href}
                className="font-medium text-amber-800 underline-offset-2 hover:underline"
              >
                {announcement.link.label}
              </Link>
            ) : null}
          </div>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          className={cx(
            "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
            "text-amber-700 transition hover:bg-amber-100/80",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300",
          )}
          aria-label="お知らせを閉じる"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
