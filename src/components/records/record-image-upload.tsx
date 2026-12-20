"use client";

import { useEffect, useRef, useState } from "react";
import {
  discardUploadedRecordImage,
  uploadRecordImage,
} from "@/app/actions/records";
import { Button } from "@/components/ui/button";
import { validateRecordImageFile } from "@/lib/records/record-image";

type RecordImageUploadProps = {
  initialImagePath?: string | null;
  initialPreviewUrl?: string | null;
  onUploadingChange?: (uploading: boolean) => void;
};

export function RecordImageUpload({
  initialImagePath = null,
  initialPreviewUrl = null,
  onUploadingChange,
}: RecordImageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [imagePath, setImagePath] = useState<string | null>(initialImagePath);
  const [remotePreviewUrl, setRemotePreviewUrl] = useState<string | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [cleared, setCleared] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 今回フォーム内で新規アップロードした一時画像だけ削除時に即時破棄する
  const [uploadedInSessionPath, setUploadedInSessionPath] = useState<string | null>(null);

  const previewUrl =
    localPreviewUrl ??
    remotePreviewUrl ??
    (!cleared && imagePath === initialImagePath ? initialPreviewUrl : null);

  useEffect(() => {
    if (!localPreviewUrl) return;
    return () => {
      URL.revokeObjectURL(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  async function handleFileChange(file: File | null) {
    if (!file) return;

    const validation = validateRecordImageFile(file);
    if (!validation.ok) {
      setError(validation.error);
      return;
    }

    setError(null);
    setCleared(false);
    setLocalPreviewUrl(URL.createObjectURL(file));
    setUploading(true);
    onUploadingChange?.(true);

    try {
      const formData = new FormData();
      formData.set("image", file);
      const result = await uploadRecordImage(formData);

      if (result.error || !result.imagePath) {
        setError(result.error ?? "画像のアップロードに失敗しました。");
        setLocalPreviewUrl(null);
        return;
      }

      if (uploadedInSessionPath) {
        void discardUploadedRecordImage(uploadedInSessionPath).catch(
          () => undefined,
        );
      }

      setImagePath(result.imagePath);
      setUploadedInSessionPath(result.imagePath);
      setRemotePreviewUrl(result.previewUrl ?? null);
      setLocalPreviewUrl(null);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    } catch {
      setError("画像のアップロードに失敗しました。通信環境を確認してください。");
      setLocalPreviewUrl(null);
    } finally {
      setUploading(false);
      onUploadingChange?.(false);
    }
  }

  function handleRemove() {
    if (uploadedInSessionPath) {
      void discardUploadedRecordImage(uploadedInSessionPath).catch(
        () => undefined,
      );
      setUploadedInSessionPath(null);
    }
    setImagePath(null);
    setRemotePreviewUrl(null);
    setLocalPreviewUrl(null);
    setCleared(true);
    setError(null);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-3">
      <input type="hidden" name="image_path" value={imagePath ?? ""} />

      {previewUrl ? (
        <div className="overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt="添付写真のプレビュー"
            className="max-h-64 w-full object-cover"
          />
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0] ?? null;
            void handleFileChange(file);
          }}
        />
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
        >
          {uploading
            ? "アップロード中..."
            : previewUrl
              ? "写真を変更"
              : "写真を選ぶ"}
        </Button>
        {previewUrl || imagePath ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={uploading}
            onClick={handleRemove}
          >
            写真を外す
          </Button>
        ) : null}
      </div>

      <p className="text-xs text-zinc-500">
        任意・JPEG / PNG / WebP（2 MB 以下・最大 1200px に自動最適化）。非公開記録の写真は本人以外アクセスできません。
      </p>

      {error ? (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}
