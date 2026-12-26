import axios from "axios";
import {
  WineCard,
  AuthResponse,
  FilterParams,
  PaginationParams,
  Comment,
  CommentsResponse,
  FavoritesResponse,
  ToggleFavoriteResponse,
  ProfileUpdateInput,
  ProfileUpdateResult,
  MessageResponse,
  VerifyResetTokenResponse,
  ChangePasswordInput,
  ChangePasswordResponse,
  User,
} from "@/types";
import {
  buildUserFromServerProfile,
  getProfileUserId,
  saveProfileExtras,
} from "@/lib/profileExtras";
import { hybridCache } from "@/lib/cache";
import {
  createOptimisticRatingUpdate,
  createOptimisticFavoriteUpdate,
  optimisticManager,
} from "@/lib/optimistic";
import { useUserStore } from "@/store/userStore";
import { DEFAULT_LANG, type Lang } from "@/i18n/i18n";
import { getCanonicalCountryName } from "@/utils/countryFlag";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "https://vine-cc3e9-api.web.app"
).replace(/\/$/, "");

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

const publicApi = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

const pendingCardsRequests = new Map<
  string,
  Promise<{
    cards: WineCard[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  }>
>();

const DEFAULT_ERROR_MESSAGE = "Сталася помилка. Спробуйте ще раз.";

function getMessageFromPayload(payload: unknown): string | null {
  if (!payload) return null;

  if (typeof payload === "string") {
    return payload.trim() || null;
  }

  if (typeof payload !== "object") {
    return null;
  }

  const data = payload as {
    message?: unknown;
    error?: unknown;
    errors?: unknown;
  };

  if (typeof data.message === "string" && data.message.trim()) {
    return data.message.trim();
  }

  if (typeof data.error === "string" && data.error.trim()) {
    return data.error.trim();
  }

  if (Array.isArray(data.errors) && data.errors.length > 0) {
    const firstError = data.errors[0] as { message?: unknown } | string;
    if (typeof firstError === "string" && firstError.trim()) {
      return firstError.trim();
    }
    if (
      firstError &&
      typeof firstError === "object" &&
      typeof firstError.message === "string" &&
      firstError.message.trim()
    ) {
      return firstError.message.trim();
    }
  }

  return null;
}

export function getApiErrorMessage(
  error: unknown,
  fallbackMessage: string = DEFAULT_ERROR_MESSAGE,
): string {
  if (typeof window !== "undefined" && !navigator.onLine) {
    return "Немає зʼєднання з інтернетом. Перевірте мережу та спробуйте ще раз.";
  }

  if (axios.isAxiosError(error)) {
    const status = error.response?.status;

    if (!error.response) {
      return fallbackMessage;
    }

    if (status === 401)
      return "Сесія завершилась. Увійдіть у систему повторно.";
    if (status === 403) return "У вас немає доступу до цієї дії.";

    const serverMessage = getMessageFromPayload(error.response?.data);

    if (serverMessage) {
      return serverMessage;
    }

    if (status === 404) return "Запитувані дані не знайдено.";
    if (status === 422) return "Перевірте правильність заповнених даних.";
    if (status === 429) return "Забагато запитів. Спробуйте трохи пізніше.";
    if (status && status >= 500)
      return "Проблема на сервері. Спробуйте ще раз трохи пізніше.";
  }

  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }

  return fallbackMessage;
}

export function isApiNetworkError(error: unknown): boolean {
  return axios.isAxiosError(error) && !error.response;
}

function clearAuthSession() {
  if (typeof window === "undefined") return;

  try {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
  } catch {
    // ignore
  }

  useUserStore.getState().setCurrentUser(null);
  window.dispatchEvent(new Event("auth:changed"));
}

function getLoginPath() {
  const pathname = window.location.pathname;
  const first = pathname.split("/").filter(Boolean)[0];
  const lang =
    first === "uk" || first === "en" || first === "it" ? first : DEFAULT_LANG;

  return `/${lang}/login`;
}

function isProtectedPath(pathname: string) {
  const pathWithoutLang = pathname.replace(/^\/(uk|en|it)(?=\/|$)/, "") || "/";
  return (
    pathWithoutLang.startsWith("/add-card") ||
    pathWithoutLang.startsWith("/favorites") ||
    pathWithoutLang.startsWith("/profile")
  );
}

