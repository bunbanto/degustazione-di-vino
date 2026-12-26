export const PAGE_SIZE_OPTIONS = [6, 12, 24] as const;

export type PageSizeOption = (typeof PAGE_SIZE_OPTIONS)[number];

export const DEFAULT_PAGE_SIZE: PageSizeOption = 6;

export interface PaginatedResult<T> {
  items: T[];
  currentPage: number;
  totalPages: number;
  totalItems: number;
  from: number;
  to: number;
}

export function normalizePageSize(
  value: string | number | null | undefined,
): PageSizeOption {
  const parsed = typeof value === "string" ? Number.parseInt(value, 10) : value;
  if (
    typeof parsed === "number" &&
    (PAGE_SIZE_OPTIONS as readonly number[]).includes(parsed)
  ) {
    return parsed as PageSizeOption;
  }
  return DEFAULT_PAGE_SIZE;
}

export function paginateItems<T>(
  items: readonly T[],
  requestedPage: number,
  pageSize: PageSizeOption = DEFAULT_PAGE_SIZE,
): PaginatedResult<T> {
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.min(
    totalPages,
    Math.max(1, Number.isFinite(requestedPage) ? Math.floor(requestedPage) : 1),
  );

  if (totalItems === 0) {
    return {
      items: [],
      currentPage: 1,
      totalPages: 1,
      totalItems: 0,
      from: 0,
      to: 0,
    };
  }

  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(totalItems, startIndex + pageSize);

  return {
    items: items.slice(startIndex, endIndex),
    currentPage,
    totalPages,
    totalItems,
    from: startIndex + 1,
    to: endIndex,
  };
}
