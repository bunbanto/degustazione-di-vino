import { getWineTypeLabel } from "@/constants/wine";
import type { Lang } from "@/i18n/i18n";
import { SITE_NAME, SITE_URL } from "@/lib/seo";
import {
  getDisplayRating,
  getDisplayRatingCount,
  getDisplayVolume,
} from "@/lib/wineCardUtils";
import type { WineCard } from "@/types";
import { getCountryLabel } from "@/utils/countryFlag";

function toAbsoluteUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) {
    return pathOrUrl;
  }
  const normalizedPath = pathOrUrl.startsWith("/")
    ? pathOrUrl
    : `/${pathOrUrl}`;
  return `${SITE_URL}${normalizedPath}`;
}

export function buildCardMetaDescription(card: WineCard, lang: Lang): string {
  const details: string[] = [];

  if (card.winery) details.push(card.winery);
  if (card.country) details.push(getCountryLabel(card.country, lang));

  const year = card.year || card.anno;
  if (year) {
    details.push(
      lang === "en"
        ? `${year}`
        : lang === "it"
          ? `anno ${year}`
          : `${year} рік`,
    );
  }

  const volume = getDisplayVolume(card);
  if (volume) details.push(volume);

  const rating = getDisplayRating(card);
  if (rating > 0) details.push(`rating ${rating.toFixed(1)}/10`);

  const base =
    details.length > 0
      ? `${card.name} — ${details.join(", ")}.`
      : `${card.name}.`;

  const descriptionText = card.description?.trim();
  if (!descriptionText) {
    return base;
  }

  const trimmed =
    descriptionText.length > 140
      ? `${descriptionText.slice(0, 137).trimEnd()}...`
      : descriptionText;
  return `${base} ${trimmed}`;
}

export function buildCardProductJsonLd(
  card: WineCard,
  lang: Lang,
  canonicalPath: string,
): Record<string, unknown> {
  const pageUrl = toAbsoluteUrl(canonicalPath);
  const imageUrl = toAbsoluteUrl(
    card.img || card.image || "/opengraph-image",
  );
  const description =
    card.description?.trim() || buildCardMetaDescription(card, lang);

  const jsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${pageUrl}#product`,
    url: pageUrl,
    name: card.name,
    image: [imageUrl],
    description,
    category: getWineTypeLabel(card.type, lang),
  };

  if (card.winery?.trim()) {
    jsonLd.brand = {
      "@type": "Brand",
      name: card.winery.trim(),
    };
  }

  if (card.country?.trim()) {
    jsonLd.countryOfOrigin = {
      "@type": "Country",
      name: getCountryLabel(card.country, lang),
    };
  }

  const numericPrice =
    typeof card.price === "number" ? card.price : Number(card.price);
  if (Number.isFinite(numericPrice) && numericPrice > 0) {
    jsonLd.offers = {
      "@type": "Offer",
      url: pageUrl,
      priceCurrency: "EUR",
      price: numericPrice.toFixed(2),
      availability: "https://schema.org/InStock",
    };
  }

  const ratingValue = getDisplayRating(card);
  const ratingCount = getDisplayRatingCount(card);
  if (ratingCount > 0 && ratingValue > 0) {
    jsonLd.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: Number(ratingValue.toFixed(1)),
      bestRating: 10,
      worstRating: 0,
      ratingCount,
    };
  }

  const additionalProperty: Array<{
    "@type": "PropertyValue";
    name: string;
    value: string | number;
  }> = [];

  if (card.alcohol !== undefined && card.alcohol > 0) {
    additionalProperty.push({
      "@type": "PropertyValue",
      name: "ABV",
      value: `${card.alcohol}%`,
    });
  }

  const volume = getDisplayVolume(card);
  if (volume) {
    additionalProperty.push({
      "@type": "PropertyValue",
      name: "Volume",
      value: volume,
    });
  }

  const year = card.year || card.anno;
  if (year) {
    additionalProperty.push({
      "@type": "PropertyValue",
      name: "Vintage",
      value: year,
    });
  }

  if (card.region?.trim()) {
    additionalProperty.push({
      "@type": "PropertyValue",
      name: "Region",
      value: card.region.trim(),
    });
  }

  if (additionalProperty.length > 0) {
    jsonLd.additionalProperty = additionalProperty;
  }

  jsonLd.isPartOf = {
    "@type": "WebSite",
    name: SITE_NAME,
    url: SITE_URL,
  };

  return jsonLd;
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
