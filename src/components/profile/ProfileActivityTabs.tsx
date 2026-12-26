"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import WineCardComponent from "@/components/WineCard";
import Pagination from "@/components/Pagination";
import {
  PAGE_SIZE_OPTIONS,
  paginateItems,
  type PageSizeOption,
} from "@/constants/pagination";
import { t, tf, type Lang } from "@/i18n/i18n";
import { withLang } from "@/i18n/routeUtils";
import { getDisplayRating, getRatingColor } from "@/lib/wineCardUtils";
import { getCountryLabel } from "@/utils/countryFlag";
import type {
  UserCommentActivityItem,
  UserRatedCardItem,
} from "@/lib/profileExtras";
import type { WineCard } from "@/types";

export type ProfileTab = "overview" | "drinks" | "ratings" | "comments";

interface ProfileActivityTabsProps {
  lang: Lang;
  activeTab: ProfileTab;
  onTabChange: (tab: ProfileTab) => void;
  currentPage: number;
  pageSize: PageSizeOption;
  onPageChange: (page: number) => void;
  onPageSizeChange: (limit: PageSizeOption) => void;
  myCards: WineCard[];
  myRatings: UserRatedCardItem[];
  myComments: UserCommentActivityItem[];
  activityLoading: boolean;
  activityError: string;
  onRate: (id: string, rating: number) => Promise<void>;
  onToggleFavorite: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onCardSaved: () => Promise<void>;
  onDeleteComment: (cardId: string, commentId: string) => Promise<void>;
}

const DEFAULT_IMAGE_URL =
  "https://res.cloudinary.com/demo/image/upload/wines/default.jpg";

interface ActivityToolbarProps {
  lang: Lang;
  from: number;
  to: number;
  total: number;
  pageSize: PageSizeOption;
  selectId: string;
  onPageSizeChange: (limit: PageSizeOption) => void;
}

