import { ImageResponse } from "next/og";
import { getCategoryLabel } from "@/lib/constants/categories";
import {
  buildOgImageOptions,
  loadOgFonts,
  OG_FONT_FAMILY,
} from "@/lib/metadata/og-fonts";
import {
  fetchOgRecordImageDataUrl,
  truncateOgText,
} from "@/lib/metadata/og-image-utils";
import { siteName } from "@/lib/metadata/site";
import { getPairPartnerNames } from "@/lib/sharing/build-share-text";
import { getSharedRecordPageData } from "@/lib/sharing/public-data";

export const alt = "Sakemem 共有記録";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

type Props = {
  params: Promise<{ username: string; id: string }>;
};

export default async function Image({ params }: Props) {
  const { username, id } = await params;
  const { record, pairRecords, imageUrls } = await getSharedRecordPageData(
    username,
    id,
  );

  if (!record) {
    return new Response("Not Found", { status: 404 });
  }

  const signedPhotoUrl = record.image_path
    ? imageUrls[record.image_path]
    : null;
  const [fonts, photoDataUrl] = await Promise.all([
    loadOgFonts(),
    fetchOgRecordImageDataUrl(signedPhotoUrl),
  ]);

  let pairLabel = "";
  const partnerNames = getPairPartnerNames(pairRecords, record);
  if (partnerNames.length > 0) {
    pairLabel = `合わせて: ${partnerNames.join("、")}`;
  }

  const recordName = truncateOgText(record.name, photoDataUrl ? 22 : 32);
  const producer = record.producer
    ? truncateOgText(record.producer, photoDataUrl ? 28 : 48)
    : null;
  const pairLabelSanitized = pairLabel
    ? truncateOgText(pairLabel, photoDataUrl ? 34 : 64)
    : "";
  const profileUsername = truncateOgText(record.profile_username, 24);
  const profileDisplayName = truncateOgText(record.profile_display_name, 24);
  const rating =
    record.rating !== null ? `★${record.rating}` : "評価なし";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 64,
          background: "linear-gradient(135deg, #18181b 0%, #3f3f46 100%)",
          color: "white",
          fontFamily: OG_FONT_FAMILY,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 48,
            flex: 1,
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 16,
              flex: 1,
              minWidth: 0,
            }}
          >
            <div
              style={{
                alignSelf: "flex-start",
                padding: "8px 16px",
                borderRadius: 999,
                background: "rgba(255,255,255,0.15)",
                fontSize: 24,
              }}
            >
              {getCategoryLabel(record.category)}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: photoDataUrl ? 48 : 56,
                fontWeight: 700,
                lineHeight: 1.2,
              }}
            >
              {recordName}
            </div>
            {producer ? (
              <div style={{ display: "flex", fontSize: 28, opacity: 0.85 }}>
                {producer}
              </div>
            ) : null}
            <div style={{ display: "flex", fontSize: 36, color: "#fbbf24" }}>
              {rating}
            </div>
            {pairLabelSanitized ? (
              <div style={{ display: "flex", fontSize: 26, opacity: 0.9 }}>
                {pairLabelSanitized}
              </div>
            ) : null}
          </div>

          {photoDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photoDataUrl}
              alt=""
              width={360}
              height={360}
              style={{
                borderRadius: 24,
                objectFit: "cover",
                flexShrink: 0,
                border: "2px solid rgba(255,255,255,0.18)",
              }}
            />
          ) : null}
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: 24,
            opacity: 0.9,
          }}
        >
          <span>
            @{profileUsername} · {profileDisplayName}
          </span>
          <span>{siteName}</span>
        </div>
      </div>
    ),
    buildOgImageOptions(fonts, size),
  );
}
