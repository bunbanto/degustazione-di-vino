"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { t, type Lang } from "@/i18n/i18n";
import {
  isBackgroundRemovalAbortError,
  removeImageBackground,
} from "@/utils/removeImageBackground";

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

type UploadMode = "original" | "remove-bg";
type ActiveVariant = "existing" | "original" | "cutout";

interface DrinkImageUploaderProps {
  lang: Lang;
  initialImageUrl?: string;
  previewVariant?: "wide" | "compact";
  onImageChange: (payload: {
    file: File | null;
    removeExisting: boolean;
  }) => void;
  onProcessingChange?: (isProcessing: boolean) => void;
}

/**
 * Reusable image uploader that attaches the selected photo immediately and lets
 * the user choose between keeping the original or applying background removal.
 */
export default function DrinkImageUploader({
  lang,
  initialImageUrl,
  previewVariant = "wide",
  onImageChange,
  onProcessingChange,
}: DrinkImageUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const nextUploadModeRef = useRef<UploadMode | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);
  const originalUrlRef = useRef<string | null>(null);
  const cutoutUrlRef = useRef<string | null>(null);

  const onImageChangeRef = useRef(onImageChange);
  const onProcessingChangeRef = useRef(onProcessingChange);
  onImageChangeRef.current = onImageChange;
  onProcessingChangeRef.current = onProcessingChange;

  const [uploadMode, setUploadMode] = useState<UploadMode>("original");
  const [activeVariant, setActiveVariant] = useState<ActiveVariant>(
    initialImageUrl ? "existing" : "original",
  );
  const [existingUrl, setExistingUrl] = useState<string | undefined>(
    initialImageUrl,
  );
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const [originalPreviewUrl, setOriginalPreviewUrl] = useState<string | null>(
    null,
  );
  const [cutoutFile, setCutoutFile] = useState<File | null>(null);
  const [cutoutPreviewUrl, setCutoutPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState("");

  const revokeUrl = useCallback((url: string | null) => {
    if (url && url.startsWith("blob:")) {
      URL.revokeObjectURL(url);
    }
  }, []);

  const cancelProcessing = useCallback(() => {
    requestIdRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsProcessing(false);
    setProgress(null);
    onProcessingChangeRef.current?.(false);
  }, []);

  // Reset local state when the initial card image prop changes (e.g. switching cards)
  useEffect(() => {
    cancelProcessing();
    revokeUrl(originalUrlRef.current);
    revokeUrl(cutoutUrlRef.current);
    originalUrlRef.current = null;
    cutoutUrlRef.current = null;

    setExistingUrl(initialImageUrl);
    setOriginalFile(null);
    setOriginalPreviewUrl(null);
    setCutoutFile(null);
    setCutoutPreviewUrl(null);
    setActiveVariant(initialImageUrl ? "existing" : "original");
    setUploadError("");
  }, [initialImageUrl, cancelProcessing, revokeUrl]);

  // Cleanup object URLs and in-flight processing on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      revokeUrl(originalUrlRef.current);
      revokeUrl(cutoutUrlRef.current);
    };
  }, [revokeUrl]);

  const validateFile = useCallback(
    (file: File): boolean => {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        setUploadError(t(lang, "form.image.allowed"));
        return false;
      }
      if (file.size > MAX_IMAGE_SIZE) {
        setUploadError(t(lang, "form.image.maxSize"));
        return false;
      }
      setUploadError("");
      return true;
    },
    [lang],
  );

  const runBackgroundRemoval = useCallback(
    async (getSourceFile: (signal: AbortSignal) => Promise<File> | File) => {
      cancelProcessing();
      const currentRequestId = ++requestIdRef.current;
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsProcessing(true);
      setProgress(null);
      setUploadError("");
      onProcessingChangeRef.current?.(true);

      try {
        const sourceFile = await getSourceFile(controller.signal);
        if (requestIdRef.current !== currentRequestId) return;

        const processed = await removeImageBackground(sourceFile, {
          signal: controller.signal,
          onProgress: (value) => {
            if (requestIdRef.current === currentRequestId) {
              setProgress(value);
            }
          },
        });

        if (requestIdRef.current !== currentRequestId) return;

        revokeUrl(cutoutUrlRef.current);
        const nextCutoutUrl = URL.createObjectURL(processed);
        cutoutUrlRef.current = nextCutoutUrl;

        setCutoutFile(processed);
        setCutoutPreviewUrl(nextCutoutUrl);
        setActiveVariant("cutout");
        onImageChangeRef.current({ file: processed, removeExisting: false });
      } catch (error) {
        if (
          requestIdRef.current !== currentRequestId ||
          isBackgroundRemovalAbortError(error)
        ) {
          return;
        }
        console.error("Background removal failed:", error);
        setUploadError(t(lang, "form.image.processingFailed"));
      } finally {
        if (requestIdRef.current === currentRequestId) {
          abortControllerRef.current = null;
          setIsProcessing(false);
          setProgress(null);
          onProcessingChangeRef.current?.(false);
        }
      }
    },
    [cancelProcessing, lang, revokeUrl],
  );

  const handleSelectedFile = useCallback(
    (file: File, modeOverride?: UploadMode) => {
      if (!validateFile(file)) return;

      cancelProcessing();
      revokeUrl(originalUrlRef.current);
      revokeUrl(cutoutUrlRef.current);

      const nextOriginalUrl = URL.createObjectURL(file);
      originalUrlRef.current = nextOriginalUrl;
      cutoutUrlRef.current = null;

      // Attach and preview the original file immediately so the first selection never feels lost.
      setExistingUrl(undefined);
      setOriginalFile(file);
      setOriginalPreviewUrl(nextOriginalUrl);
      setCutoutFile(null);
      setCutoutPreviewUrl(null);
      setActiveVariant("original");
      onImageChangeRef.current({ file, removeExisting: false });

      const effectiveMode = modeOverride ?? uploadMode;
      if (effectiveMode === "remove-bg") {
        void runBackgroundRemoval(() => file);
      }
    },
    [
      cancelProcessing,
      revokeUrl,
      runBackgroundRemoval,
      uploadMode,
      validateFile,
    ],
  );

  const openFilePicker = (mode?: UploadMode) => {
    nextUploadModeRef.current = mode ?? null;
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
      fileInputRef.current.click();
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const modeOverride = nextUploadModeRef.current ?? undefined;
    nextUploadModeRef.current = null;
    e.target.value = "";

    if (file) {
      handleSelectedFile(file, modeOverride);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const file = e.dataTransfer?.files?.[0];
    if (file) {
      handleSelectedFile(file);
    }
  };

  const handleRemoveBackgroundClick = async () => {
    if (isProcessing) return;

    if (cutoutFile && cutoutPreviewUrl) {
      setActiveVariant("cutout");
      setUploadError("");
      onImageChangeRef.current({ file: cutoutFile, removeExisting: false });
      return;
    }

    if (originalFile) {
      await runBackgroundRemoval(() => originalFile);
      return;
    }

    if (existingUrl) {
      await runBackgroundRemoval(async (signal) => {
        const response = await fetch(existingUrl, {
          mode: "cors",
          signal,
        });
        if (!response.ok) {
          throw new Error(`Failed to fetch image (${response.status})`);
        }
        const blob = await response.blob();
        const fileType = ALLOWED_IMAGE_TYPES.includes(blob.type)
          ? blob.type
          : "image/jpeg";
        const ext = fileType.split("/")[1] || "jpg";
        return new File([blob], `drink.${ext}`, {
          type: fileType,
          lastModified: Date.now(),
        });
      });
    }
  };

  const handleRestoreOriginal = () => {
    cancelProcessing();
    setUploadError("");

    if (originalFile && originalPreviewUrl) {
      setActiveVariant("original");
      onImageChangeRef.current({ file: originalFile, removeExisting: false });
    } else if (existingUrl) {
      setActiveVariant("existing");
      onImageChangeRef.current({ file: null, removeExisting: false });
    }
  };

  const handleRemoveImage = () => {
    cancelProcessing();
    revokeUrl(originalUrlRef.current);
    revokeUrl(cutoutUrlRef.current);
    originalUrlRef.current = null;
    cutoutUrlRef.current = null;

    setExistingUrl(undefined);
    setOriginalFile(null);
    setOriginalPreviewUrl(null);
    setCutoutFile(null);
    setCutoutPreviewUrl(null);
    setActiveVariant("original");
    setUploadError("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    onImageChangeRef.current({
      file: null,
      removeExisting: Boolean(initialImageUrl),
    });
  };

  const currentPreviewSrc =
    activeVariant === "cutout" && cutoutPreviewUrl
      ? cutoutPreviewUrl
      : originalPreviewUrl || existingUrl || null;

  const isCutoutActive = activeVariant === "cutout" && Boolean(cutoutPreviewUrl);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
          {t(lang, "form.image")}
        </label>

        {/* Mode toggle so user explicitly controls default behavior for select / drag-and-drop */}
        <div
          role="group"
          aria-label={t(lang, "form.image")}
          className="inline-flex rounded-lg border border-gray-200 dark:border-gray-600 bg-white/60 dark:bg-dark-700/60 p-0.5 text-xs"
        >
          <button
            type="button"
            onClick={() => setUploadMode("original")}
            className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
              uploadMode === "original"
                ? "bg-rose-600 text-white shadow-sm"
                : "text-gray-600 dark:text-gray-300 hover:text-rose-700 dark:hover:text-rose-300"
            }`}
          >
            {t(lang, "form.image.mode.original")}
          </button>
          <button
            type="button"
            onClick={() => setUploadMode("remove-bg")}
            className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
              uploadMode === "remove-bg"
                ? "bg-rose-600 text-white shadow-sm"
                : "text-gray-600 dark:text-gray-300 hover:text-rose-700 dark:hover:text-rose-300"
            }`}
          >
            {t(lang, "form.image.mode.removeBg")}
          </button>
        </div>
      </div>

      {/* Keep input mounted across empty/preview transitions so Replace works cleanly */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileInputChange}
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
      />

      {!currentPreviewSrc ? (
        <div
          onDragEnter={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(true);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!isDragging) setIsDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(false);
          }}
          onDrop={handleDrop}
          onClick={() => openFilePicker()}
          className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors cursor-pointer ${
            isDragging
              ? "border-rose-400 bg-rose-50 dark:bg-rose-900/20"
              : "border-gray-300 dark:border-gray-600 hover:border-rose-400 dark:hover:border-rose-500"
          }`}
        >
          <div className="text-gray-500 dark:text-gray-400">
            <svg
              className="w-12 h-12 mx-auto mb-2 text-gray-400 dark:text-gray-500"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
            <p className="text-sm">{t(lang, "form.image.help")}</p>
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
              {t(lang, "form.image.limit")}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openFilePicker("original");
                }}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 transition-colors"
              >
                {t(lang, "form.image.chooseOriginal")}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openFilePicker("remove-bg");
                }}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 bg-rose-50/70 dark:bg-rose-900/20 hover:bg-rose-100 dark:hover:bg-rose-900/40 transition-colors"
              >
                {t(lang, "form.image.chooseRemoveBg")}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!isDragging) setIsDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(false);
          }}
          onDrop={handleDrop}
          className={`space-y-3 rounded-xl border p-3 transition-colors ${
            isDragging
              ? "border-rose-400 bg-rose-50/60 dark:bg-rose-900/20"
              : "border-gray-200 dark:border-gray-700 bg-white/40 dark:bg-dark-700/40"
          }`}
        >
          <div
            className={`relative overflow-hidden rounded-lg ${
              previewVariant === "compact" ? "w-full max-w-[12rem] h-48" : "w-full h-56"
            } ${
              isCutoutActive
                ? "bg-[linear-gradient(45deg,rgba(148,163,184,0.18)_25%,transparent_25%,transparent_75%,rgba(148,163,184,0.18)_75%),linear-gradient(45deg,rgba(148,163,184,0.18)_25%,transparent_25%,transparent_75%,rgba(148,163,184,0.18)_75%)] bg-[length:16px_16px] bg-[position:0_0,8px_8px]"
                : "bg-gray-100 dark:bg-dark-900/60"
            }`}
          >
            <Image
              src={currentPreviewSrc}
              alt="Preview"
              fill
              unoptimized
              className="object-contain p-1"
            />

            <span className="absolute top-2 left-2 rounded-full bg-black/60 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
              {isCutoutActive
                ? t(lang, "form.image.badge.cutout")
                : t(lang, "form.image.badge.original")}
            </span>

            <button
              type="button"
              onClick={handleRemoveImage}
              aria-label={t(lang, "form.image.remove")}
              title={t(lang, "form.image.remove")}
              className="absolute top-2 right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600 transition-colors shadow"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>

            {isProcessing && (
              <div className="absolute inset-0 bg-black/55 backdrop-blur-[2px] flex flex-col items-center justify-center gap-2 p-3 text-center text-white">
                <div className="w-7 h-7 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <p className="text-xs font-medium">
                  {t(lang, "form.image.processing")}
                  {progress !== null ? ` (${progress}%)` : ""}
                </p>
                <button
                  type="button"
                  onClick={cancelProcessing}
                  className="px-3 py-1 rounded-md text-xs font-medium bg-white/20 hover:bg-white/30 transition-colors"
                >
                  {t(lang, "form.image.cancelProcessing")}
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isCutoutActive ? (
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => void handleRemoveBackgroundClick()}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 transition-colors disabled:opacity-50"
              >
                {t(lang, "form.image.removeBg")}
              </button>
            ) : (
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleRestoreOriginal}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-gray-200 dark:bg-dark-600 text-gray-800 dark:text-gray-100 hover:bg-gray-300 dark:hover:bg-dark-500 transition-colors disabled:opacity-50"
              >
                {t(lang, "form.image.restoreOriginal")}
              </button>
            )}

            <button
              type="button"
              disabled={isProcessing}
              onClick={() => openFilePicker()}
              className="px-3 py-1.5 rounded-lg text-xs font-medium border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-dark-600 transition-colors disabled:opacity-50"
            >
              {t(lang, "form.image.replace")}
            </button>
          </div>
        </div>
      )}

      {uploadError && (
        <p className="text-red-500 text-sm mt-2">{uploadError}</p>
      )}
    </div>
  );
}
