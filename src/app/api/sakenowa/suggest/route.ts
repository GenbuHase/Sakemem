import { NextResponse } from "next/server";
import { searchSakeBrands } from "@/lib/sakenowa/client";

const MAX_QUERY_LENGTH = 100;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") ?? "").slice(0, MAX_QUERY_LENGTH);

  try {
    const suggestions = await searchSakeBrands(query);

    return NextResponse.json(
      {
        suggestions,
        attributionUrl: "https://sakenowa.com",
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      },
    );
  } catch {
    return NextResponse.json(
      { error: "サジェストの取得に失敗しました。", suggestions: [] },
      { status: 502 },
    );
  }
}
