"use client";

import { FilterParams } from "@/types";
import CountrySelect from "@/components/CountrySelect";
import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import {
  WINE_SWEETNESS,
  WINE_TYPES,
  getDrinkColorOptions,
  getWineTypeLabel,
  getWineColorLabel,
  getWineStyleLabel,
  isBeerDrinkType,
  isWineDrinkType,
  hasDrinkColorOptions,
} from "@/constants/wine";
import { t } from "@/i18n/i18n";
import { getLangFromPath } from "@/i18n/routeUtils";

interface FilterPanelProps {
  filters: FilterParams;
  onFilterChange: (filters: FilterParams) => void;
}

export default function FilterPanel({
  filters,
  onFilterChange,
}: FilterPanelProps) {
  const pathname = usePathname();
  const lang = getLangFromPath(pathname);
  const [localFilters, setLocalFilters] = useState<FilterParams>(filters);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const showWineFilters = isWineDrinkType(localFilters.type);
  const showBeerFilters = isBeerDrinkType(localFilters.type);
  const showColorFilters = hasDrinkColorOptions(localFilters.type);
  const colorOptions = getDrinkColorOptions(localFilters.type);
  const activeFilterCount = Object.entries(filters).filter(
    ([key, value]) => key !== "sort" && value !== undefined && value !== "",
  ).length;

  const sanitizeFiltersForType = (nextFilters: FilterParams): FilterParams => {
    if (isWineDrinkType(nextFilters.type)) {
      const { unfiltered, color, ...sanitizedFilters } = nextFilters;
      void unfiltered;
      return {
        ...sanitizedFilters,
        ...(color && getDrinkColorOptions(nextFilters.type).includes(color)
          ? { color }
          : {}),
      };
    }

    if (isBeerDrinkType(nextFilters.type)) {
      const { frizzante, sweetness, color, ...sanitizedFilters } = nextFilters;
      void frizzante;
      void sweetness;
      return {
        ...sanitizedFilters,
        ...(color && getDrinkColorOptions(nextFilters.type).includes(color)
          ? { color }
          : {}),
      };
    }

    const { color, frizzante, sweetness, unfiltered, ...sanitizedFilters } =
      nextFilters;
    void color;
    void frizzante;
    void sweetness;
    void unfiltered;
    return sanitizedFilters;
  };

  useEffect(() => {
    setLocalFilters(sanitizeFiltersForType(filters));
  }, [filters]);

  const handleChange = (
    key: keyof FilterParams,
    value: string | number | boolean | undefined,
  ) => {
    const newFilters = sanitizeFiltersForType({
      ...localFilters,
      [key]: value === "" || value === false ? undefined : value,
    });

    setLocalFilters(
      Object.fromEntries(
        Object.entries(newFilters).filter(([, currentValue]) => currentValue !== undefined),
      ) as FilterParams,
    );
  };

  const applyFilters = () => {
    const sanitizedFilters = sanitizeFiltersForType(localFilters);
    setLocalFilters(
      Object.fromEntries(
        Object.entries(sanitizedFilters).filter(
          ([, currentValue]) => currentValue !== undefined,
        ),
      ) as FilterParams,
    );
    onFilterChange(sanitizedFilters);
    setIsMobileOpen(false);
  };

  const clearFilters = () => {
    const clearedFilters: FilterParams = {};
    setLocalFilters(clearedFilters);
    onFilterChange(clearedFilters);
    setIsMobileOpen(false);
  };

  return (
    <div className="liquid-glass-heavy fluid-rounded-2xl p-4 sm:p-6 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:overscroll-contain">
      {/* Header with glass effect */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setIsMobileOpen((prev) => !prev)}
          aria-expanded={isMobileOpen}
          className="flex items-center gap-2 text-lg sm:text-xl font-bold text-rose-900 dark:text-rose-300 lg:cursor-default"
        >
          <svg
            className="w-5 h-5 shrink-0"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
            />
          </svg>
          <span>{t(lang, "filter.title")}</span>
          {activeFilterCount > 0 && (
            <span className="inline-flex items-center justify-center rounded-full bg-rose-600 px-2 py-0.5 text-xs font-semibold text-white">
              {activeFilterCount}
            </span>
          )}
          <svg
            className={`w-4 h-4 transition-transform lg:hidden ${
              isMobileOpen ? "rotate-180" : ""
            }`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 9l-7 7-7-7"
            />
          </svg>
        </button>
        <div className="flex items-center gap-3">
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-sm text-rose-600 dark:text-rose-400 hover:text-rose-800 dark:hover:text-rose-300 underline transition-colors"
            >
              {t(lang, "filter.clear")}
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsMobileOpen((prev) => !prev)}
            className="lg:hidden px-3 py-1 rounded-xl liquid-glass text-xs font-semibold text-rose-700 dark:text-rose-300"
          >
            {isMobileOpen ? t(lang, "filter.hide") : t(lang, "filter.show")}
          </button>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          applyFilters();
        }}
        className={isMobileOpen ? "block mt-5" : "hidden lg:block lg:mt-6"}
      >
      {/* Search with liquid input */}
      <div className="mb-6">
        <label
          htmlFor="filter-search"
          className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
        >
          {t(lang, "filter.search")}
        </label>
        <div className="relative">
          <input
            id="filter-search"
            name="search"
            type="text"
            placeholder={t(lang, "filter.search.placeholder")}
            value={localFilters.search || ""}
            onChange={(e) => handleChange("search", e.target.value)}
            className="liquid-input"
          />
        </div>
      </div>

      {/* Country filter */}
      <div className="mb-6">
        <label
          htmlFor="filter-country"
          className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
        >
          {t(lang, "form.country")}
        </label>
        <CountrySelect
          inputId="filter-country"
          name="country"
          value={localFilters.country || ""}
          lang={lang}
          onChange={(country) => handleChange("country", country)}
        />
      </div>

      {/* Wine Type with liquid select */}
      <div className="mb-6">
        <label
          htmlFor="wine-type-filter"
          className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
        >
          {t(lang, "filter.type")}
        </label>
        <select
          id="wine-type-filter"
          name="type"
          value={localFilters.type || ""}
          onChange={(e) => handleChange("type", e.target.value)}
          className="liquid-select"
        >
          <option value="">{t(lang, "filter.type.all")}</option>
          {WINE_TYPES.map((type) => (
            <option key={type} value={type}>
              {getWineTypeLabel(type, lang)}
            </option>
          ))}
        </select>
      </div>

      {showColorFilters && (
        <>
          {/* Drink Color with liquid select */}
          <div className="mb-6">
            <label
              htmlFor="wine-color-filter"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
            >
              {t(lang, "filter.color")}
            </label>
            <select
              id="wine-color-filter"
              name="color"
              value={localFilters.color || ""}
              onChange={(e) => handleChange("color", e.target.value)}
              className="liquid-select"
            >
              <option value="">{t(lang, "filter.color.all")}</option>
              {colorOptions.map((color) => (
                <option key={color} value={color}>
                  {getWineColorLabel(color, lang)}
                </option>
              ))}
            </select>
          </div>

          {showWineFilters && (
            <>
              <div className="mb-6">
                <label
                  htmlFor="wine-sweetness-filter"
                  className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                >
                  {t(lang, "filter.sweetness")}
                </label>
                <select
                  id="wine-sweetness-filter"
                  name="sweetness"
                  value={localFilters.sweetness || ""}
                  onChange={(e) => handleChange("sweetness", e.target.value)}
                  className="liquid-select"
                >
                  <option value="">{t(lang, "filter.sweetness.all")}</option>
                  {WINE_SWEETNESS.map((sweetness) => (
                    <option key={sweetness} value={sweetness}>
                      {getWineStyleLabel(sweetness, lang)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mb-6">
                <label
                  htmlFor="filter-frizzante"
                  className="flex items-center gap-3 cursor-pointer group"
                >
                  <div className="relative">
                    <input
                      id="filter-frizzante"
                      name="frizzante"
                      type="checkbox"
                      checked={localFilters.frizzante === true}
                      onChange={(e) =>
                        handleChange(
                          "frizzante",
                          e.target.checked ? true : undefined,
                        )
                      }
                      className="sr-only peer"
                    />
                    <div className="w-10 h-6 liquid-glass rounded-full peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-rose-300 dark:peer-focus:ring-rose-900 cursor-pointer transition-all"></div>
                    <div className="absolute top-0.5 left-0.5 w-5 h-5 bg-white dark:bg-gray-200 rounded-full shadow-md transition-all peer-checked:translate-x-4 peer-checked:bg-rose-500"></div>
                  </div>
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300 group-hover:text-amber-700 dark:group-hover:text-amber-500 transition-colors">
                    Frizzante
                  </span>
                </label>
              </div>
            </>
          )}

          {showBeerFilters && (
            <div className="mb-6">
              <label
                htmlFor="filter-unfiltered"
                className="flex items-center gap-3 cursor-pointer group"
              >
                <div className="relative">
                  <input
                    id="filter-unfiltered"
                    name="unfiltered"
                    type="checkbox"
                    checked={localFilters.unfiltered === true}
                    onChange={(e) =>
                      handleChange(
                        "unfiltered",
                        e.target.checked ? true : undefined,
                      )
                    }
                    className="sr-only peer"
                  />
                  <div className="w-10 h-6 liquid-glass rounded-full peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-rose-300 dark:peer-focus:ring-rose-900 cursor-pointer transition-all"></div>
                  <div className="absolute top-0.5 left-0.5 w-5 h-5 bg-white dark:bg-gray-200 rounded-full shadow-md transition-all peer-checked:translate-x-4 peer-checked:bg-amber-600"></div>
                </div>
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300 group-hover:text-amber-700 dark:group-hover:text-amber-500 transition-colors">
                  {t(lang, "filter.unfiltered")}
                </span>
              </label>
            </div>
          )}
        </>
      )}

      {/* Price Range */}
      <div className="mb-6">
        <label
          htmlFor="filter-min-price"
          className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
        >
          {t(lang, "filter.price")}
        </label>
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="flex-1 min-w-0">
            <input
              id="filter-min-price"
              name="minPrice"
              type="number"
              min="0"
              aria-label={`${t(lang, "filter.price")} — ${t(lang, "filter.price.from")}`}
              placeholder={t(lang, "filter.price.from")}
              value={localFilters.minPrice || ""}
              onChange={(e) =>
                handleChange(
                  "minPrice",
                  e.target.value ? Number(e.target.value) : undefined,
                )
              }
              className="liquid-input w-full"
            />
          </div>
          <span className="text-gray-400 shrink-0">—</span>
          <div className="flex-1 min-w-0">
            <input
              id="filter-max-price"
              name="maxPrice"
              type="number"
              min="0"
              aria-label={`${t(lang, "filter.price")} — ${t(lang, "filter.price.to")}`}
              placeholder={t(lang, "filter.price.to")}
              value={localFilters.maxPrice || ""}
              onChange={(e) =>
                handleChange(
                  "maxPrice",
                  e.target.value ? Number(e.target.value) : undefined,
                )
              }
              className="liquid-input w-full"
            />
          </div>
        </div>
      </div>

      {/* Minimum Rating with liquid slider */}
      <div className="mb-6">
        <label
          htmlFor="filter-min-rating"
          className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3"
        >
          {t(lang, "filter.minRating")}
        </label>
        <div className="flex items-center gap-3 sm:gap-4">
          <input
            id="filter-min-rating"
            name="minRating"
            type="range"
            min="0"
            max="10"
            step="0.1"
            value={localFilters.minRating || 0}
            onChange={(e) =>
              handleChange("minRating", parseFloat(e.target.value))
            }
            className="min-w-0 flex-1 accent-rose-600 dark:accent-rose-500 h-2 rounded-full appearance-none cursor-pointer"
            style={{
              background: `linear-gradient(to right, #df4b51 0%, #df4b51 ${(localFilters.minRating || 0) * 10}%, rgba(148, 163, 184, 0.3) ${(localFilters.minRating || 0) * 10}%, rgba(148, 163, 184, 0.3) 100%)`,
            }}
          />
          <span className="liquid-glass px-3 py-1.5 rounded-xl text-rose-700 dark:text-rose-400 font-bold min-w-[3ch] text-center">
            {localFilters.minRating || 0}
          </span>
        </div>
      </div>

      {/* Apply Button with liquid wine gradient */}
      <button
        type="submit"
        className="w-full py-3.5 liquid-btn-wine rounded-2xl font-semibold hover:shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 flex items-center justify-center gap-2"
      >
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
            d="M5 13l4 4L19 7"
          />
        </svg>
        {t(lang, "filter.apply")}
      </button>
      </form>
    </div>
  );
}
