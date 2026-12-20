import type { PublicProfile } from "@/lib/profiles/types";
import { siteName, truncateMetaText } from "./site";

export function buildPublicProfileTitle(profile: Pick<PublicProfile, "display_name">): string {
  return `${profile.display_name} | ${siteName}`;
}

export function buildPublicProfileDescription(
  profile: Pick<PublicProfile, "bio" | "username">,
  recordCount: number,
): string {
  if (profile.bio) {
    return truncateMetaText(profile.bio, 120);
  }
  return `@${profile.username} の公開晩酌記録（${recordCount}件）`;
}

export function buildPublicProfileMetadataInput(
  profile: PublicProfile,
  recordCount: number,
) {
  return {
    title: buildPublicProfileTitle(profile),
    description: buildPublicProfileDescription(profile, recordCount),
    path: `/@${profile.username}`,
    robots: { index: true, follow: true } as const,
  };
}
