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