function ActivityToolbar({
  lang,
  from,
  to,
  total,
  pageSize,
  selectId,
  onPageSizeChange,
}: ActivityToolbarProps) {
  return (
    <div className="liquid-glass rounded-xl p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-rose-800 dark:text-rose-200 font-medium">
        {tf(lang, "pagination.showing", { from, to, total })}
      </p>
      <div className="flex items-center gap-2">
        <label
          htmlFor={selectId}
          className="text-sm text-rose-700 dark:text-rose-300 font-medium whitespace-nowrap"
        >
          {t(lang, "cards.perPage")}
        </label>
        <select
          id={selectId}
          aria-label={t(lang, "cards.perPage.aria")}
          value={pageSize}
          onChange={(e) =>
            onPageSizeChange(Number(e.target.value) as PageSizeOption)
          }
          className="liquid-select py-1.5 px-3 text-sm w-20"
        >
          {PAGE_SIZE_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

export default function ProfileActivityTabs({
  lang,
  activeTab,
  onTabChange,
  currentPage,
  pageSize,
  onPageChange,
  onPageSizeChange,
  myCards,
  myRatings,
  myComments,
  activityLoading,
  activityError,
  onRate,
  onToggleFavorite,
  onDelete,
  onCardSaved,
  onDeleteComment,
}: ProfileActivityTabsProps) {
  const tabsTopRef = useRef<HTMLDivElement>(null);
  const [deletingCommentId, setDeletingCommentId] = useState<string | null>(
    null,
  );

  const tabs: Array<{ id: ProfileTab; label: string }> = [
    { id: "overview", label: t(lang, "profile.tabs.overview") },
    {
      id: "drinks",
      label: tf(lang, "profile.tabs.drinks", { count: myCards.length }),
    },
    {
      id: "ratings",
      label: tf(lang, "profile.tabs.ratings", { count: myRatings.length }),
    },
    {
      id: "comments",
      label: tf(lang, "profile.tabs.comments", { count: myComments.length }),
    },
  ];

  const drinksPage = paginateItems(myCards, currentPage, pageSize);
  const ratingsPage = paginateItems(myRatings, currentPage, pageSize);
  const commentsPage = paginateItems(myComments, currentPage, pageSize);

  const handlePaginate = (nextPage: number) => {
    onPageChange(nextPage);
    tabsTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleCommentDelete = async (cardId: string, commentId: string) => {
    if (!confirm(t(lang, "comments.confirmDelete"))) return;
    setDeletingCommentId(commentId);
    try {
      await onDeleteComment(cardId, commentId);
    } finally {
      setDeletingCommentId(null);
    }
  };

  return (
    <div ref={tabsTopRef} className="space-y-6 scroll-mt-20">
      {/* Tab Bar */}
      <div
        role="tablist"
        aria-label={t(lang, "profile.dashboard")}
        className="flex flex-wrap gap-2 liquid-glass p-2 rounded-2xl"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onTabChange(tab.id)}
              className={`flex-1 min-w-[130px] px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 ${
                isActive
                  ? "liquid-btn-wine shadow-md"
                  : "text-rose-800 dark:text-rose-200 hover:bg-rose-100/60 dark:hover:bg-rose-900/30"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab !== "overview" && activityError && (
        <div className="bg-red-100/80 dark:bg-red-900/50 text-red-700 dark:text-red-300 p-4 rounded-xl text-sm">
          {activityError}
        </div>
      )}

      {activeTab !== "overview" && activityLoading ? (
        <div className="glass-card rounded-2xl p-10 text-center shadow-xl">
          <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-rose-600 mx-auto mb-3" />
          <p className="text-rose-700 dark:text-rose-300 text-sm">
            {t(lang, "profile.activity.loading")}
          </p>
        </div>
      ) : null}

      {/* Overview Tab */}
      {activeTab === "overview" && (
        <div className="glass-card rounded-2xl p-6 shadow-xl">
          <h3 className="text-lg font-bold text-rose-900 dark:text-rose-300 mb-4">
            {t(lang, "profile.quickLinks")}
          </h3>
          <div className="space-y-3">
            <Link
              href={withLang("/favorites", lang)}
              className="flex items-center gap-4 p-4 bg-rose-50 dark:bg-dark-700 rounded-xl hover:bg-rose-100 dark:hover:bg-dark-600 transition-colors group"
            >
              <div className="w-10 h-10 shrink-0 rounded-full bg-rose-200 dark:bg-rose-900/50 flex items-center justify-center text-rose-600 dark:text-rose-400 group-hover:scale-110 transition-transform">
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                  />
                </svg>
              </div>
              <div>
                <div className="font-medium text-rose-900 dark:text-rose-200">
                  {t(lang, "favorites.page.title")}
                </div>
                <div className="text-sm text-rose-600 dark:text-rose-400">
                  {t(lang, "profile.savedWines")}
                </div>
              </div>
            </Link>

            <Link
              href={withLang("/add-card", lang)}
              className="flex items-center gap-4 p-4 bg-rose-50 dark:bg-dark-700 rounded-xl hover:bg-rose-100 dark:hover:bg-dark-600 transition-colors group"
            >
              <div className="w-10 h-10 shrink-0 rounded-full bg-rose-200 dark:bg-rose-900/50 flex items-center justify-center text-rose-600 dark:text-rose-400 group-hover:scale-110 transition-transform">
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 4v16m8-8H4"
                  />
                </svg>
              </div>
              <div>
                <div className="font-medium text-rose-900 dark:text-rose-200">
                  {t(lang, "addcard.page.title")}
                </div>
                <div className="text-sm text-rose-600 dark:text-rose-400">
                  {t(lang, "profile.shareWine")}
                </div>
              </div>
            </Link>

            <Link
              href={withLang("/cards", lang)}
              className="flex items-center gap-4 p-4 bg-rose-50 dark:bg-dark-700 rounded-xl hover:bg-rose-100 dark:hover:bg-dark-600 transition-colors group"
            >
              <div className="w-10 h-10 shrink-0 rounded-full bg-rose-200 dark:bg-rose-900/50 flex items-center justify-center text-rose-600 dark:text-rose-400 group-hover:scale-110 transition-transform">
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
                  />
                </svg>
              </div>
              <div>
                <div className="font-medium text-rose-900 dark:text-rose-200">
                  {t(lang, "profile.catalog")}
                </div>
                <div className="text-sm text-rose-600 dark:text-rose-400">
                  {t(lang, "profile.viewAllWines")}
                </div>
              </div>
            </Link>
          </div>
        </div>
      )}

      {/* My Drinks Tab */}
      {activeTab === "drinks" && !activityLoading && (
        myCards.length === 0 ? (
          <div className="glass-card rounded-2xl p-8 text-center shadow-xl">
            <p className="text-rose-700 dark:text-rose-300 mb-4">
              {t(lang, "profile.drinks.empty")}
            </p>
            <Link
              href={withLang("/add-card", lang)}
              className="inline-block px-6 py-3 rounded-xl liquid-btn-wine text-sm font-semibold"
            >
              {t(lang, "profile.drinks.emptyAction")}
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            <ActivityToolbar
              lang={lang}
              from={drinksPage.from}
              to={drinksPage.to}
              total={drinksPage.totalItems}
              pageSize={pageSize}
              selectId="profile-drinks-page-size"
              onPageSizeChange={onPageSizeChange}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {drinksPage.items.map((card, index) => (
                <WineCardComponent
                  key={card._id}
                  card={card}
                  priority={index < 3}
                  onRate={onRate}
                  onToggleFavorite={onToggleFavorite}
                  onDelete={onDelete}
                  onCardSaved={onCardSaved}
                />
              ))}
            </div>

            <Pagination
              currentPage={drinksPage.currentPage}
              totalPages={drinksPage.totalPages}
              onPageChange={handlePaginate}
            />
          </div>
        )
      )}

      {/* My Ratings Tab */}
      {activeTab === "ratings" && !activityLoading && (
        myRatings.length === 0 ? (
          <div className="glass-card rounded-2xl p-8 text-center shadow-xl">
            <p className="text-rose-700 dark:text-rose-300 mb-4">
              {t(lang, "profile.ratings.empty")}
            </p>
            <Link
              href={withLang("/cards", lang)}
              className="inline-block px-6 py-3 rounded-xl liquid-btn-wine text-sm font-semibold"
            >
              {t(lang, "profile.ratings.emptyAction")}
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <ActivityToolbar
              lang={lang}
              from={ratingsPage.from}
              to={ratingsPage.to}
              total={ratingsPage.totalItems}
              pageSize={pageSize}
              selectId="profile-ratings-page-size"
              onPageSizeChange={onPageSizeChange}
            />

            <div className="space-y-3">
              {ratingsPage.items.map(({ card, userRating }) => {
                const avg = getDisplayRating(card);
                const imageUrl = card.img || card.image || DEFAULT_IMAGE_URL;
                return (
                  <Link
                    key={card._id}
                    href={withLang(`/cards/${card._id}`, lang)}
                    className="glass-card rounded-2xl p-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 hover:shadow-lg transition-all group block"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <img
                        src={imageUrl}
                        alt={card.name}
                        className="w-16 h-16 rounded-xl object-contain bg-white/70 dark:bg-dark-700/70 p-1 shrink-0"
                      />
                      <div className="min-w-0">
                        <h4 className="font-bold text-rose-900 dark:text-rose-200 group-hover:underline truncate">
                          {card.name}
                        </h4>
                        <p className="text-sm text-gray-600 dark:text-gray-400 truncate">
                          {[
                            card.winery,
                            card.country
                              ? getCountryLabel(card.country, lang)
                              : "",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0 ml-auto">
                      <div className="text-right">
                        <div className="text-xs text-gray-500 dark:text-gray-400">
                          {t(lang, "profile.ratings.yours")}
                        </div>
                        <div
                          className={`text-lg font-bold ${getRatingColor(userRating, "details")}`}
                        >
                          {userRating.toFixed(1)}/10
                        </div>
                      </div>
                      <div className="text-right border-l border-rose-200/60 dark:border-dark-600 pl-4">
                        <div className="text-xs text-gray-500 dark:text-gray-400">
                          {t(lang, "profile.ratings.avg")}
                        </div>
                        <div className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                          {avg.toFixed(1)}/10
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>

            <Pagination
              currentPage={ratingsPage.currentPage}
              totalPages={ratingsPage.totalPages}
              onPageChange={handlePaginate}
            />
          </div>
        )
      )}

      {/* My Comments Tab */}
      {activeTab === "comments" && !activityLoading && (
        myComments.length === 0 ? (
          <div className="glass-card rounded-2xl p-8 text-center shadow-xl">
            <p className="text-rose-700 dark:text-rose-300 mb-4">
              {t(lang, "profile.comments.empty")}
            </p>
            <Link
              href={withLang("/cards", lang)}
              className="inline-block px-6 py-3 rounded-xl liquid-btn-wine text-sm font-semibold"
            >
              {t(lang, "profile.comments.emptyAction")}
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <ActivityToolbar
              lang={lang}
              from={commentsPage.from}
              to={commentsPage.to}
              total={commentsPage.totalItems}
              pageSize={pageSize}
              selectId="profile-comments-page-size"
              onPageSizeChange={onPageSizeChange}
            />

            <div className="space-y-3">
              {commentsPage.items.map(({ card, comment }) => {
                const imageUrl = card.img || card.image || DEFAULT_IMAGE_URL;
                const dateLocale =
                  lang === "uk" ? "uk-UA" : lang === "it" ? "it-IT" : "en-US";
                return (
                  <div
                    key={`${card._id}-${comment._id}`}
                    className="glass-card rounded-2xl p-4 sm:p-5 shadow-md space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <Link
                        href={withLang(`/cards/${card._id}`, lang)}
                        className="flex items-center gap-3 min-w-0 group"
                      >
                        <img
                          src={imageUrl}
                          alt={card.name}
                          className="w-12 h-12 rounded-xl object-contain bg-white/70 dark:bg-dark-700/70 p-1 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-rose-900 dark:text-rose-200 group-hover:underline truncate">
                            {card.name}
                          </div>
                          <div className="text-xs text-gray-500 dark:text-gray-400">
                            {comment.createdAt
                              ? new Date(comment.createdAt).toLocaleDateString(
                                  dateLocale,
                                )
                              : ""}
                          </div>
                        </div>
                      </Link>

                      <div className="flex items-center gap-3">
                        <Link
                          href={withLang(`/cards/${card._id}`, lang)}
                          className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline"
                        >
                          {t(lang, "profile.comments.openCard")}
                        </Link>
                        <button
                          type="button"
                          disabled={deletingCommentId === comment._id}
                          onClick={() =>
                            handleCommentDelete(card._id, comment._id)
                          }
                          className="text-xs font-medium text-red-600 dark:text-red-400 hover:underline disabled:opacity-50"
                        >
                          {deletingCommentId === comment._id
                            ? t(lang, "profile.comments.deleting")
                            : t(lang, "common.delete")}
                        </button>
                      </div>
                    </div>

                    <p className="text-sm text-gray-700 dark:text-gray-300 bg-white/50 dark:bg-dark-700/50 rounded-xl p-3 whitespace-pre-wrap">
                      {comment.text}
                    </p>
                  </div>
                );
              })}
            </div>

            <Pagination
              currentPage={commentsPage.currentPage}
              totalPages={commentsPage.totalPages}
              onPageChange={handlePaginate}
            />
          </div>
        )
      )}
    </div>
  );
}
