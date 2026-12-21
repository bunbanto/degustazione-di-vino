"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import CardsContent from "@/components/CardsContent";
import { CardsPageSuspenseLoader } from "@/components/Loaders";
import { FilterParams } from "@/types";

interface ClientCardsPageProps {
  initialFilters?: FilterParams;
  initialPage?: number;
}

function CardsPageContent({
  initialFilters,
  initialPage,
}: ClientCardsPageProps) {
  const searchParams = useSearchParams();

  const filters: FilterParams = initialFilters || {
    type: searchParams.get("type") || undefined,
    sweetness: searchParams.get("sweetness") || undefined,
    color: searchParams.get("color") || undefined,
    frizzante: searchParams.get("frizzante") === "true" ? true : undefined,
    unfiltered:
      searchParams.get("unfiltered") === "true" ? true : undefined,
    minRating: searchParams.get("minRating")
      ? parseFloat(searchParams.get("minRating")!)
      : undefined,
    minPrice: searchParams.get("minPrice")
      ? parseFloat(searchParams.get("minPrice")!)
      : undefined,
    maxPrice: searchParams.get("maxPrice")
      ? parseFloat(searchParams.get("maxPrice")!)
      : undefined,
    search: searchParams.get("search") || undefined,
    country: searchParams.get("country") || undefined,
    sort: searchParams.get("sortField")
      ? {
          field: searchParams.get("sortField") as "name" | "price" | "rating",
          direction:
            (searchParams.get("sortDirection") as "asc" | "desc") || "asc",
        }
      : undefined,
  };

  const page =
    initialPage ||
    (searchParams.get("page") ? parseInt(searchParams.get("page")!) : 1);

  return <CardsContent initialFilters={filters} initialPage={page} />;
}

export default function ClientCardsPage(props: ClientCardsPageProps) {
  return (
    <Suspense fallback={<CardsPageSuspenseLoader />}>
      <CardsPageContent {...props} />
    </Suspense>
  );
}
