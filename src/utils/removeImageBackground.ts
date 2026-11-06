"use client";

let removerPromise: Promise<unknown> | undefined;
const MAX_UPLOAD_SIZE = 5 * 1024 * 1024;

export async function removeImageBackground(file: File): Promise<File> {
  const { pipeline } = await import("@huggingface/transformers");
  removerPromise ??= pipeline(
      "background-removal",
      "onnx-community/ormbg-ONNX",
      { dtype: "q8" },
    );
  const remover = (await removerPromise) as (image: File) => Promise<{
    toBlob: (type?: string, quality?: number) => Promise<Blob>;
  }>;
  const result = await remover(file);
  const blob = await result.toBlob("image/png");
  if (blob.size > MAX_UPLOAD_SIZE) {
    throw new Error("Processed image exceeds the 5 MB upload limit");
  }
  return new File([blob], file.name.replace(/\.[^.]+$/, ".png"), {
    type: "image/png",
    lastModified: Date.now(),
  });
}