function handleAuthFailure(requestUrl?: string) {
  if (typeof window === "undefined") return;

  clearAuthSession();
  const pathname = window.location.pathname;
  const isLoginPage = /^\/(uk|en|it)?\/?login\/?$/.test(pathname);
  const isProfileCheck = requestUrl?.includes("/auth/profile");

  if (!isLoginPage && !isProfileCheck && isProtectedPath(pathname)) {
    window.location.assign(getLoginPath());
  }
}

export { clearAuthSession };

// Додавання токена до запитів
api.interceptors.request.use((config) => {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("token") : null;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  if (typeof FormData !== "undefined" && config.data instanceof FormData) {
    if (typeof config.headers?.delete === "function") {
      config.headers.delete("Content-Type");
    } else if (config.headers) {
      delete config.headers["Content-Type"];
    }
  }

  return config;
});

// Глобальний обробник 401/403
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      handleAuthFailure(error.config?.url);
    }
    return Promise.reject(error);
  },
);

// Кеш-ключі
const CACHE_KEYS = {
  cards: (filters?: FilterParams, pagination?: PaginationParams) =>
    hybridCache["generateKey"](
      "cards",
      JSON.stringify({ filters, pagination }),
    ),
  card: (id: string) => hybridCache["generateKey"]("card", id),
  favorites: () => hybridCache["generateKey"]("favorites", "all"),
  user: () => hybridCache["generateKey"]("user", "profile"),
};

function generateCacheKey(type: string, identifier: string | object): string {
  const id =
    typeof identifier === "object" ? JSON.stringify(identifier) : identifier;
  return `wine-cache:${type}:${id}`;
}

// API авторизації
export const authAPI = {
  register: async (
    name: string,
    email: string,
    password: string,
  ): Promise<AuthResponse> => {
    const response = await publicApi.post("/auth/register", {
      name,
      email,
      password,
    });
    return response.data;
  },

  login: async (email: string, password: string): Promise<AuthResponse> => {
    const response = await publicApi.post("/auth/login", { email, password });

    if (typeof window !== "undefined") {
      localStorage.setItem("token", response.data.token);
      localStorage.setItem("user", JSON.stringify(response.data.user));
    }

    return response.data;
  },

  googleLogin: async (idToken: string): Promise<AuthResponse> => {
    const response = await publicApi.post("/auth/google", { idToken });

    if (typeof window !== "undefined") {
      localStorage.setItem("token", response.data.token);
      localStorage.setItem("user", JSON.stringify(response.data.user));
    }

    return response.data;
  },

  getProfile: async () => {
    const response = await api.get("/auth/profile");
    return response.data;
  },

  updateProfile: async (
    data: ProfileUpdateInput,
  ): Promise<ProfileUpdateResult> => {
    const trimmedName = data.name?.trim();
    const trimmedEmail = data.email?.trim();
    const bio = data.bio !== undefined ? data.bio.trim() : undefined;
    const avatar = data.avatar !== undefined ? data.avatar.trim() : undefined;

    const currentUser = useUserStore.getState().currentUser;
    const userId = getProfileUserId(currentUser);

    const payload: ProfileUpdateInput = {};
    if (trimmedName) payload.name = trimmedName;
    if (trimmedEmail) payload.email = trimmedEmail;
    if (bio !== undefined) payload.bio = bio;
    if (avatar !== undefined) payload.avatar = avatar;

    try {
      const response = await api.put("/auth/profile", payload);
      const profileData = response.data?.user || response.data;

      if (userId) {
        saveProfileExtras(userId, { bio, avatar });
      }

      const nextUser: User = buildUserFromServerProfile(
        {
          ...profileData,
          name: profileData.name || profileData.username || trimmedName,
          username: profileData.username || profileData.name || trimmedName,
          email: profileData.email || trimmedEmail,
          bio: profileData.bio ?? bio,
          avatar: profileData.avatar ?? avatar,
        },
        currentUser,
      );

      useUserStore.getState().setCurrentUser(nextUser);
      return { user: nextUser, savedToServer: true };
    } catch (error) {
      if (
        axios.isAxiosError(error) &&
        (error.response?.status === 404 || error.response?.status === 405)
      ) {
        if (userId) {
          saveProfileExtras(userId, { bio, avatar });
        }

        const baseUser: User = currentUser ?? {
          email: trimmedEmail || "",
          role: "user",
        };
        const updatedLocalUser: User = {
          ...baseUser,
          bio,
          avatar,
        };
        useUserStore.getState().setCurrentUser(updatedLocalUser);
        return {
          user: updatedLocalUser,
          savedToServer: false,
          serverEndpointMissing: true,
        };
      }
      throw error;
    }
  },

  forgotPassword: async (
    email: string,
    lang: Lang = DEFAULT_LANG,
  ): Promise<MessageResponse> => {
    const response = await publicApi.post<MessageResponse>(
      "/auth/forgot-password",
      {
        email: email.trim(),
        lang,
      },
    );
    return response.data;
  },

  verifyResetToken: async (
    token: string,
  ): Promise<VerifyResetTokenResponse> => {
    const response = await publicApi.get<VerifyResetTokenResponse>(
      "/auth/reset-password/verify",
      {
        params: { token },
      },
    );
    return response.data;
  },

  resetPassword: async (
    token: string,
    password: string,
    lang: Lang = DEFAULT_LANG,
  ): Promise<MessageResponse> => {
    const response = await publicApi.post<MessageResponse>(
      "/auth/reset-password",
      {
        token,
        password,
        lang,
      },
    );
    return response.data;
  },

  changePassword: async (
    data: ChangePasswordInput,
  ): Promise<ChangePasswordResponse> => {
    const payload: ChangePasswordInput = {
      newPassword: data.newPassword,
      lang: data.lang || DEFAULT_LANG,
    };
    if (data.currentPassword !== undefined) {
      payload.currentPassword = data.currentPassword;
    }

    const response = await api.put<ChangePasswordResponse>(
      "/auth/password",
      payload,
    );
    const currentUser = useUserStore.getState().currentUser;
    const nextUser = buildUserFromServerProfile(
      {
        ...response.data.user,
        hasPassword: response.data.user.hasPassword ?? true,
      },
      currentUser,
    );

    if (typeof window !== "undefined") {
      localStorage.setItem("token", response.data.token);
      localStorage.setItem("user", JSON.stringify(nextUser));
    }
    useUserStore.getState().setCurrentUser(nextUser);

    return {
      ...response.data,
      user: nextUser,
    };
  },
};

