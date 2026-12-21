"use client";

const MAX_UPLOAD_SIZE = 5 * 1024 * 1024;
const MAX_PROCESSING_DIMENSION = 1600;
const FALLBACK_MAX_DIMENSION = 1024;
const MODEL_ID = "onnx-community/ormbg-ONNX";

interface RawImageLike {
  toBlob: (type?: string, quality?: number) => Promise<Blob>;
  toCanvas: () => HTMLCanvasElement | OffscreenCanvas;
}

type BackgroundRemover = (image: HTMLCanvasElement | Blob) => Promise<RawImageLike>;

export interface RemoveBackgroundOptions {
  onProgress?: (progress: number) => void;
  signal?: AbortSignal;
}

let removerPromise: Promise<BackgroundRemover> | undefined;
let activeProgressHandler: ((progress: number) => void) | null = null;

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw new DOMException("Background removal aborted", "AbortError");
  }
}

export function isBackgroundRemovalAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

async function getBackgroundRemover(): Promise<BackgroundRemover> {
  if (!removerPromise) {
    removerPromise = (async () => {
      const { pipeline } = await import("@huggingface/transformers");
      const loaded = await pipeline("background-removal", MODEL_ID, {
        dtype: "q8",
        progress_callback: (info: { status?: string; progress?: number }) => {
          if (
            typeof info.progress === "number" &&
            (info.status === "progress" || info.status === "progress_total")
          ) {
            activeProgressHandler?.(
              Math.max(0, Math.min(99, Math.round(info.progress))),
            );
          }
        },
      });
      return loaded as unknown as BackgroundRemover;
    })().catch((error) => {
      removerPromise = undefined;
      throw error;
    });
  }

  return removerPromise;
}

function drawScaledToCanvas(
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  maxDimension: number,
): HTMLCanvasElement {
  const scale = Math.min(1, maxDimension / Math.max(sourceWidth, sourceHeight));
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("2D canvas context is unavailable");
  }

  ctx.drawImage(source, 0, 0, width, height);
  return canvas;
}

async function fileToScaledCanvas(file: File): Promise<HTMLCanvasElement> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      try {
        return drawScaledToCanvas(
          bitmap,
          bitmap.width,
          bitmap.height,
          MAX_PROCESSING_DIMENSION,
        );
      } finally {
        bitmap.close();
      }
    } catch {
      // Fall through to HTMLImageElement decoding if createImageBitmap fails.
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () =>
        reject(new Error("Failed to decode image for background removal"));
      image.src = objectUrl;
    });

    return drawScaledToCanvas(
      img,
      img.naturalWidth || img.width,
      img.naturalHeight || img.height,
      MAX_PROCESSING_DIMENSION,
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality?: number,
): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error(`Failed to encode image as ${type}`));
        }
      },
      type,
      quality,
    );
  });
}

async function encodeProcessedResult(
  result: RawImageLike,
  originalName: string,
): Promise<File> {
  const baseName = originalName.replace(/\.[^.]+$/, "") || "image";
  const timestamp = Date.now();

  const pngBlob = await result.toBlob("image/png");
  if (pngBlob.size <= MAX_UPLOAD_SIZE) {
    return new File([pngBlob], `${baseName}.png`, {
      type: "image/png",
      lastModified: timestamp,
    });
  }

  // Fallback to WebP with alpha transparency when lossless PNG exceeds 5 MB.
  for (const quality of [0.92, 0.84, 0.75]) {
    const webpBlob = await result.toBlob("image/webp", quality);
    if (webpBlob.size <= MAX_UPLOAD_SIZE) {
      return new File([webpBlob], `${baseName}.webp`, {
        type: "image/webp",
        lastModified: timestamp,
      });
    }
  }

  const sourceCanvas = result.toCanvas();
  const resizedCanvas = drawScaledToCanvas(
    sourceCanvas,
    sourceCanvas.width,
    sourceCanvas.height,
    FALLBACK_MAX_DIMENSION,
  );
  const fallbackBlob = await canvasToBlob(resizedCanvas, "image/webp", 0.82);
  if (fallbackBlob.size > MAX_UPLOAD_SIZE) {
    throw new Error("Processed image exceeds the 5 MB upload limit");
  }

  return new File([fallbackBlob], `${baseName}.webp`, {
    type: "image/webp",
    lastModified: timestamp,
  });
}

/**
 * Removes the background from an image file in the browser, keeping the output
 * under the 5 MB upload limit via PNG or transparent WebP fallback.
 */
export async function removeImageBackground(
  file: File,
  options?: RemoveBackgroundOptions,
): Promise<File> {
  throwIfAborted(options?.signal);

  if (typeof OffscreenCanvas === "undefined") {
    throw new Error("OffscreenCanvas is not supported in this browser");
  }

  activeProgressHandler = options?.onProgress ?? null;

  try {
    const [remover, inputCanvas] = await Promise.all([
      getBackgroundRemover(),
      fileToScaledCanvas(file),
    ]);

    throwIfAborted(options?.signal);

    const result = await remover(inputCanvas);
    throwIfAborted(options?.signal);

    const outputFile = await encodeProcessedResult(result, file.name);
    throwIfAborted(options?.signal);

    options?.onProgress?.(100);
    return outputFile;
  } finally {
    if (activeProgressHandler === (options?.onProgress ?? null)) {
      activeProgressHandler = null;
    }
  }
}
