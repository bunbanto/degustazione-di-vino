import test from "node:test";
import assert from "node:assert/strict";
import { loadModule } from "./helpers/load-ts.mjs";

function createMockStorage() {
  const map = new Map();
  return {
    get length() {
      return map.size;
    },
    key(index) {
      return Array.from(map.keys())[index] ?? null;
    },
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
    clear() {
      map.clear();
    },
  };
}

test("pagination constants normalize valid and invalid page sizes and slice pages safely", () => {
  const pagination = loadModule("src/constants/pagination.ts");
  assert.deepEqual(pagination.PAGE_SIZE_OPTIONS, [6, 12, 24]);
  assert.equal(pagination.DEFAULT_PAGE_SIZE, 6);
  assert.equal(pagination.normalizePageSize("12"), 12);
  assert.equal(pagination.normalizePageSize(24), 24);
  assert.equal(pagination.normalizePageSize("99"), 6);
  assert.equal(pagination.normalizePageSize(null), 6);
  assert.equal(pagination.normalizePageSize(undefined), 6);

  const items = Array.from({ length: 14 }, (_, idx) => `item-${idx + 1}`);
  const page1 = pagination.paginateItems(items, 1, 6);
  assert.equal(page1.currentPage, 1);
  assert.equal(page1.totalPages, 3);
  assert.equal(page1.totalItems, 14);
  assert.equal(page1.from, 1);
  assert.equal(page1.to, 6);
  assert.deepEqual(page1.items, [
    "item-1",
    "item-2",
    "item-3",
    "item-4",
    "item-5",
    "item-6",
  ]);

  // Clamps out-of-range page down to totalPages
  const clampedPage = pagination.paginateItems(items, 99, 6);
  assert.equal(clampedPage.currentPage, 3);
  assert.equal(clampedPage.from, 13);
  assert.equal(clampedPage.to, 14);
  assert.deepEqual(clampedPage.items, ["item-13", "item-14"]);

  const emptyPage = pagination.paginateItems([], 2, 12);
  assert.equal(emptyPage.currentPage, 1);
  assert.equal(emptyPage.totalPages, 1);
  assert.equal(emptyPage.totalItems, 0);
  assert.equal(emptyPage.from, 0);
  assert.equal(emptyPage.to, 0);
  assert.deepEqual(emptyPage.items, []);
});

test("cardSeo builds valid Product JSON-LD and escapes script tags", () => {
  const cardSeo = loadModule("src/lib/cardSeo.ts");

  const cardWithRating = {
    _id: "card-1",
    name: "Barolo DOCG <Reserve>",
    type: "wine",
    color: "rosso",
    winery: "Marchesi di Barolo",
    country: "Italy",
    region: "Piedmont",
    anno: 2019,
    alcohol: 14,
    volume: 750,
    price: 45.5,
    rating: 8.7,
    ratings: [
      { userId: "u1", value: 9 },
      { userId: "u2", value: 8.4 },
    ],
    img: "https://res.cloudinary.com/demo/image/upload/barolo.png",
    description: "Structured red wine </script><script>alert(1)</script>",
  };

  const jsonLd = cardSeo.buildCardProductJsonLd(
    cardWithRating,
    "en",
    "/en/cards/card-1",
  );

  assert.equal(jsonLd["@context"], "https://schema.org");
  assert.equal(jsonLd["@type"], "Product");
  assert.equal(jsonLd.name, "Barolo DOCG <Reserve>");
  assert.equal(jsonLd.brand.name, "Marchesi di Barolo");
  assert.equal(jsonLd.offers.priceCurrency, "EUR");
  assert.equal(jsonLd.offers.price, "45.50");
  assert.deepEqual(jsonLd.aggregateRating, {
    "@type": "AggregateRating",
    ratingValue: 8.7,
    bestRating: 10,
    worstRating: 0,
    ratingCount: 2,
  });

  const serialized = cardSeo.serializeJsonLd(jsonLd);
  assert.ok(!serialized.includes("<"));
  assert.ok(serialized.includes("\\u003c/script>"));

  const unratedCard = {
    _id: "card-2",
    name: "New Sample",
    type: "beer",
    color: "light",
    price: 0,
    rating: 0,
    ratings: [],
    image: "/opengraph-image",
  };
  const unratedJsonLd = cardSeo.buildCardProductJsonLd(
    unratedCard,
    "uk",
    "/uk/cards/card-2",
  );
  assert.equal(unratedJsonLd.aggregateRating, undefined);
  assert.equal(unratedJsonLd.offers, undefined);
});

