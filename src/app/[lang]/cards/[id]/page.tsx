import ClientCardViewPage from "@/app/cards/[id]/ClientCardViewPage";
import type { Metadata } from "next";
import { getLocaleFromLang, t, type Lang } from "@/i18n/i18n";
import { SUPPORTED_LANGS } from "@/i18n/locales";
import { getServerCardById } from "@/lib/cardServer";
import {
  buildCardMetaDescription,
  buildCardProductJsonLd,
  serializeJsonLd,
} from "@/lib/cardSeo";
import { SITE_NAME } from "@/lib/seo";

interface PageProps {
  params: Promise<{ lang: Lang; id: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { lang, id } = await params;
  const locale = getLocaleFromLang(lang);
  const card = await getServerCardById(id);
  const canonicalUrl = `/${lang}/cards/${id}`;

  if (card?.name) {
    const description = buildCardMetaDescription(card, lang);
    const imageUrl = card.img || card.image || "/opengraph-image";

    return {
      title: card.name,
      description,
      alternates: {
        canonical: canonicalUrl,
        languages: Object.fromEntries(
          SUPPORTED_LANGS.map((supportedLang) => [
            supportedLang,
            `/${supportedLang}/cards/${id}`,
          ]),
        ),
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
    title: t(lang, "cards.page.title"),
    description: "",
    alternates: {
      canonical: canonicalUrl,
      languages: Object.fromEntries(
        SUPPORTED_LANGS.map((supportedLang) => [
          supportedLang,
          `/${supportedLang}/cards/${id}`,
        ]),
      ),
    },
    openGraph: { url: canonicalUrl, locale, siteName: SITE_NAME },
  };
}

export default async function CardViewPage({ params }: PageProps) {
  const { lang, id } = await params;
  const card = await getServerCardById(id);
  const canonicalPath = `/${lang}/cards/${id}`;
  const jsonLd = card
    ? buildCardProductJsonLd(card, lang, canonicalPath)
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
