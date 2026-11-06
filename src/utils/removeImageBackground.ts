"use client";

export async function removeImageBackground(file: File): Promise<File> {
  const { removeBackground } = await import("@imgly/background-removal");
  const result = await removeBackground(file);
  return new File([result], file.name.replace(/\.[^.]+$/, ".png"), {
    type: "image/png",
    lastModified: Date.now(),
  });
}
