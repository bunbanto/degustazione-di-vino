import { cache } from "react";
import type { WineCard } from "@/types";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "https://vine-cc3e9-api.web.app"
).replace(/\/$/, "");

const CARD_FETCH_TIMEOUT_MS = 8000;

export const getServerCardById = cache(
  async (id: string): Promise<WineCard | null> => {
    const controller = new AbortController();
    const timeoutId = setTimeout(
      () => controller.abort(),
      CARD_FETCH_TIMEOUT_MS,
    );

    try {
      const response = await fetch(
        `${API_BASE_URL}/cards/${encodeURIComponent(id)}`,
        {
          headers: {
            "Content-Type": "application/json",
          },
          next: { revalidate: 60 },
          signal: controller.signal,
        },
      );

      if (!response.ok) {
        return null;
      }

      return (await response.json()) as WineCard;
    } catch (error) {
      console.error("Error fetching server card data:", error);
      return null;
    } finally {
      clearTimeout(timeoutId);
    }
  },
);
