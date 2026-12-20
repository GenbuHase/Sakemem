export const siteName = "Sakemem";
export const defaultDescription = "お酒とおつまみの晩酌記録アプリ";

export function getMetadataBase(): URL {
  const url = process.env.NEXT_PUBLIC_SITE_URL;
  if (!url) {
    return new URL("http://localhost:3000");
  }
  return new URL(url);
}

export function truncateMetaText(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1)}…`;
}

export type OperatorInfo = {
  operatorName: string | null;
  contactEmail: string | null;
  reportUrl: string | null;
};

function sanitizeReportUrl(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:"
      ? parsed.toString()
      : null;
  } catch {
    return null;
  }
}

export function getOperatorInfo(): OperatorInfo {
  return {
    operatorName: process.env.NEXT_PUBLIC_OPERATOR_NAME?.trim() || null,
    contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || null,
    reportUrl: sanitizeReportUrl(process.env.NEXT_PUBLIC_REPORT_URL),
  };
}
