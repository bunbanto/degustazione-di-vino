"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import WineCardComponent from "@/components/WineCard";
import FilterPanel from "@/components/FilterPanel";
import Pagination from "@/components/Pagination";
import {
  CardsContentLoader,
  RandomWineButtonLoader,
} from "@/components/Loaders";
import {
  cardsAPI,
  cacheUtils,
  getApiErrorMessage,
  isApiNetworkError,
} from "@/services/api";
import { WineCard, FilterParams, SortField, SortDirection } from "@/types";
import { useUserStore } from "@/store/userStore";
import { SORT_FIELDS, getSortFieldLabel } from "@/constants/sort";
import {
  DEFAULT_PAGE_SIZE,
  PAGE_SIZE_OPTIONS,
  normalizePageSize,
  type PageSizeOption,
} from "@/constants/pagination";
import { t, tfPlural } from "@/i18n/i18n";
import { getLangFromPath, withLang } from "@/i18n/routeUtils";

interface CardsContentProps {
  initialFilters: FilterParams;
  initialPage: number;
  initialLimit?: PageSizeOption;
}

function CardsContent({
  initialFilters,
  initialPage,
  initialLimit = DEFAULT_PAGE_SIZE,
}: CardsContentProps) {
  const router = useRouter();
  const pathname = usePathname();
  const lang = getLangFromPath(pathname);
  const localized = useCallback((path: string) => withLang(path, lang), [lang]);

  const [cards, setCards] = useState<WineCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>("");
  const [totalPageCount, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const [filters, setFilters] = useState<FilterParams>(initialFilters);
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [pageSize, setPageSize] = useState<PageSizeOption>(
    normalizePageSize(initialLimit),
  );
  const [isRandomLoading, setIsRandomLoading] = useState(false);

  const initialFiltersKey = JSON.stringify(initialFilters);
  useEffect(() => {
    setFilters(JSON.parse(initialFiltersKey) as FilterParams);
    setCurrentPage(initialPage);
    setPageSize(normalizePageSize(initialLimit));
  }, [initialFiltersKey, initialPage, initialLimit]);

  // Get current user from userStore
  const currentUser = useUserStore((state) => state.currentUser);
  const currentUserId = currentUser?.id?.toString() || currentUser?._id || null;

  // Refs для оптимістичних оновлень
  const previousCardsRef = useRef<WineCard[] | null>(null);
  // Ref для відстеження зміни користувача
  const previousUserIdRef = useRef<string | null>(null);

  // Fetch cards з кешуванням та fallback
  const fetchCards = useCallback(
    async (showLoading = true) => {
      if (showLoading) {
        setLoading(true);
      }
      setError("");

      try {
        const response = await cardsAPI.getAll(filters, {
          page: currentPage,
          limit: pageSize,
        });

        setCards(response.cards);
        setTotalPages(response.totalPages);
        setTotalCount(response.total);
        previousCardsRef.current = null;
      } catch (err: any) {
        if (isApiNetworkError(err)) {
          console.warn("Cards API is temporarily unreachable.");
        } else {
          console.error("Error fetching cards:", err);
        }

        // При помилці мережі, пробуємо отримати з кешу
        if (!navigator.onLine) {
          const cacheKey = `wine-cache:cards:${JSON.stringify({
            filters,
            pagination: { page: currentPage, limit: pageSize },
          })}`;
          const cached = localStorage.getItem(cacheKey);
          if (cached) {
            try {
              const cachedData = JSON.parse(cached);
              const payload = cachedData?.data || cachedData;
              setCards(payload?.cards || []);
              setTotalPages(payload?.totalPages || 1);
              setTotalCount(payload?.total || 0);
              setError(t(lang, "status.offlineCachedCards"));
              return;
            } catch (e) {
              console.error("Cache parse error:", e);
            }
          }
        }

        if (err.response?.status === 401) {
          setError(t(lang, "status.loginRequired"));
          localStorage.removeItem("token");
          setTimeout(() => router.push(localized("/login")), 2000);
        } else if (err.response?.status === 403) {
          setError(t(lang, "status.forbidden"));
        } else {
          setError(getApiErrorMessage(err, t(lang, "status.cardsLoadError")));
        }
      } finally {
        if (showLoading) {
          setLoading(false);
        }
      }
    },
    [filters, currentPage, pageSize, router, localized, lang],
  );

  // Sync user names from cards to Zustand store
  const setUserName = useUserStore((state) => state.setUserName);

  useEffect(() => {
    if (cards.length > 0) {
      cards.forEach((card: WineCard) => {
        if (card.ratings && Array.isArray(card.ratings)) {
          card.ratings.forEach((r) => {
            if (r.userId) {
              const userIdStr =
                typeof r.userId === "string" ? r.userId : r.userId._id;

              const username =
                typeof r.userId === "object" && r.userId.name
                  ? r.userId.name
                  : r.username;

              if (userIdStr && username) {
                setUserName(userIdStr, username);
              }
            }
          });
        }
      });
    }
  }, [cards, setUserName]);

  // Initial fetch and when filters/page change
  useEffect(() => {
    // Якщонився (ін userId зміший акаунт), очищуємо весь кеш і робимо fresh fetch
    if (previousUserIdRef.current !== currentUserId) {
      cacheUtils.clearAll();
      fetchCards(true);
      previousUserIdRef.current = currentUserId;
    } else {
      fetchCards();
    }
  }, [fetchCards, currentUserId]);

  const buildSearchParams = (
    sourceFilters: FilterParams,
    page: number,
    limit: PageSizeOption = pageSize,
  ) => {
    const params = new URLSearchParams();

    if (sourceFilters.type) params.set("type", sourceFilters.type);
    if (sourceFilters.sweetness) {
      params.set("sweetness", sourceFilters.sweetness);
    }
    if (sourceFilters.color) params.set("color", sourceFilters.color);
    if (sourceFilters.frizzante === true) params.set("frizzante", "true");
    if (sourceFilters.unfiltered === true) params.set("unfiltered", "true");
    if (sourceFilters.minRating !== undefined) {
      params.set("minRating", sourceFilters.minRating.toString());
    }
    if (sourceFilters.minPrice !== undefined) {
      params.set("minPrice", sourceFilters.minPrice.toString());
    }
    if (sourceFilters.maxPrice !== undefined) {
      params.set("maxPrice", sourceFilters.maxPrice.toString());
    }
    if (sourceFilters.search) params.set("search", sourceFilters.search);
    if (sourceFilters.country) params.set("country", sourceFilters.country);
    if (sourceFilters.sort) {
      params.set("sortField", sourceFilters.sort.field);
      params.set("sortDirection", sourceFilters.sort.direction);
    }

    params.set("page", page.toString());
    if (limit !== DEFAULT_PAGE_SIZE) {
      params.set("limit", limit.toString());
    }
    return params;
  };

  const handleFilterChange = (newFilters: FilterParams) => {
    setFilters(newFilters);
    setCurrentPage(1);

    // Очищуємо кеш фільтрів
    cacheUtils.clearCards();

    // Update URL
    const params = buildSearchParams(newFilters, 1, pageSize);

    router.push(localized(`/cards?${params.toString()}`));
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);

    // Update URL
    const params = buildSearchParams(filters, page, pageSize);

    router.push(localized(`/cards?${params.toString()}`));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handlePageSizeChange = (nextLimit: number) => {
    const normalized = normalizePageSize(nextLimit);
    setPageSize(normalized);
    setCurrentPage(1);

    const params = buildSearchParams(filters, 1, normalized);
    router.push(localized(`/cards?${params.toString()}`));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleRandomWine = async () => {
    if (isRandomLoading) return;

    setIsRandomLoading(true);
    setError("");

    try {
      const randomCard = await cardsAPI.getRandom(filters, {
        knownTotal: totalCount,
      });

      if (!randomCard?._id) {
        setError(t(lang, "cards.random.notFound"));
        return;
      }

      router.push(localized(`/cards/${randomCard._id}`));
    } catch (err) {
      setError(getApiErrorMessage(err, t(lang, "cards.random.notFound")));
    } finally {
      setIsRandomLoading(false);
    }
  };

  const handleRate = async (id: string, rating: number): Promise<void> => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.push(localized("/login"));
      throw new Error("No token");
    }

    // Зберігаємо попередній стан для відкату
    if (!previousCardsRef.current) {
      previousCardsRef.current = [...cards];
    }

    // Оптимістичне оновлення з правильним розрахунком середнього рейтингу
    const updatedCards = cards.map((card) => {
      if (card._id !== id) {
        return card;
      }

      // Створюємо копію ratings
      const newRatings = card.ratings ? [...card.ratings] : [];

      // Знаходимо індекс існуючої оцінки користувача
      const existingRatingIndex = currentUserId
        ? newRatings.findIndex((r) => {
            const rUserId =
              typeof r.userId === "object" ? r.userId._id : r.userId;
            return rUserId === currentUserId;
          })
        : -1;

      // Оновлюємо або додаємо оцінку
      if (existingRatingIndex !== -1) {
        newRatings[existingRatingIndex] = {
          ...newRatings[existingRatingIndex],
          value: rating,
        };
      } else if (currentUserId) {
        newRatings.push({
          userId: { _id: currentUserId },
          value: rating,
          username: "",
        });
      }

      // Перераховуємо середній рейтинг
      const totalRating = newRatings.reduce((acc, curr) => acc + curr.value, 0);
      const newAverageRating =
        newRatings.length > 0
          ? parseFloat((totalRating / newRatings.length).toFixed(1))
          : card.rating;

      return {
        ...card,
        rating: newAverageRating,
        ratings: newRatings,
      };
    });

    setCards(updatedCards);

    try {
      await cardsAPI.rate(id, rating, cards, (newCards) => {
        setCards(newCards);
      });
      // Після успіху, оновлюємо з сервера
      await fetchCards(false);
    } catch (err: any) {
      console.error("Error rating card:", err);
      // Відкат при помилці
      if (previousCardsRef.current) {
        setCards(previousCardsRef.current);
        previousCardsRef.current = null;
      }
      if (err.response?.status === 401) {
        router.push(localized("/login"));
      }
      throw err;
    }
  };

  const handleToggleFavorite = async (cardId: string): Promise<void> => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.push(localized("/login"));
      throw new Error("No token");
    }

    // Зберігаємо попередній стан для відкату
    if (!previousCardsRef.current) {
      previousCardsRef.current = [...cards];
    }

    try {
      await cardsAPI.toggleFavorite(
        cardId,
        cards,
        (newCards, confirmedIsFavorite) => {
          // Якщо newCards передано, використовуємо його
          if (newCards) {
            setCards(newCards);
          } else if (confirmedIsFavorite !== undefined) {
            // Оновлюємо тільки конкретну картку
            setCards((prevCards) =>
              prevCards.map((card) =>
                card._id === cardId
                  ? { ...card, isFavorite: confirmedIsFavorite }
                  : card,
              ),
            );
          }
        },
      );
      // Очищуємо кеш улюблених
      cacheUtils.clearFavorites();
      // Очищуємо кеш карток для примусового оновлення
      cacheUtils.clearCards();
      // Після успішного оновлення, робимо примусове оновлення карток з сервера
      setTimeout(() => {
        fetchCards(false);
      }, 100);
    } catch (err: any) {
      console.error("Error toggling favorite:", err);
      // Відкат при помилці
      if (previousCardsRef.current) {
        setCards(previousCardsRef.current);
        previousCardsRef.current = null;
      }
      if (err.response?.status === 401) {
        router.push(localized("/login"));
      }
      throw err;
    }
  };

  // Handle delete card
  const handleDelete = async (cardId: string): Promise<void> => {
    try {
      // Спочатку видаляємо картку з локального стану для миттєвого відгуку
      setCards((prevCards) => prevCards.filter((card) => card._id !== cardId));
      setTotalCount((prev) => prev - 1);

      // Видаляємо з API
      await cardsAPI.delete(cardId);

      // Очищуємо кеш
      cacheUtils.clearCards();

      // Якщо після видалення поточна сторінка порожня і це не перша сторінка,
      // повертаємося на попередню сторінку
      const remainingCards = cards.filter((card) => card._id !== cardId);
      if (remainingCards.length === 0 && currentPage > 1) {
        const newPage = currentPage - 1;
        setCurrentPage(newPage);

        // Update URL
        const params = buildSearchParams(filters, newPage);
        router.push(localized(`/cards?${params.toString()}`));
      }

      // Оновлюємо дані з сервера
      fetchCards(false);
    } catch (err: any) {
      console.error("Error deleting card:", err);
      // Відновлюємо картки при помилці
      fetchCards(false);
      if (err.response?.status === 401) {
        router.push(localized("/login"));
      }
      throw err;
    }
  };

  const handleCardSaved = async (): Promise<void> => {
    await fetchCards(false);
  };

  return (
    <div className="min-h-screen">
      <Navbar />

      <main className="pt-8 pb-12 px-4">
        <div className="max-w-7xl mx-auto">
          {/* Catalog Header */}
          <div className="liquid-glass rounded-2xl p-4 sm:p-6 mb-6 text-center">
            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-rose-900 dark:text-rose-300 mb-2">
              {t(lang, "cards.page.title")}
            </h1>
            <p className="text-rose-700 dark:text-rose-400 text-sm">
              {tfPlural(lang, "cards.count", totalCount)}
            </p>
          </div>

          <div className="flex flex-col lg:flex-row gap-6">
            {/* Filter Panel */}
            <aside className="lg:w-80 flex-shrink-0">
              <FilterPanel
                filters={filters}
                onFilterChange={handleFilterChange}
              />
            </aside>

            {/* Cards Grid */}
            <div className="flex-1 min-w-0">
              {error && (
                <div
                  className={`p-4 rounded-2xl mb-6 liquid-glass ${
                    error.includes(t(lang, "status.offline"))
                      ? "bg-amber-100/80 dark:bg-amber-900/50 text-amber-700 dark:text-amber-400"
                      : "bg-red-100/80 dark:bg-red-900/50 text-red-700 dark:text-red-400"
                  }`}
                >
                  <p className="font-medium">{error}</p>
                </div>
              )}

              {loading ? (
                <CardsContentLoader />
              ) : !cards || cards.length === 0 ? (
                <div className="flex items-center justify-center min-h-[16rem] py-8 px-4 liquid-glass rounded-2xl">
                  <div className="text-center space-y-3">
                    <div className="liquid-glass rounded-full w-24 h-24 flex items-center justify-center mx-auto mb-2">
                      <span className="text-5xl">🍷</span>
                    </div>
                    <p className="text-rose-700 dark:text-rose-400 text-lg">
                      {t(lang, "cards.empty.title")}
                    </p>
                    <p className="text-rose-500 dark:text-rose-500 text-sm">
                      {t(lang, "cards.empty.body")}
                    </p>
                    <button
                      type="button"
                      onClick={handleRandomWine}
                      disabled={isRandomLoading}
                      className="mt-2 inline-flex items-center justify-center liquid-glass px-5 py-2.5 rounded-xl text-sm font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors disabled:opacity-50"
                    >
                      {isRandomLoading ? (
                        <RandomWineButtonLoader />
                      ) : (
                        t(lang, "cards.random.button")
                      )}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Sort, Page Size & Random Drink Controls */}
                  <div className="liquid-glass rounded-xl p-3 sm:p-4 mb-6 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
                    <div className="flex flex-wrap items-center gap-3 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="text-rose-700 dark:text-rose-400 text-sm font-medium">
                          {t(lang, "cards.sort")}
                        </span>
                        <div className="flex items-center gap-2">
                          <label htmlFor="cards-sort-field" className="sr-only">
                            {t(lang, "cards.sort.field")}
                          </label>
                          <select
                            id="cards-sort-field"
                            value={filters.sort?.field || "name"}
                            onChange={(e) =>
                              handleFilterChange({
                                ...filters,
                                sort: {
                                  field: e.target.value as SortField,
                                  direction: filters.sort?.direction || "asc",
                                },
                              })
                            }
                            className="liquid-select py-2 px-3 text-sm min-w-[140px]"
                          >
                            {SORT_FIELDS.map((field) => (
                              <option key={field.value} value={field.value}>
                                {getSortFieldLabel(field.value, lang)}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              handleFilterChange({
                                ...filters,
                                sort: {
                                  field: filters.sort?.field || "name",
                                  direction:
                                    filters.sort?.direction === "asc"
                                      ? "desc"
                                      : "asc",
                                },
                              })
                            }
                            className="liquid-glass p-2 rounded-xl hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors"
                            title={
                              filters.sort?.direction === "asc"
                                ? t(lang, "cards.sort.asc")
                                : t(lang, "cards.sort.desc")
                            }
                          >
                            <span className="text-lg">
                              {filters.sort?.direction === "asc" ? "↑" : "↓"}
                            </span>
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <label
                          htmlFor="cards-page-size"
                          className="text-rose-700 dark:text-rose-400 text-sm font-medium whitespace-nowrap"
                        >
                          {t(lang, "cards.perPage")}
                        </label>
                        <select
                          id="cards-page-size"
                          aria-label={t(lang, "cards.perPage.aria")}
                          value={pageSize}
                          onChange={(e) =>
                            handlePageSizeChange(Number(e.target.value))
                          }
                          className="liquid-select py-2 px-3 text-sm w-20"
                        >
                          {PAGE_SIZE_OPTIONS.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleRandomWine}
                      disabled={isRandomLoading}
                      className="liquid-glass px-4 py-2 rounded-xl text-sm font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed w-full sm:w-auto"
                      title={
                        isRandomLoading
                          ? t(lang, "cards.random.loading")
                          : t(lang, "cards.random.open")
                      }
                    >
                      {isRandomLoading ? (
                        <RandomWineButtonLoader />
                      ) : (
                        t(lang, "cards.random.button")
                      )}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                    {cards.map((card, index) => (
                      <WineCardComponent
                        key={card._id}
                        card={card}
                        priority={index === 0}
                        onRate={handleRate}
                        onToggleFavorite={handleToggleFavorite}
                        onDelete={handleDelete}
                        onCardSaved={handleCardSaved}
                      />
                    ))}
                  </div>

                  {totalPageCount > 1 && (
                    <div className="mt-8">
                      <Pagination
                        currentPage={currentPage}
                        totalPages={totalPageCount}
                        onPageChange={handlePageChange}
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default CardsContent;
