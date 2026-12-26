"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import ProfileEditForm from "@/components/profile/ProfileEditForm";
import ProfilePasswordForm from "@/components/profile/ProfilePasswordForm";
import ProfileActivityTabs, {
  type ProfileTab,
} from "@/components/profile/ProfileActivityTabs";
import {
  authAPI,
  cacheUtils,
  cardsAPI,
  getApiErrorMessage,
} from "@/services/api";
import { useUserStore } from "@/store/userStore";
import {
  DEFAULT_PAGE_SIZE,
  normalizePageSize,
  type PageSizeOption,
} from "@/constants/pagination";
import { t } from "@/i18n/i18n";
import { getLangFromPath, withLang } from "@/i18n/routeUtils";
import {
  buildUserFromServerProfile,
  getProfileUserId,
  getUserComments,
  getUserCreatedCards,
  getUserRatedCards,
  mergeUserWithProfileExtras,
} from "@/lib/profileExtras";
import type { ProfileUpdateResult, User, WineCard } from "@/types";

const VALID_TABS: readonly ProfileTab[] = [
  "overview",
  "drinks",
  "ratings",
  "comments",
];

function isValidProfileTab(value: string | null): value is ProfileTab {
  return !!value && (VALID_TABS as readonly string[]).includes(value);
}

