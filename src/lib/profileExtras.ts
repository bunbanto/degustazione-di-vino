import { isCardAuthor, getUserIdString, getUserRole } from "@/lib/wineCardUtils";
import type { Comment, User, WineCard } from "@/types";

export interface ProfileExtras {
  bio?: string;
  avatar?: string;
}

export interface UserRatedCardItem {
  card: WineCard;
  userRating: number;
}

export interface UserCommentActivityItem {
  card: WineCard;
  comment: Comment;
}

const PROFILE_EXTRAS_PREFIX = "wine-profile-extras:";
const ALLOWED_AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_AVATAR_FILE_SIZE = 5 * 1024 * 1024;

export function getProfileUserId(
  user: Pick<User, "id" | "_id"> | null | undefined,
): string {
  return user?.id?.toString() || user?._id?.toString() || "";
}

export function getProfileExtras(userId: string): ProfileExtras {
  if (typeof window === "undefined" || !userId) return {};

  try {
    const raw = localStorage.getItem(`${PROFILE_EXTRAS_PREFIX}${userId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as ProfileExtras;
    return {
      bio: typeof parsed.bio === "string" ? parsed.bio : undefined,
      avatar: typeof parsed.avatar === "string" ? parsed.avatar : undefined,
    };
  } catch {
    return {};
  }
}

export function saveProfileExtras(userId: string, extras: ProfileExtras): void {
  if (typeof window === "undefined" || !userId) return;

  const cleaned: ProfileExtras = {};
  if (extras.bio && extras.bio.trim()) {
    cleaned.bio = extras.bio.trim();
  }
  if (extras.avatar && extras.avatar.trim()) {
    cleaned.avatar = extras.avatar.trim();
  }

  const key = `${PROFILE_EXTRAS_PREFIX}${userId}`;
  try {
    if (!cleaned.bio && !cleaned.avatar) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, JSON.stringify(cleaned));
    }
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function mergeUserWithProfileExtras<T extends User>(user: T): T {
  const userId = getProfileUserId(user);
  const extras = getProfileExtras(userId);

  return {
    ...user,
    bio: user.bio !== undefined ? user.bio : extras.bio,
    avatar: user.avatar !== undefined ? user.avatar : extras.avatar,
  };
}

export function buildUserFromServerProfile(
  profileData: Partial<User>,
  fallback?: Partial<User> | null,
): User {
  const email = profileData.email || fallback?.email || "";
  const name =
    profileData.name ||
    profileData.username ||
    fallback?.name ||
    fallback?.username ||
    "";
  const username =
    profileData.username ||
    profileData.name ||
    fallback?.username ||
    fallback?.name ||
    "";

  return mergeUserWithProfileExtras({
    id: profileData.id || profileData._id || fallback?.id,
    _id: profileData._id || fallback?._id,
    name,
    username,
    email,
    role: getUserRole({
      email,
      role: profileData.role || fallback?.role,
    }),
    bio: profileData.bio ?? fallback?.bio,
    avatar: profileData.avatar ?? fallback?.avatar,
    hasPassword: profileData.hasPassword ?? fallback?.hasPassword,
    createdAt: profileData.createdAt || fallback?.createdAt,
    cardCount: profileData.cardCount ?? fallback?.cardCount ?? 0,
    favoritesCount:
      profileData.favoritesCount ?? fallback?.favoritesCount ?? 0,
  });
}

export function validateAvatarFile(
  file: File,
): "invalid-type" | "too-large" | null {
  if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
    return "invalid-type";
  }
  if (file.size > MAX_AVATAR_FILE_SIZE) {
    return "too-large";
  }
  return null;
}

export async function resizeAvatarImage(
  file: File,
  maxSize: number = 256,
): Promise<string> {
  if (typeof window === "undefined") {
    throw new Error("Avatar resizing is only supported in the browser");
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Could not read avatar file"));
      }
    };
    reader.onerror = () => reject(new Error("Could not read avatar file"));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not decode avatar image"));
    image.src = dataUrl;
  });

  const side = Math.min(img.width, img.height);
  const sx = Math.max(0, Math.floor((img.width - side) / 2));
  const sy = Math.max(0, Math.floor((img.height - side) / 2));
  const targetSize = Math.min(maxSize, Math.max(1, side));

  const canvas = document.createElement("canvas");
  canvas.width = targetSize;
  canvas.height = targetSize;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return dataUrl;
  }

  ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSize, targetSize);

  const webp = canvas.toDataURL("image/webp", 0.85);
  if (webp.startsWith("data:image/webp")) {
    return webp;
  }
  return canvas.toDataURL("image/jpeg", 0.85);
}

export function getUserCreatedCards(
  cards: WineCard[],
  user: Pick<User, "id" | "_id" | "email"> | null,
): WineCard[] {
  if (!user) return [];
  const currentUserId = getProfileUserId(user) || null;
  const currentUserEmail = user.email ?? null;

  return cards.filter((card) =>
    isCardAuthor(card, currentUserId, currentUserEmail),
  );
}

export function getUserRatedCards(
  cards: WineCard[],
  userId: string | null,
): UserRatedCardItem[] {
  if (!userId) return [];

  const rated: UserRatedCardItem[] = [];
  for (const card of cards) {
    if (!Array.isArray(card.ratings)) continue;
    const match = card.ratings.find(
      (rating) => getUserIdString(rating.userId) === userId,
    );
    if (match) {
      rated.push({ card, userRating: match.value });
    }
  }

  return rated;
}

export function getUserComments(
  cards: WineCard[],
  userId: string | null,
): UserCommentActivityItem[] {
  if (!userId) return [];

  const items: UserCommentActivityItem[] = [];
  for (const card of cards) {
    if (!Array.isArray(card.comments)) continue;
    for (const comment of card.comments) {
      if (getUserIdString(comment.userId) === userId) {
        items.push({ card, comment });
      }
    }
  }

  items.sort((a, b) => {
    const timeA = a.comment.createdAt
      ? new Date(a.comment.createdAt).getTime()
      : 0;
    const timeB = b.comment.createdAt
      ? new Date(b.comment.createdAt).getTime()
      : 0;
    return timeB - timeA;
  });

  return items;
}
