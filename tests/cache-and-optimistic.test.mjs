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

test("HybridCache supports TTL, stale-while-revalidate, clearByType, and size eviction", () => {
  const storage = createMockStorage();
  globalThis.window = {};
  globalThis.localStorage = storage;

  try {
    const cacheMod = loadModule("src/lib/cache.ts");
    const HybridCache = cacheMod.default;
    const cache = new HybridCache({ defaultTTL: 1000, maxCacheSize: 500 });

    cache.set("wine-cache:cards:1", { items: ["Barolo"] }, 1000);
    const fresh = cache.get("wine-cache:cards:1");
    assert.equal(fresh.fromCache, true);
    assert.equal(fresh.isStale, false);
    assert.equal(fresh.needsRevalidate, false);
    assert.deepEqual(fresh.data, { items: ["Barolo"] });

    // Force half-TTL age -> needsRevalidate = true, isStale = false
    const raw = JSON.parse(storage.getItem("wine-cache:cards:1"));
    raw.timestamp = Date.now() - 600;
    storage.setItem("wine-cache:cards:1", JSON.stringify(raw));
    const revalidating = cache.get("wine-cache:cards:1");
    assert.equal(revalidating.isStale, false);
    assert.equal(revalidating.needsRevalidate, true);

    // Force past TTL -> isStale = true
    raw.timestamp = Date.now() - 1200;
    storage.setItem("wine-cache:cards:1", JSON.stringify(raw));
    const stale = cache.get("wine-cache:cards:1");
    assert.equal(stale.isStale, true);
    assert.equal(stale.needsRevalidate, true);

    // Version mismatch invalidates entry
    raw.version = "0.0.1";
    storage.setItem("wine-cache:cards:1", JSON.stringify(raw));
    const invalidVersion = cache.get("wine-cache:cards:1");
    assert.equal(invalidVersion.fromCache, false);
    assert.equal(invalidVersion.data, null);

    // clearByType removes only matching prefix
    cache.set("wine-cache:cards:a", { ok: 1 });
    cache.set("wine-cache:favorites:b", { ok: 2 });
    cache.clearByType("cards");
    assert.equal(cache.get("wine-cache:cards:a").fromCache, false);
    assert.equal(cache.get("wine-cache:favorites:b").fromCache, true);

    // Size eviction drops oldest entries when exceeding maxCacheSize
    cache.set("wine-cache:cards:big1", { pad: "x".repeat(300) });
    cache.set("wine-cache:cards:big2", { pad: "y".repeat(300) });
    assert.ok(cache.getStats().entries <= 2);
  } finally {
    delete globalThis.window;
    delete globalThis.localStorage;
  }
});

test("optimistic helpers update cards and roll back cleanly", () => {
  const storage = createMockStorage();
  storage.setItem("user", JSON.stringify({ _id: "u1", name: "Yurii" }));
  globalThis.window = {};
  globalThis.localStorage = storage;

  try {
    const opt = loadModule("src/lib/optimistic.ts");
    const baseCards = [
      {
        _id: "c1",
        name: "Brunello",
        type: "wine",
        color: "rosso",
        rating: 8,
        ratings: [{ userId: "u2", value: 8 }],
        image: "",
        price: 30,
        isFavorite: false,
      },
    ];

    const rated = opt.createOptimisticRatingUpdate(baseCards, "c1", 10);
    assert.equal(rated.updatedCards[0].rating, 9);
    assert.equal(rated.updatedCards[0].ratings.length, 2);
    assert.deepEqual(rated.rollback(), baseCards);

    const fav = opt.createOptimisticFavoriteUpdate(baseCards, "c1");
    assert.equal(fav.updatedCards[0].isFavorite, true);
    assert.deepEqual(fav.rollback(), baseCards);

    const deleted = opt.createOptimisticDelete(baseCards, "c1");
    assert.equal(deleted.updatedCards.length, 0);
    assert.deepEqual(deleted.rollback(), baseCards);

    const added = opt.createOptimisticAdd(baseCards, { ...baseCards[0], _id: "c2" });
    assert.equal(added.updatedCards.length, 2);
    assert.equal(added.updatedCards[0]._id, "c2");
  } finally {
    delete globalThis.window;
    delete globalThis.localStorage;
  }
});
