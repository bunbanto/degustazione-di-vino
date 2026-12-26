import ClientCardViewPage from "./ClientCardViewPage";
import type { Metadata } from "next";
import { DEFAULT_LANG, getLocaleFromLang, t } from "@/i18n/i18n";
import { getServerCardById } from "@/lib/cardServer";
import {
  buildCardMetaDescription,
  buildCardProductJsonLd,
  serializeJsonLd,
} from "@/lib/cardSeo";
import { SITE_NAME } from "@/lib/seo";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const resolvedParams = await params;
  const lang = DEFAULT_LANG;
  const locale = getLocaleFromLang(lang);

  const card = await getServerCardById(resolvedParams.id);
  const canonicalUrl = `/cards/${resolvedParams.id}`;

  if (card?.name) {
    const description = buildCardMetaDescription(card, lang);
    const imageUrl = card.img || card.image || "/opengraph-image";

    return {
      title: card.name,
      description,
      alternates: {
        canonical: canonicalUrl,
      },
      openGraph: {
        type: "article",
        locale,
        siteName: SITE_NAME,
        url: canonicalUrl,
        title: card.name,
        description,
        images: [{ url: imageUrl, alt: card.name }],
      },
      twitter: {
        card: "summary_large_image",
        title: card.name,
        description,
        images: [imageUrl],
      },
    };
  }

  return {
    title: t(DEFAULT_LANG, "cards.page.title"),
    description: "",
    alternates: {
      canonical: canonicalUrl,
    },
  };
}

export default async function CardViewPage({ params }: PageProps) {
  const { id } = await params;
  const card = await getServerCardById(id);
  const canonicalPath = `/cards/${id}`;
  const jsonLd = card
    ? buildCardProductJsonLd(card, DEFAULT_LANG, canonicalPath)
    : null;

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        />
      )}
      <ClientCardViewPage initialCard={card} />
    </>
  );
}
