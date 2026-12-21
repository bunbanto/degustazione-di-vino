import test from "node:test";
import assert from "node:assert/strict";
import { loadModule } from "./helpers/load-ts.mjs";

const i18n = loadModule("src/i18n/i18n.ts");
const routeUtils = loadModule("src/i18n/routeUtils.ts");

test("all locales have identical non-empty translation keys", () => {
  const langs = ["uk", "en", "it"];
  const ukKeys = Object.keys(i18n.messages.uk).sort();

  for (const lang of langs) {
    const keys = Object.keys(i18n.messages[lang]).sort();
    assert.deepEqual(
      keys,
      ukKeys,
      `Translation keys mismatch between uk and ${lang}`,
    );

    for (const key of keys) {
      const value = i18n.messages[lang][key];
      assert.equal(typeof value, "string", `${lang}.${key} should be a string`);
      assert.ok(value.trim().length > 0, `${lang}.${key} should not be empty`);
    }
  }
});

test("t and tf translate and interpolate placeholders", () => {
  assert.equal(i18n.t("en", "nav.catalog"), "Catalog");
  assert.equal(i18n.t("uk", "nav.catalog"), "Каталог");
  assert.equal(i18n.t("it", "nav.catalog"), "Catalogo");
  assert.equal(i18n.t("en", "missing.key"), "missing.key");

  assert.equal(
    i18n.tf("en", "pagination.currentPageLabel", { page: 3 }),
    "Page 3, current",
  );
  assert.equal(
    i18n.tf("uk", "comments.page", { page: 2, total: 5 }),
    "Сторінка 2 з 5",
  );
});

test("tfPlural picks singular and plural forms per locale", () => {
  assert.equal(i18n.tfPlural("en", "cards.count", 1), "1 drink");
  assert.equal(i18n.tfPlural("en", "cards.count", 0), "0 drinks");
  assert.equal(i18n.tfPlural("en", "cards.count", 5), "5 drinks");

  assert.equal(i18n.tfPlural("it", "cards.count", 1), "1 bevanda");
  assert.equal(i18n.tfPlural("it", "cards.count", 4), "4 bevande");

  assert.equal(i18n.tfPlural("uk", "cards.count", 1), "1 пропозиція");
  assert.equal(i18n.tfPlural("uk", "cards.count", 2), "2 пропозиції");
  assert.equal(i18n.tfPlural("uk", "cards.count", 5), "5 пропозицій");
  assert.equal(i18n.tfPlural("uk", "cards.count", 21), "21 пропозиція");

  assert.equal(i18n.tfPlural("en", "common.ratingsCount", 1), "(1 rating)");
  assert.equal(i18n.tfPlural("en", "common.ratingsCount", 3), "(3 ratings)");
  assert.equal(i18n.tfPlural("it", "common.ratingsCount", 1), "(1 valutazione)");
  assert.equal(i18n.tfPlural("it", "common.ratingsCount", 3), "(3 valutazioni)");
  assert.equal(i18n.tfPlural("uk", "common.ratingsCount", 1), "(1 оцінка)");
  assert.equal(i18n.tfPlural("uk", "common.ratingsCount", 2), "(2 оцінки)");
  assert.equal(i18n.tfPlural("uk", "common.ratingsCount", 5), "(5 оцінок)");
});

test("locale segment and path helpers resolve correctly", () => {
  assert.equal(i18n.getLangFromSegment("UK"), "uk");
  assert.equal(i18n.getLangFromSegment("it"), "it");
  assert.equal(i18n.getLangFromSegment("fr"), i18n.DEFAULT_LANG);
  assert.equal(i18n.getLangFromSegment(undefined), i18n.DEFAULT_LANG);

  assert.equal(i18n.getLocaleFromLang("uk"), "uk_UA");
  assert.equal(i18n.getLocaleFromLang("en"), "en_US");
  assert.equal(i18n.getLocaleFromLang("it"), "it_IT");

  assert.equal(routeUtils.isLangSegment("uk"), true);
  assert.equal(routeUtils.isLangSegment("de"), false);

  assert.equal(routeUtils.getLangFromPath("/it/cards/123"), "it");
  assert.equal(routeUtils.getLangFromPath("/cards"), i18n.DEFAULT_LANG);

  assert.equal(routeUtils.withLang("/", "uk"), "/uk");
  assert.equal(routeUtils.withLang("/cards", "it"), "/it/cards");
  assert.equal(routeUtils.withLang("cards", "en"), "/en/cards");
  assert.equal(routeUtils.withLang("/uk/cards/42", "en"), "/en/cards/42");
  assert.equal(routeUtils.withLang("/uk", "it"), "/it");
});
