import countries from "i18n-iso-countries";
import en from "i18n-iso-countries/langs/en.json";
import it from "i18n-iso-countries/langs/it.json";
import uk from "i18n-iso-countries/langs/uk.json";
import type { Lang } from "@/i18n/i18n";

countries.registerLocale(en);
countries.registerLocale(it);
countries.registerLocale(uk);

const countryNameLocales: Lang[] = ["uk", "en", "it"];

const regionalFlags: Record<string, string> = {
  scotland: "gb-sct",
  "шотландія": "gb-sct",
  scozia: "gb-sct",
};

const regionalLabels: Record<Lang, string> = {
  uk: "Шотландія",
  en: "Scotland",
  it: "Scozia",
};

const countryAliases: Record<string, string> = {
  "сполучені штати": "us",
  "сполучені штати америки": "us",
  "stati uniti": "us",
  "велика британія": "gb",
  england: "gb",
};

export function getCountryFlagCode(country: string, lang: Lang): string | null {
  const name = country.trim();
  if (!name) return null;

  const lower = name.toLocaleLowerCase();
  const regionalFlag = regionalFlags[lower];
  if (regionalFlag) return regionalFlag;

  const aliasCode = countryAliases[lower];
  if (aliasCode) return aliasCode;

  for (const locale of [lang, ...countryNameLocales]) {
    const code = countries.getAlpha2Code(name, locale);
    if (code) return code.toLowerCase();
  }

  const upper = name.toUpperCase();
  if (upper.length === 2 && countries.isValid(upper)) {
    return upper.toLowerCase();
  }

  return null;
}

export function getCountryLabelByCode(code: string, lang: Lang): string | null {
  const normalized = code.trim().toLowerCase();
  if (!normalized) return null;
  if (normalized === "gb-sct") return regionalLabels[lang];

  return (
    countries.getName(normalized.toUpperCase(), lang, { select: "official" }) ||
    countries.getName(normalized.toUpperCase(), lang) ||
    null
  );
}

export function getCountryLabel(country: string, lang: Lang): string {
  const trimmed = country.trim();
  if (!trimmed) return "";

  const code = getCountryFlagCode(trimmed, lang);
  if (!code) return trimmed;

  return getCountryLabelByCode(code, lang) || trimmed;
}

export function getCanonicalCountryNameByCode(code: string): string | null {
  return getCountryLabelByCode(code, "en");
}

export function getCanonicalCountryName(country: string): string {
  return getCountryLabel(country, "en");
}
