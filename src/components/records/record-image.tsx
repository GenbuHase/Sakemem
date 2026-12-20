"use client";

import { useState } from "react";

type RecordImageProps = {
  src: string;
  alt: string;
};

export function RecordImage({ src, alt }: RecordImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src || src === failedSrc) {
    return null;
  }

  return (
    <div className="mt-3 overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        onError={() => setFailedSrc(src)}
        className="max-h-72 w-full object-cover"
      />
    </div>
  );
}