test("profileExtras stores bio/avatar and extracts user drinks, ratings, and comments", () => {
  const storage = createMockStorage();
  globalThis.window = { dispatchEvent() {} };
  globalThis.localStorage = storage;

  try {
    const profileExtras = loadModule("src/lib/profileExtras.ts");

    profileExtras.saveProfileExtras("u1", {
      bio: "  Barolo enthusiast  ",
      avatar: "data:image/webp;base64,AAA",
    });

    const merged = profileExtras.mergeUserWithProfileExtras({
      _id: "u1",
      name: "Yurii",
      email: "yurii@example.com",
      role: "user",
    });
    assert.equal(merged.bio, "Barolo enthusiast");
    assert.equal(merged.avatar, "data:image/webp;base64,AAA");

    const cards = [
      {
        _id: "c1",
        name: "Wine 1",
        type: "wine",
        color: "rosso",
        price: 15,
        rating: 8.5,
        owner: { _id: "u1", email: "yurii@example.com", name: "Yurii" },
        ratings: [
          { userId: "u1", value: 9 },
          { userId: "u2", value: 8 },
        ],
        comments: [
          {
            _id: "cm1",
            userId: "u1",
            text: "Older comment",
            createdAt: "2026-01-01T10:00:00.000Z",
          },
          {
            _id: "cm2",
            userId: "u2",
            text: "Someone else",
            createdAt: "2026-02-01T10:00:00.000Z",
          },
        ],
        image: "",
      },
      {
        _id: "c2",
        name: "Wine 2",
        type: "wine",
        color: "bianco",
        price: 12,
        rating: 7.5,
        owner: { _id: "u2", email: "other@example.com", name: "Other" },
        ratings: [{ userId: { _id: "u1", name: "Yurii" }, value: 7.5 }],
        comments: [
          {
            _id: "cm3",
            userId: { _id: "u1", name: "Yurii" },
            text: "Newer comment",
            createdAt: "2026-03-01T10:00:00.000Z",
          },
        ],
        image: "",
      },
    ];

    const created = profileExtras.getUserCreatedCards(cards, merged);
    assert.deepEqual(
      created.map((c) => c._id),
      ["c1"],
    );

    const rated = profileExtras.getUserRatedCards(cards, "u1");
    assert.deepEqual(
      rated.map((r) => [r.card._id, r.userRating]),
      [
        ["c1", 9],
        ["c2", 7.5],
      ],
    );

    const comments = profileExtras.getUserComments(cards, "u1");
    assert.deepEqual(
      comments.map((c) => c.comment._id),
      ["cm3", "cm1"],
    );

    assert.equal(
      profileExtras.validateAvatarFile({ type: "image/gif", size: 100 }),
      "invalid-type",
    );
    assert.equal(
      profileExtras.validateAvatarFile({
        type: "image/png",
        size: 6 * 1024 * 1024,
      }),
      "too-large",
    );
    assert.equal(
      profileExtras.validateAvatarFile({ type: "image/webp", size: 2048 }),
      null,
    );
  } finally {
    delete globalThis.window;
    delete globalThis.localStorage;
  }
});