export function getCreateRecoveryPatch(
  submittedCard: Partial<WineCard>,
  createdCard: WineCard,
  imageFile?: File,
): { patch: Partial<WineCard>; needsImageUpload: boolean } {
  const savedImage = createdCard.img || createdCard.image || "";
  const needsImageUpload = Boolean(
    imageFile &&
      (!savedImage || savedImage.includes("/demo/image/upload/wines/default")),
  );

  const patch: Partial<WineCard> = {};
  const submittedDescription = submittedCard.description ?? "";

  if (
    submittedDescription !== "" &&
    (createdCard.description ?? "") !== submittedDescription
  ) {
    patch.description = submittedDescription;
  }

  if (submittedCard.frizzante === true && createdCard.frizzante !== true) {
    patch.frizzante = true;
  }

  if (submittedCard.unfiltered === true && createdCard.unfiltered !== true) {
    patch.unfiltered = true;
  }

  return { patch, needsImageUpload };
}

export const cardsAPI = {
  getAll: async (
    filters?: FilterParams,
    pagination?: PaginationParams,
  ): Promise<{
    cards: WineCard[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  }> => {
    const cacheKey = generateCacheKey("cards", { filters, pagination });

    if (typeof window !== "undefined") {
      const cached = hybridCache.get<{
        cards: WineCard[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
        hasNextPage: boolean;
        hasPrevPage: boolean;
      }>(cacheKey);

      if (cached.data && cached.fromCache) {
        if (!cached.isStale && !cached.needsRevalidate) {
          return cached.data;
        }

        if (cached.isStale && cached.data) {
          fetchCardsInBackground(filters, pagination, cacheKey);
          return cached.data;
        }

        if (cached.needsRevalidate && cached.data) {
          fetchCardsInBackground(filters, pagination, cacheKey);
          return cached.data;
        }
      }
    }

    const pendingRequest = pendingCardsRequests.get(cacheKey);
    if (pendingRequest) return pendingRequest;

    const request = fetchCardsFromServer(filters, pagination).finally(() => {
      pendingCardsRequests.delete(cacheKey);
    });

    pendingCardsRequests.set(cacheKey, request);
    const result = await request;

    if (typeof window !== "undefined") {
      hybridCache.set(cacheKey, result, hybridCache.getTTLForType("cardsTTL"));
    }

    return result;
  },

  getById: async (id: string): Promise<WineCard> => {
    const cacheKey = generateCacheKey("card", id);

    if (typeof window !== "undefined") {
      const cached = hybridCache.get<WineCard>(cacheKey);

      if (cached.data && cached.fromCache && !cached.isStale) {
        return cached.data;
      }

      if (cached.isStale && cached.data) {
        api
          .get(`/cards/${id}`)
          .catch((error) => {
            if (
              (error.response?.status === 401 ||
                error.response?.status === 403) &&
              typeof window !== "undefined"
            ) {
              return publicApi.get(`/cards/${id}`);
            }
            throw error;
          })
          .then((response) => {
            hybridCache.set(
              cacheKey,
              response.data,
              hybridCache.getTTLForType("cardDetailTTL"),
            );
          })
          .catch(console.error);

        return cached.data;
      }
    }

    let response;
    try {
      response = await api.get(`/cards/${id}`);
    } catch (error: any) {
      if (error.response?.status === 401 || error.response?.status === 403) {
        response = await publicApi.get(`/cards/${id}`);
      } else {
        throw error;
      }
    }

    if (typeof window !== "undefined") {
      hybridCache.set(
        cacheKey,
        response.data,
        hybridCache.getTTLForType("cardDetailTTL"),
      );
    }

    return response.data;
  },

  create: async (
    card: Partial<WineCard>,
    imageFile?: File,
  ): Promise<WineCard> => {
    const formData = new FormData();

    formData.append("name", card.name || "");
    formData.append("type", card.type || "wine");
    if (card.sweetness) formData.append("sweetness", card.sweetness);
    formData.append("color", card.color || "bianco");
    formData.append("frizzante", String(card.frizzante || false));
    formData.append("unfiltered", String(card.unfiltered || false));
    formData.append("winery", card.winery || "");
    formData.append(
      "country",
      card.country ? getCanonicalCountryName(card.country) : "",
    );
    if (card.region) formData.append("region", card.region);
    if (card.anno !== undefined && card.anno !== null)
      formData.append("anno", String(card.anno));
    else if (card.year !== undefined && card.year !== null)
      formData.append("anno", String(card.year));
    formData.append("alcohol", String(card.alcohol || 12));
    formData.append("price", String(card.price || 0));
    formData.append("description", card.description || "");
    formData.append("rating", String(card.rating || 0));

    if (card.volume !== undefined && card.volume !== null) {
      formData.append("volume", String(card.volume));
    }

    if (imageFile) formData.append("img", imageFile);

    const response = await api.post("/cards", formData);
    let createdCard: WineCard = response.data;

    if (typeof window !== "undefined") {
      hybridCache.clearByType("cards");
    }

    const { patch, needsImageUpload } = getCreateRecoveryPatch(
      card,
      createdCard,
      imageFile,
    );

    if (
      createdCard?._id &&
      (needsImageUpload || Object.keys(patch).length > 0)
    ) {
      createdCard = await cardsAPI.update(
        createdCard._id,
        patch,
        needsImageUpload ? imageFile : undefined,
      );
    }

    return createdCard;
  },

  update: async (
    id: string,
    card: Partial<WineCard>,
    imageFile?: File,
    removeImageFlag?: boolean,
  ): Promise<WineCard> => {
    const formData = new FormData();

    if (card.name !== undefined) formData.append("name", card.name);
    if (card.type !== undefined) formData.append("type", card.type);
    if (card.sweetness !== undefined)
      formData.append("sweetness", card.sweetness);
    if (card.color !== undefined) formData.append("color", card.color);
    if (card.frizzante !== undefined)
      formData.append("frizzante", String(card.frizzante));
    if (card.unfiltered !== undefined)
      formData.append("unfiltered", String(card.unfiltered));
    if (card.winery !== undefined) formData.append("winery", card.winery);
    if (card.country !== undefined) formData.append("country", card.country);
    if (card.region !== undefined) formData.append("region", card.region);
    if (card.anno !== undefined && card.anno !== null)
      formData.append("anno", String(card.anno));
    else if (card.year !== undefined && card.year !== null)
      formData.append("anno", String(card.year));
    if (card.alcohol !== undefined)
      formData.append("alcohol", String(card.alcohol));
    if (card.price !== undefined) formData.append("price", String(card.price));
    if (card.description !== undefined)
      formData.append("description", card.description);

    if (card.volume !== undefined && card.volume !== null) {
      formData.append("volume", String(card.volume));
    }

    if (removeImageFlag)
      formData.append("removeImage", String(removeImageFlag));
    if (imageFile) formData.append("img", imageFile);

    const response = await api.put(`/cards/${id}`, formData);

    if (typeof window !== "undefined") {
      hybridCache.remove(generateCacheKey("card", id));
      hybridCache.clearByType("cards");
    }

    return response.data;
  },

  delete: async (id: string): Promise<void> => {
    const response = await api.delete(`/cards/${id}`);

    if (typeof window !== "undefined") {
      hybridCache.remove(generateCacheKey("card", id));
      hybridCache.clearByType("cards");
      hybridCache.clearByType("favorites");
    }

    return response.data;
  },

  rate: async (
    id: string,
    rating: number,
    currentCards?: WineCard[],
    onOptimisticUpdate?: (newCards: WineCard[]) => void,
  ): Promise<{ averageRating: number; ratingCount: number }> => {
    let username = "";
    try {
      const userStr = localStorage.getItem("user");
      if (userStr) {
        const user = JSON.parse(userStr);
        username = user.username || user.name || "";
      }
    } catch (e) {
      console.error("Error getting user:", e);
    }

    const previousCards = currentCards ? [...currentCards] : null;

    if (currentCards && onOptimisticUpdate) {
      const optimistic = createOptimisticRatingUpdate(currentCards, id, rating);
      onOptimisticUpdate(optimistic.updatedCards);
    }

    try {
      const response = await api.patch(`/cards/${id}/rate`, {
        rating,
        username,
      });

      if (typeof window !== "undefined") {
        hybridCache.remove(generateCacheKey("card", id));
        hybridCache.clearByType("cards");
      }

      return response.data;
    } catch (error) {
      if (previousCards && onOptimisticUpdate) {
        onOptimisticUpdate(previousCards);
      }
      throw error;
    }
  },

  getComments: async (
    cardId: string,
    page: number = 1,
    limit: number = 10,
  ): Promise<CommentsResponse> => {
    const cacheKey = generateCacheKey("comments", { cardId, page, limit });

    if (typeof window !== "undefined") {
      const cached = hybridCache.get<CommentsResponse>(cacheKey);
      if (cached.data && cached.fromCache && !cached.isStale) {
        return cached.data;
      }
    }

    const response = await api.get(
      `/cards/${cardId}/comments?page=${page}&limit=${limit}`,
    );

    if (typeof window !== "undefined") {
      hybridCache.set(
        cacheKey,
        response.data,
        hybridCache.getTTLForType("commentsTTL"),
      );
    }

    return response.data;
  },

  addComment: async (cardId: string, text: string): Promise<WineCard> => {
    const response = await api.post(`/cards/${cardId}/comments`, { text });

    if (typeof window !== "undefined") {
      const commentsPrefix = `wine-cache:comments:`;
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(commentsPrefix) && key.includes(cardId)) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((key) => localStorage.removeItem(key));
      hybridCache.remove(generateCacheKey("card", cardId));
    }

    return response.data;
  },

  deleteComment: async (
    cardId: string,
    commentId: string,
  ): Promise<{ message: string; cardId: string }> => {
    const response = await api.delete(`/cards/${cardId}/comments/${commentId}`);

    if (typeof window !== "undefined") {
      const commentsPrefix = `wine-cache:comments:`;
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(commentsPrefix) && key.includes(cardId)) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((key) => localStorage.removeItem(key));
      hybridCache.remove(generateCacheKey("card", cardId));
    }

    return response.data;
  },

  getFavorites: async (filters?: FilterParams): Promise<FavoritesResponse> => {
    const cacheKey = generateCacheKey("favorites", { filters });

    if (typeof window !== "undefined") {
      const cached = hybridCache.get<FavoritesResponse>(cacheKey);
      if (cached.data && cached.fromCache && !cached.isStale) {
        return cached.data;
      }
    }

    const params = new URLSearchParams();
    if (filters?.sort) {
      params.set("sortField", filters.sort.field);
      params.set("sortDirection", filters.sort.direction);
    }

    const url = `/favorites${params.toString() ? `?${params.toString()}` : ""}`;
    const response = await api.get(url);

    if (typeof window !== "undefined") {
      hybridCache.set(
        cacheKey,
        response.data,
        hybridCache.getTTLForType("favoritesTTL"),
      );
    }

    return response.data;
  },

  toggleFavorite: async (
    cardId: string,
    currentFavorites?: WineCard[],
    onOptimisticUpdate?: (
      newFavorites: WineCard[],
      confirmedIsFavorite?: boolean,
    ) => void,
  ): Promise<{ isFavorite: boolean; cardId: string; message: string }> => {
    const previousFavorites = currentFavorites ? [...currentFavorites] : null;

    const expectedIsFavorite = currentFavorites
      ? !currentFavorites.find((c) => c._id === cardId)?.isFavorite
      : true;

    if (currentFavorites && onOptimisticUpdate) {
      const optimistic = createOptimisticFavoriteUpdate(
        currentFavorites,
        cardId,
      );
      onOptimisticUpdate(optimistic.updatedCards, expectedIsFavorite);
    }

    try {
      const response = await api.post<{
        isFavorite: boolean;
        cardId: string;
        message: string;
      }>(`/favorites/${cardId}`);
      const confirmedIsFavorite = response.data.isFavorite;

      if (typeof window !== "undefined") {
        hybridCache.clearByType("favorites");
      }

      if (currentFavorites && onOptimisticUpdate) {
        const updatedFavorites = currentFavorites.map((card) =>
          card._id === cardId
            ? { ...card, isFavorite: confirmedIsFavorite }
            : card,
        );
        onOptimisticUpdate(updatedFavorites, confirmedIsFavorite);
      }

      return response.data;
    } catch (error) {
      if (previousFavorites && onOptimisticUpdate) {
        onOptimisticUpdate(previousFavorites);
      }
      throw error;
    }
  },

  checkFavorite: async (cardId: string): Promise<{ isFavorite: boolean }> => {
    const response = await api.get(`/favorites/${cardId}`);
    return response.data;
  },

  getAllCatalogCards: async (options?: {
    maxPages?: number;
    forceRefresh?: boolean;
  }): Promise<WineCard[]> => {
    const maxPages = options?.maxPages ?? Infinity;
    const limit = 100;
    const batchSize = 4;

    const fetchPage = (pageNum: number) =>
      options?.forceRefresh
        ? fetchCardsFromServer(undefined, { page: pageNum, limit })
        : cardsAPI.getAll(undefined, { page: pageNum, limit });

    const firstPage = await fetchPage(1);
    const allCards: WineCard[] = [...firstPage.cards];
    const pagesToFetch = Math.min(Math.max(1, firstPage.totalPages), maxPages);

    for (let startPage = 2; startPage <= pagesToFetch; startPage += batchSize) {
      const endPage = Math.min(pagesToFetch, startPage + batchSize - 1);
      const batchPages = Array.from(
        { length: endPage - startPage + 1 },
        (_, index) => fetchPage(startPage + index),
      );
      const batchResults = await Promise.all(batchPages);
      batchResults.forEach((pageResult) => {
        allCards.push(...pageResult.cards);
      });
    }

    const seen = new Set<string>();
    return allCards.filter((card) => {
      if (!card._id || seen.has(card._id)) return false;
      seen.add(card._id);
      return true;
    });
  },

  getRandom: async (
    filters?: FilterParams,
    options?: {
      knownTotal?: number;
      excludeCardId?: string;
      randomFn?: () => number;
    },
  ): Promise<WineCard | null> => {
    if (!options?.randomFn) {
      try {
        const params = buildCardsQueryParams(filters, undefined, false);
        if (
          options?.excludeCardId &&
          /^[a-fA-F0-9]{24}$/.test(options.excludeCardId)
        ) {
          params.set("excludeId", options.excludeCardId);
        }
        const query = params.toString();
        const response = await api.get<WineCard>(
          query ? `/cards/random?${query}` : "/cards/random",
        );
        return response.data;
      } catch (error) {
        if (axios.isAxiosError(error)) {
          const status = error.response?.status;
          const hasActiveFilter = Boolean(
            filters &&
              Object.entries(filters).some(
                ([key, value]) =>
                  key !== "sort" && value !== undefined && value !== "",
              ),
          );
          if (status === 404 && hasActiveFilter) {
            try {
              const fallbackRes = await api.get<WineCard>("/cards/random");
              return fallbackRes.data;
            } catch {
              // Fall through to limit=1 page strategy below
            }
          } else if (status !== 404 && status !== 400 && status !== 501) {
            throw error;
          }
        } else {
          throw error;
        }
      }
    }

    const rng = options?.randomFn ?? Math.random;
    let effectiveFilters = filters;
    let total: number = options?.knownTotal ?? -1;

    if (total < 0) {
      const probe = await fetchCardsFromServer(effectiveFilters, {
        page: 1,
        limit: 1,
      });
      total = probe.total;
    }

    const hasActiveFilter = Boolean(
      effectiveFilters &&
        Object.entries(effectiveFilters).some(
          ([key, value]) =>
            key !== "sort" && value !== undefined && value !== "",
        ),
    );

    if (total <= 0 && hasActiveFilter) {
      effectiveFilters = undefined;
      const fallbackProbe = await fetchCardsFromServer(undefined, {
        page: 1,
        limit: 1,
      });
      total = fallbackProbe.total;
    }

    if (total <= 0) {
      return null;
    }

    let randomPage = Math.min(total, Math.max(1, Math.floor(rng() * total) + 1));
    let pageResult = await fetchCardsFromServer(effectiveFilters, {
      page: randomPage,
      limit: 1,
    });
    let picked = pageResult.cards[0] ?? null;

    if (picked && total > 1 && options?.excludeCardId === picked._id) {
      randomPage = (randomPage % total) + 1;
      pageResult = await fetchCardsFromServer(effectiveFilters, {
        page: randomPage,
        limit: 1,
      });
      picked = pageResult.cards[0] ?? picked;
    }

    return picked;
  },
};

