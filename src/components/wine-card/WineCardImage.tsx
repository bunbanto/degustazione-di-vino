"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { t, tf } from "@/i18n/i18n";
import type { Lang } from "@/i18n/i18n";
import { withLang } from "@/i18n/routeUtils";
import { FavoriteButton } from "@/components/wine-card/FavoriteButton";
import { WineCardBadges } from "@/components/wine-card/WineCardBadges";
import type { WineCard } from "@/types";

interface WineCardImageProps {
  card: WineCard;
  imageUrl: string;
  isFavorite: boolean;
  isFavoriteLoading: boolean;
  lang: Lang;
  priority?: boolean;
  onImageOpen: () => void;
  onToggleFavorite: () => void;
}

export function WineCardImage({
  card,
  imageUrl,
  isFavorite,
  isFavoriteLoading,
  lang,
  priority = false,
  onImageOpen,
  onToggleFavorite,
}: WineCardImageProps) {
  const [imgStage, setImgStage] = useState<"optimized" | "unoptimized" | "error">("optimized");

  useEffect(() => {
    setImgStage("optimized");
  }, [imageUrl]);

  return (
    <div className="relative aspect-[4/3] overflow-hidden rounded-t-[32px] bg-gray-100 dark:bg-dark-800 flex items-center justify-center">
      <button
        type="button"
        onClick={onImageOpen}
        aria-label={tf(lang, "card.openImagePreview", { name: card.name })}
        className="relative block h-full w-full cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-rose-500"
      >
        {imgStage === "error" ? (
          <div className="flex h-full w-full items-center justify-center text-rose-300 dark:text-rose-700">
            <span className="text-5xl" aria-hidden="true">🍷</span>
          </div>
        ) : (
          <Image
            src={imageUrl}
            alt={card.name}
            fill
            priority={priority}
            sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
            unoptimized={imgStage === "unoptimized"}
            onError={() =>
              setImgStage((prev) => (prev === "optimized" ? "unoptimized" : "error"))
            }
            className="object-contain group-hover:scale-110 transition-transform duration-700"
          />
        )}
      </button>

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent z-10" />

      <WineCardBadges card={card} lang={lang} />

      <FavoriteButton
        isFavorite={isFavorite}
        isLoading={isFavoriteLoading}
        lang={lang}
        onToggle={onToggleFavorite}
      />

      {card.price && typeof card.price === "number" && (
        <span className="absolute top-16 right-4 liquid-glass px-3 py-1.5 rounded-xl text-sm font-bold text-rose-700 dark:text-rose-400 z-20">
          €{card.price.toFixed(2)}
        </span>
      )}

      <div className="pointer-events-none absolute inset-0 bg-black/0 dark:bg-black/20 group-hover:bg-black/10 transition-colors flex items-end justify-end p-3 z-30">
        <Link
          href={withLang(`/cards/${card._id}`, lang)}
          onClick={(event) => event.stopPropagation()}
          className="pointer-events-auto text-xs sm:text-sm text-rose-900 dark:text-white lg:text-white opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-all duration-300 font-semibold liquid-glass bg-white/80 dark:bg-dark-800/80 lg:bg-black/35 px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-full hover:scale-105 active:scale-95 cursor-pointer shadow-md"
        >
          {t(lang, "card.more")}
        </Link>
      </div>
    </div>
  );
}
