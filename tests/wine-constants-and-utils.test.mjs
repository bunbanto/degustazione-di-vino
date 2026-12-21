import test from "node:test";
import assert from "node:assert/strict";
import { loadModule } from "./helpers/load-ts.mjs";

const wine = loadModule("src/constants/wine.ts");
const utils = loadModule("src/lib/wineCardUtils.ts");
const flags = loadModule("src/utils/countryFlag.ts");

test("wine type, style, and color normalization handles aliases and defaults", () => {
  assert.equal(wine.normalizeWineType("  Vino "), "wine");
  assert.equal(wine.normalizeWineType("Пиво"), "beer");
  assert.equal(wine.normalizeWineType("wine.type.whiskey"), "whiskey");
  assert.equal(wine.normalizeWineType("unknown"), undefined);

  assert.equal(wine.normalizeWineStyle("Dry"), "secco");
  assert.equal(wine.normalizeWineStyle("off-dry"), "abboccato");
  assert.equal(wine.normalizeWineStyle("wine.type.dolce"), "dolce");

  assert.equal(wine.normalizeDrinkColor("червоне"), "rosso");
  assert.equal(wine.normalizeDrinkColor("White"), "bianco");
  assert.equal(wine.normalizeDrinkColor("rosé"), "rosato");
  assert.equal(wine.normalizeDrinkColor("темне"), "dark");

  assert.equal(wine.isWineDrinkType("wine"), true);
  assert.equal(wine.isWineDrinkType("secco"), true);
  assert.equal(wine.isWineDrinkType("beer"), false);

  assert.equal(wine.isBeerDrinkType("beer"), true);
  assert.equal(wine.hasDrinkColorOptions("beer"), true);
  assert.equal(wine.hasDrinkColorOptions("whiskey"), false);

  assert.deepEqual(wine.getDrinkColorOptions("beer"), ["light", "dark"]);
  assert.deepEqual(wine.getDrinkColorOptions("wine"), ["bianco", "rosso", "rosato"]);
  assert.deepEqual(wine.getDrinkColorOptions("gin"), []);

  assert.equal(wine.getDefaultColorForType("beer"), "light");
  assert.equal(wine.getDefaultColorForType("wine"), "bianco");

  assert.equal(wine.getWineTypeLabel("wine", "uk"), "Вино");
  assert.equal(wine.getWineStyleLabel("secco", "en"), "Dry");
  assert.equal(wine.getWineColorLabel("rosso", "en"), "Red");
});

test("wineCardUtils computes ratings, star normalization, volume, and permissions", () => {
  assert.equal(utils.isAdminEmail("  BUNBANTO@gmail.com "), true);
  assert.equal(utils.isAdminEmail("user@example.com"), false);
  assert.equal(utils.getUserRole({ email: "bunbanto@gmail.com" }), "admin");
  assert.equal(utils.getUserRole({ email: "user@example.com", role: "user" }), "user");
  assert.equal(utils.getUserRole({ email: "user@example.com", role: "admin" }), "admin");

  assert.equal(utils.getUserIdString("u1"), "u1");
  assert.equal(utils.getUserIdString({ _id: "u2" }), "u2");
  assert.equal(utils.getUserIdString({ id: 42 }), "42");
  assert.equal(utils.getUserIdString(null), "");

  assert.equal(
    utils.getDisplayRating({
      rating: 5,
      ratings: [
        { userId: "1", value: 8 },
        { userId: "2", value: 9 },
      ],
    }),
    8.5,
  );
  assert.equal(utils.getDisplayRating({ rating: 7.4, ratings: [] }), 7.4);
  assert.equal(utils.getDisplayRatingCount({ ratingCount: 3, ratings: [] }), 3);

  assert.equal(utils.getDisplayVolume({ volume: 750 }), "750 ml");
  assert.equal(utils.getDisplayVolume({ volume: 330.5 }), "330.50 ml");
  assert.equal(utils.getDisplayVolume({ volume: "" }), null);
  assert.equal(utils.getDisplayVolume({ volume: 0 }), null);

  assert.equal(utils.normalizeRatingForStars(-2), 0);
  assert.equal(utils.normalizeRatingForStars(15), 10);
  assert.equal(utils.normalizeRatingForStars(5.4), 5);
  assert.equal(utils.normalizeRatingForStars(5.5), 5.5);
  assert.equal(utils.normalizeRatingForStars(5.6), 6);

  const cardByOwnerId = {
    _id: "c1",
    name: "Chianti",
    type: "wine",
    color: "rosso",
    rating: 8,
    image: "",
    price: 15,
    owner: { _id: "user-1", email: "a@test.com" },
  };
  assert.equal(utils.canManageCard(cardByOwnerId, { id: "user-1", email: "other@test.com", role: "user" }), true);
  assert.equal(utils.canManageCard(cardByOwnerId, { id: "user-2", email: "A@TEST.COM", role: "user" }), true);
  assert.equal(utils.canManageCard(cardByOwnerId, { id: "user-2", email: "b@test.com", role: "user" }), false);
  assert.equal(utils.canManageCard(cardByOwnerId, { id: "user-2", email: "b@test.com", role: "admin" }), true);
});

test("countryFlag resolves localized country names and regional flags", () => {
  assert.equal(flags.getCountryFlagCode("Italy", "en"), "it");
  assert.equal(flags.getCountryFlagCode("Італія", "uk"), "it");
  assert.equal(flags.getCountryFlagCode("Francia", "it"), "fr");
  assert.equal(flags.getCountryFlagCode("Scotland", "en"), "gb-sct");
  assert.equal(flags.getCountryFlagCode("Шотландія", "uk"), "gb-sct");
  assert.equal(flags.getCountryFlagCode("Scozia", "it"), "gb-sct");
  assert.equal(flags.getCountryFlagCode("United States", "en"), "us");
  assert.equal(flags.getCountryFlagCode("USA", "uk"), "us");
  assert.equal(flags.getCountryFlagCode("Сполучені Штати", "uk"), "us");
  assert.equal(flags.getCountryFlagCode("Велика Британія", "uk"), "gb");
  assert.equal(flags.getCountryFlagCode("IT", "uk"), "it");
  assert.equal(flags.getCountryFlagCode("", "en"), null);

  assert.equal(flags.getCountryLabel("Італія", "en"), "Italy");
  assert.equal(flags.getCountryLabel("Італія", "it"), "Italia");
  assert.equal(flags.getCountryLabel("Italia", "uk"), "Італія");
  assert.equal(flags.getCountryLabel("Scotland", "uk"), "Шотландія");
  assert.equal(flags.getCountryLabel("Шотландія", "it"), "Scozia");
  assert.equal(flags.getCountryLabel("USA", "uk"), "США");
  assert.equal(flags.getCountryLabel("США", "en"), "United States of America");
  assert.equal(flags.getCountryLabel("Custom Land", "uk"), "Custom Land");

  assert.equal(flags.getCanonicalCountryName("Італія"), "Italy");
  assert.equal(flags.getCanonicalCountryName("Italia"), "Italy");
  assert.equal(flags.getCanonicalCountryName("Шотландія"), "Scotland");
  assert.equal(flags.getCanonicalCountryName("США"), "United States of America");
  assert.equal(flags.getCanonicalCountryNameByCode("fr"), "France");
  assert.equal(flags.getCanonicalCountryNameByCode("gb-sct"), "Scotland");
});