function buildCardsQueryParams(
  filters?: FilterParams,
  pagination?: PaginationParams,
  includeSort: boolean = true,
): URLSearchParams {
  const params = new URLSearchParams();

  if (filters) {
    if (filters.search) params.set("search", filters.search);
    if (filters.type) params.set("type", filters.type);
    if (filters.sweetness) params.set("sweetness", filters.sweetness);
    if (filters.color) params.set("color", filters.color);
    if (filters.frizzante) params.set("frizzante", "true");
    if (filters.unfiltered) params.set("unfiltered", "true");
    if (filters.minRating)
      params.set("minRating", filters.minRating.toString());
    if (filters.minPrice) params.set("minPrice", filters.minPrice.toString());
    if (filters.maxPrice) params.set("maxPrice", filters.maxPrice.toString());
    if (filters.winery) params.set("winery", filters.winery);
    if (filters.country) params.set("country", filters.country);
    if (filters.region) params.set("region", filters.region);
    if (includeSort && filters.sort) {
      params.set("sortField", filters.sort.field);
      params.set("sortDirection", filters.sort.direction);
    }
  }

  if (pagination) {
    params.set("page", pagination.page.toString());
    params.set("limit", pagination.limit.toString());
  }

  return params;
}

async function fetchCardsInBackground(
  filters?: FilterParams,
  pagination?: PaginationParams,
  cacheKey?: string,
) {
  try {
    const result = await fetchCardsFromServer(filters, pagination);
    if (typeof window !== "undefined" && cacheKey) {
      hybridCache.set(cacheKey, result, hybridCache.getTTLForType("cardsTTL"));
    }
  } catch (error) {
    console.error("Background fetch failed:", error);
  }
}

async function fetchCardsFromServer(
  filters?: FilterParams,
  pagination?: PaginationParams,
) {
  const params = buildCardsQueryParams(filters, pagination, true);

  const response = await api.get(`/cards?${params.toString()}`);

  return {
    cards: response.data.results || [],
    total: response.data.total || 0,
    page: response.data.page || 1,
    limit: response.data.limit || 10,
    totalPages: response.data.totalPages || 1,
    hasNextPage: response.data.hasNextPage || false,
    hasPrevPage: response.data.hasPrevPage || false,
  };
}

export const cacheUtils = {
  clearAll: () => {
    if (typeof window !== "undefined") {
      hybridCache.invalidate();
    }
  },
  clearCards: () => {
    if (typeof window !== "undefined") {
      hybridCache.clearByType("cards");
    }
  },
  clearFavorites: () => {
    if (typeof window !== "undefined") {
      hybridCache.clearByType("favorites");
    }
  },
  getStats: () => {
    if (typeof window !== "undefined") {
      return hybridCache.getStats();
    }
    return { size: 0, entries: 0, version: "N/A" };
  },
  rollbackAll: () => {
    optimisticManager.rollbackAll();
  },
};

export { publicApi };
export default api;
