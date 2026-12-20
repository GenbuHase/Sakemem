import { revalidatePath } from "next/cache";

export function revalidatePublicProfile(
  username: string,
  oldUsername?: string,
): void {
  // Next.js 16 仕様: 具象パスには type を付けずに再検証する
  revalidatePath(`/profile/${username}`);
  revalidatePath(`/profile/${username}/opengraph-image`);

  if (oldUsername && oldUsername !== username) {
    revalidatePath(`/profile/${oldUsername}`);
    revalidatePath(`/profile/${oldUsername}/opengraph-image`);
  }
}

export function revalidatePublicRecord(
  username: string,
  recordId: string,
): void {
  revalidatePath(`/profile/${username}/${recordId}`);
  revalidatePath(`/profile/${username}/${recordId}/opengraph-image`);
  revalidatePublicProfile(username);
}

export function revalidatePublicRecords(
  username: string,
  recordIds: readonly string[],
): void {
  const uniqueIds = new Set(recordIds);
  for (const recordId of uniqueIds) {
    revalidatePath(`/profile/${username}/${recordId}`);
    revalidatePath(`/profile/${username}/${recordId}/opengraph-image`);
  }
  revalidatePublicProfile(username);
}
