import { sanitizeNextPath } from "./safe-redirect";

type ClientAuthStatus = "loading" | "authenticated" | "anonymous";

export function getClientAuthRedirect(
  status: ClientAuthStatus,
  pathname: string,
): string | null {
  if (status !== "anonymous") return null;

  const safePathname = sanitizeNextPath(pathname, "/records");
  return `/login?next=${encodeURIComponent(safePathname)}`;
}