test("cardsAPI.getRandom picks from full catalog and authAPI.updateProfile handles 404 fallback", async () => {
  const storage = createMockStorage();
  globalThis.window = { dispatchEvent() {} };
  globalThis.localStorage = storage;

  const apiMod = loadModule("src/services/api.ts");
  const { useUserStore } = loadModule("src/store/userStore.ts");
  const originalGet = apiMod.default.get;
  const originalPut = apiMod.default.put;

  try {
    const requestedUrls = [];
    apiMod.default.get = async (url) => {
      requestedUrls.push(url);
      if (url.includes("type=gin")) {
        return {
          data: {
            results: [],
            total: 0,
            page: 1,
            limit: 1,
            totalPages: 0,
            hasNextPage: false,
            hasPrevPage: false,
          },
        };
      }
      if (url.includes("page=1&limit=1")) {
        return {
          data: {
            results: [{ _id: "card-1", name: "Card 1" }],
            total: 59,
            page: 1,
            limit: 1,
            totalPages: 59,
            hasNextPage: true,
            hasPrevPage: false,
          },
        };
      }
      if (url.includes("page=30&limit=1")) {
        return {
          data: {
            results: [{ _id: "card-30", name: "Card 30" }],
            total: 59,
            page: 30,
            limit: 1,
            totalPages: 59,
            hasNextPage: true,
            hasPrevPage: true,
          },
        };
      }
      return { data: { results: [], total: 0, page: 1, limit: 1, totalPages: 1 } };
    };

    const picked = await apiMod.cardsAPI.getRandom(
      { type: "gin" },
      { randomFn: () => 0.5 },
    );
    assert.equal(picked._id, "card-30");
    assert.ok(requestedUrls.some((u) => u.includes("page=30&limit=1")));

    // Verify primary /cards/random endpoint path and filtered 404 fallback
    apiMod.default.get = async (url) => {
      if (url === "/cards/random?type=gin") {
        const err = new Error("Not found");
        err.isAxiosError = true;
        err.response = { status: 404, data: { message: "No matching cards found" } };
        throw err;
      }
      if (url === "/cards/random") {
        return { data: { _id: "random-direct", name: "Random Direct" } };
      }
      return { data: { results: [], total: 0 } };
    };
    const directPicked = await apiMod.cardsAPI.getRandom({ type: "gin" });
    assert.equal(directPicked._id, "random-direct");

    useUserStore.getState().setCurrentUser({
      _id: "u1",
      name: "Yurii",
      email: "yurii@example.com",
      role: "user",
    });

    apiMod.default.put = async () => {
      const err = new Error("Not found");
      err.isAxiosError = true;
      err.response = { status: 404, data: { message: "Page Not found" } };
      throw err;
    };

    const result = await apiMod.authAPI.updateProfile({
      name: "Yurii",
      email: "yurii@example.com",
      bio: "Loves Piedmont",
      avatar: "data:image/webp;base64,BBB",
    });
    assert.equal(result.savedToServer, false);
    assert.equal(result.serverEndpointMissing, true);
    assert.equal(result.user.bio, "Loves Piedmont");
    assert.equal(result.user.avatar, "data:image/webp;base64,BBB");

    // Verify getAllCatalogCards fetches all pages beyond 10 without truncation
    apiMod.default.get = async (url) => {
      const parsed = new URL(`https://example.com${url.startsWith("/") ? "" : "/"}${url}`);
      const pageNum = Number(parsed.searchParams.get("page") || "1");
      return {
        data: {
          results: [{ _id: `card-page-${pageNum}`, name: `Card ${pageNum}` }],
          total: 12,
          page: pageNum,
          limit: 100,
          totalPages: 12,
          hasNextPage: pageNum < 12,
          hasPrevPage: pageNum > 1,
        },
      };
    };

    const allCards = await apiMod.cardsAPI.getAllCatalogCards({
      forceRefresh: true,
    });
    assert.equal(allCards.length, 12);
    assert.equal(allCards[11]._id, "card-page-12");
  } finally {
    apiMod.default.get = originalGet;
    apiMod.default.put = originalPut;
    delete globalThis.window;
    delete globalThis.localStorage;
  }
});