export default function ClientProfilePage() {
  const router = useRouter();
  const pathname = usePathname();
  const lang = getLangFromPath(pathname);
  const { setCurrentUser } = useUserStore();

  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [localSaveNotice, setLocalSaveNotice] = useState("");

  const [activeTab, setActiveTab] = useState<ProfileTab>("overview");
  const [tabPage, setTabPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(DEFAULT_PAGE_SIZE);
  const [catalogCards, setCatalogCards] = useState<WineCard[]>([]);
  const [activityLoading, setActivityLoading] = useState(true);
  const [activityError, setActivityError] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab");
    if (isValidProfileTab(tabParam)) {
      setActiveTab(tabParam);
    }
    const pageParam = Number.parseInt(params.get("page") || "", 10);
    if (Number.isFinite(pageParam) && pageParam > 0) {
      setTabPage(pageParam);
    }
    setPageSize(normalizePageSize(params.get("limit")));
  }, []);

  const fetchActivityCards = useCallback(
    async (forceRefresh = false) => {
      setActivityLoading(true);
      setActivityError("");
      try {
        const allCards = await cardsAPI.getAllCatalogCards({ forceRefresh });
        setCatalogCards(allCards);
      } catch (err) {
        setActivityError(
          getApiErrorMessage(err, t(lang, "profile.activity.error")),
        );
      } finally {
        setActivityLoading(false);
      }
    },
    [lang],
  );

  useEffect(() => {
    const loadUser = async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        router.push(withLang("/login", lang));
        return;
      }

      const userStr = localStorage.getItem("user");
      if (userStr) {
        try {
          const parsedUser = mergeUserWithProfileExtras(
            JSON.parse(userStr) as User,
          );
          setUser(parsedUser);
          if (
            parsedUser.cardCount !== undefined ||
            parsedUser.favoritesCount !== undefined
          ) {
            setCurrentUser(parsedUser);
          }
        } catch (e) {
          console.error("Error parsing user:", e);
        }
      }

      try {
        const profile = await authAPI.getProfile();
        const profileData = profile.user || profile;

        const userWithId: User = buildUserFromServerProfile(profileData);

        setUser(userWithId);
        setCurrentUser(userWithId);
        localStorage.setItem("user", JSON.stringify(userWithId));
      } catch (err: any) {
        console.error("Error loading profile:", err);
        if (err.response?.status === 401) {
          router.push(withLang("/login", lang));
          return;
        }
        setError(t(lang, "status.profileLoadError"));
      } finally {
        setIsLoading(false);
      }
    };

    loadUser();
    fetchActivityCards(false);
  }, [lang, router, setCurrentUser, fetchActivityCards]);

  const currentUserId = getProfileUserId(user) || null;

  const myCards = useMemo(
    () => getUserCreatedCards(catalogCards, user),
    [catalogCards, user],
  );
  const myRatings = useMemo(
    () => getUserRatedCards(catalogCards, currentUserId),
    [catalogCards, currentUserId],
  );
  const myComments = useMemo(
    () => getUserComments(catalogCards, currentUserId),
    [catalogCards, currentUserId],
  );

  const syncProfileUrl = (
    nextTab: ProfileTab,
    nextPage: number,
    nextLimit: PageSizeOption,
  ) => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (nextTab === "overview") {
      url.searchParams.delete("tab");
      url.searchParams.delete("page");
    } else {
      url.searchParams.set("tab", nextTab);
      if (nextPage > 1) {
        url.searchParams.set("page", String(nextPage));
      } else {
        url.searchParams.delete("page");
      }
    }
    if (nextLimit !== DEFAULT_PAGE_SIZE && nextTab !== "overview") {
      url.searchParams.set("limit", String(nextLimit));
    } else {
      url.searchParams.delete("limit");
    }
    window.history.replaceState({}, "", url.toString());
  };

  const handleTabChange = (nextTab: ProfileTab) => {
    const nextPage = nextTab === activeTab ? tabPage : 1;
    setActiveTab(nextTab);
    setTabPage(nextPage);
    syncProfileUrl(nextTab, nextPage, pageSize);
  };

  const handlePageChange = (nextPage: number) => {
    const safePage = Math.max(1, nextPage);
    setTabPage(safePage);
    syncProfileUrl(activeTab, safePage, pageSize);
  };

  const handlePageSizeChange = (nextLimit: PageSizeOption) => {
    const normalized = normalizePageSize(nextLimit);
    setPageSize(normalized);
    setTabPage(1);
    syncProfileUrl(activeTab, 1, normalized);
  };

  const handleProfileUpdated = (result: ProfileUpdateResult) => {
    setUser(result.user);
    setCurrentUser(result.user);
    setIsEditing(false);
    setSaveMessage(t(lang, "profile.edit.saved"));
    setLocalSaveNotice(
      result.serverEndpointMissing ? t(lang, "profile.edit.savedLocalNote") : "",
    );
  };

  const handlePasswordUpdated = (updatedUser: User) => {
    setUser(updatedUser);
    setCurrentUser(updatedUser);
    setIsChangingPassword(false);
    setLocalSaveNotice("");
    setSaveMessage(t(lang, "profile.password.saved"));
  };

  const handleRate = async (cardId: string, rating: number) => {
    await cardsAPI.rate(cardId, rating, catalogCards, (updatedCards) => {
      setCatalogCards(updatedCards);
    });
    await fetchActivityCards(true);
  };

  const handleToggleFavorite = async (cardId: string) => {
    const result = await cardsAPI.toggleFavorite(
      cardId,
      catalogCards,
      (updatedCards) => {
        setCatalogCards(updatedCards);
      },
    );
    cacheUtils.clearFavorites();
    cacheUtils.clearCards();

    setUser((prev) => {
      if (!prev) return prev;
      const delta = result.isFavorite ? 1 : -1;
      const nextCount = Math.max(0, (prev.favoritesCount ?? 0) + delta);
      const updated = { ...prev, favoritesCount: nextCount };
      setCurrentUser(updated);
      return updated;
    });
  };

  const handleDeleteCard = async (cardId: string) => {
    await cardsAPI.delete(cardId);
    setCatalogCards((prev) => prev.filter((card) => card._id !== cardId));
    setUser((prev) => {
      if (!prev) return prev;
      const updated = {
        ...prev,
        cardCount: Math.max(0, (prev.cardCount ?? 1) - 1),
      };
      setCurrentUser(updated);
      return updated;
    });
  };

  const handleCardSaved = async () => {
    await fetchActivityCards(true);
  };

  const handleDeleteComment = async (cardId: string, commentId: string) => {
    await cardsAPI.deleteComment(cardId, commentId);
    cacheUtils.clearCards();
    setCatalogCards((prev) =>
      prev.map((card) =>
        card._id === cardId
          ? {
              ...card,
              comments: (card.comments || []).filter(
                (c) => c._id !== commentId,
              ),
            }
          : card,
      ),
    );
  };

  const handleLogout = () => {
    cacheUtils.clearAll();
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setCurrentUser(null);
    router.push(withLang("/", lang));
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-amber-50 to-rose-50 dark:from-dark-900 dark:to-dark-800">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-rose-600 mx-auto mb-4"></div>
          <p className="text-rose-600 dark:text-rose-400">
            {t(lang, "common.loading")}
          </p>
        </div>
      </div>
    );
  }

  const displayName = user?.name || user?.username || t(lang, "common.user");
  const firstLetter = displayName[0]?.toUpperCase() || "?";
  const myCardsCountDisplay = activityLoading
    ? (user?.cardCount ?? "-")
    : myCards.length;

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="pt-8 pb-12 px-4">
        <div className="max-w-5xl mx-auto">
          <h1 className="text-2xl sm:text-4xl font-serif font-bold text-rose-900 dark:text-rose-300 mb-6 sm:mb-8 text-center">
            {t(lang, "profile.dashboard")}
          </h1>

          {error && (
            <div className="bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-400 p-4 rounded-xl mb-6">
              {error}
            </div>
          )}

          {saveMessage && (
            <div className="bg-green-100/80 dark:bg-green-900/40 text-green-800 dark:text-green-300 p-4 rounded-xl mb-4 text-sm">
              <p className="font-medium">{saveMessage}</p>
              {localSaveNotice && (
                <p className="mt-1 text-xs opacity-90">{localSaveNotice}</p>
              )}
            </div>
          )}

          <div className="glass-card rounded-2xl p-5 sm:p-8 shadow-xl mb-8">
            {/* Avatar */}
            <div className="flex justify-center mb-6">
              {user?.avatar ? (
                <img
                  src={user.avatar}
                  alt={displayName}
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover border-4 border-rose-200 dark:border-rose-800 shadow-lg"
                />
              ) : (
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-gradient-to-br from-rose-500 to-amber-500 flex items-center justify-center text-white text-2xl sm:text-3xl font-serif shadow-lg">
                  {firstLetter}
                </div>
              )}
            </div>

            {/* User Info */}
            <div className="text-center mb-6">
              <h2 className="text-xl sm:text-2xl font-bold text-rose-900 dark:text-rose-200 mb-1 break-words">
                {displayName}
              </h2>
              <p className="text-rose-600 dark:text-rose-400 break-all text-sm sm:text-base">
                {user?.email}
              </p>
              {user?.bio && (
                <p className="mt-3 max-w-xl mx-auto text-sm text-gray-700 dark:text-gray-300 bg-rose-50/70 dark:bg-dark-700/60 px-4 py-2.5 rounded-xl whitespace-pre-wrap">
                  {user.bio}
                </p>
              )}
              {user?.role && (
                <span className="inline-block mt-3 px-3 py-1 bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300 rounded-full text-sm font-medium capitalize">
                  {user.role}
                </span>
              )}
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 sm:gap-3 mb-6">
              <Link
                href={withLang("/favorites", lang)}
                className="text-center p-3 bg-rose-50 dark:bg-dark-700 rounded-xl hover:bg-rose-100 dark:hover:bg-dark-600 transition-colors"
              >
                <div className="text-lg sm:text-2xl font-bold text-rose-600 dark:text-rose-400">
                  {user?.favoritesCount ?? "-"}
                </div>
                <div className="text-xs text-rose-700 dark:text-rose-400">
                  {t(lang, "profile.favorites")}
                </div>
              </Link>

              <button
                type="button"
                onClick={() => handleTabChange("drinks")}
                className="text-center p-3 bg-rose-50 dark:bg-dark-700 rounded-xl hover:bg-rose-100 dark:hover:bg-dark-600 transition-colors"
              >
                <div className="text-lg sm:text-2xl font-bold text-rose-600 dark:text-rose-400">
                  {myCardsCountDisplay}
                </div>
                <div className="text-xs text-rose-700 dark:text-rose-400">
                  {t(lang, "profile.myWines")}
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleTabChange("ratings")}
                className="text-center p-3 bg-rose-50 dark:bg-dark-700 rounded-xl hover:bg-rose-100 dark:hover:bg-dark-600 transition-colors"
              >
                <div className="text-lg sm:text-2xl font-bold text-rose-600 dark:text-rose-400">
                  {activityLoading ? "-" : myRatings.length}
                </div>
                <div className="text-xs text-rose-700 dark:text-rose-400">
                  {t(lang, "profile.stats.ratings")}
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleTabChange("comments")}
                className="text-center p-3 bg-rose-50 dark:bg-dark-700 rounded-xl hover:bg-rose-100 dark:hover:bg-dark-600 transition-colors"
              >
                <div className="text-lg sm:text-2xl font-bold text-rose-600 dark:text-rose-400">
                  {activityLoading ? "-" : myComments.length}
                </div>
                <div className="text-xs text-rose-700 dark:text-rose-400">
                  {t(lang, "profile.stats.comments")}
                </div>
              </button>

              <div className="col-span-2 sm:col-span-1 text-center p-3 bg-rose-50 dark:bg-dark-700 rounded-xl">
                <div className="text-base sm:text-xl font-bold text-rose-600 dark:text-rose-400">
                  {user?.createdAt
                    ? new Date(user.createdAt).toLocaleDateString(
                        lang === "uk"
                          ? "uk-UA"
                          : lang === "it"
                            ? "it-IT"
                            : "en-US",
                        {
                          day: "2-digit",
                          month: "2-digit",
                          year: "2-digit",
                        },
                      )
                    : "-"}
                </div>
                <div className="text-xs text-rose-700 dark:text-rose-400">
                  {t(lang, "profile.joined")}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setSaveMessage("");
                  setLocalSaveNotice("");
                  setIsChangingPassword(false);
                  setIsEditing((prev) => !prev);
                }}
                className="px-6 py-2 liquid-btn-wine rounded-full text-sm font-semibold hover:shadow-lg transition-all"
              >
                {isEditing
                  ? t(lang, "profile.edit.cancel")
                  : t(lang, "profile.edit")}
              </button>

              <button
                type="button"
                onClick={() => {
                  setSaveMessage("");
                  setLocalSaveNotice("");
                  setIsEditing(false);
                  setIsChangingPassword((prev) => !prev);
                }}
                className="px-6 py-2 liquid-glass rounded-full text-sm font-semibold text-rose-800 dark:text-rose-200 hover:bg-rose-100/70 dark:hover:bg-rose-900/40 transition-all"
              >
                {isChangingPassword
                  ? t(lang, "profile.password.cancel")
                  : user?.hasPassword === false
                    ? t(lang, "profile.password.setButton")
                    : t(lang, "profile.password.button")}
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="px-6 py-2 bg-gray-100 dark:bg-dark-700 text-gray-700 dark:text-gray-300 rounded-full text-sm font-medium hover:bg-gray-200 dark:hover:bg-dark-600 transition-colors"
              >
                {t(lang, "nav.logout")}
              </button>
            </div>

            {isEditing && user && (
              <ProfileEditForm
                user={user}
                lang={lang}
                onCancel={() => setIsEditing(false)}
                onUpdated={handleProfileUpdated}
              />
            )}

            {isChangingPassword && user && (
              <ProfilePasswordForm
                user={user}
                lang={lang}
                onCancel={() => setIsChangingPassword(false)}
                onUpdated={handlePasswordUpdated}
              />
            )}
          </div>

          <ProfileActivityTabs
            lang={lang}
            activeTab={activeTab}
            onTabChange={handleTabChange}
            currentPage={tabPage}
            pageSize={pageSize}
            onPageChange={handlePageChange}
            onPageSizeChange={handlePageSizeChange}
            myCards={myCards}
            myRatings={myRatings}
            myComments={myComments}
            activityLoading={activityLoading}
            activityError={activityError}
            onRate={handleRate}
            onToggleFavorite={handleToggleFavorite}
            onDelete={handleDeleteCard}
            onCardSaved={handleCardSaved}
            onDeleteComment={handleDeleteComment}
          />
        </div>
      </main>
    </div>
  );
}
