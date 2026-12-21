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

test("api error helpers extract server errors and clearAuthSession resets auth state", () => {
  const storage = createMockStorage();
  storage.setItem("token", "jwt-token");
  storage.setItem("user", JSON.stringify({ _id: "u1", email: "u@test.com", role: "user" }));

  const events = [];
  globalThis.window = {
    dispatchEvent(evt) {
      events.push(evt.type);
    },
  };
  globalThis.localStorage = storage;
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: { onLine: true },
  });

  try {
    const apiMod = loadModule("src/services/api.ts");
    const { useUserStore } = loadModule("src/store/userStore.ts");

    useUserStore.getState().setCurrentUser({ _id: "u1", email: "u@test.com", role: "user" });
    assert.ok(useUserStore.getState().currentUser);

    apiMod.clearAuthSession();
    assert.equal(storage.getItem("token"), null);
    assert.equal(storage.getItem("user"), null);
    assert.equal(useUserStore.getState().currentUser, null);
    assert.deepEqual(events, ["auth:changed"]);

    assert.equal(
      apiMod.getApiErrorMessage({
        isAxiosError: true,
        response: { status: 400, data: { message: "Invalid wine price" } },
      }),
      "Invalid wine price",
    );
    assert.equal(
      apiMod.getApiErrorMessage({
        isAxiosError: true,
        response: { status: 422, data: { errors: [{ message: "Name required" }] } },
      }),
      "Name required",
    );
    assert.equal(
      apiMod.getApiErrorMessage({
        isAxiosError: true,
        response: { status: 401, data: {} },
      }),
      "Сесія завершилась. Увійдіть у систему повторно.",
    );
    assert.equal(
      apiMod.isApiNetworkError({ isAxiosError: true, response: undefined }),
      true,
    );

    const mockFile = { name: "bottle.png", size: 1234 };
    const recovery = apiMod.getCreateRecoveryPatch(
      {
        name: "Bolla",
        description: "Fresh and fruity",
        frizzante: true,
        unfiltered: false,
      },
      {
        _id: "card-1",
        name: "Bolla",
        type: "wine",
        color: "bianco",
        alcohol: 11,
        winery: "Bolla",
        country: "Italy",
        price: 12,
        rating: 0,
        description: "",
        frizzante: false,
        img: "https://res.cloudinary.com/demo/image/upload/wines/default.jpg",
      },
      mockFile,
    );
    assert.deepEqual(recovery, {
      patch: {
        description: "Fresh and fruity",
        frizzante: true,
      },
      needsImageUpload: true,
    });

    const beerRecovery = apiMod.getCreateRecoveryPatch(
      {
        name: "Craft IPA",
        type: "beer",
        description: "Hoppy unfiltered IPA",
        unfiltered: true,
      },
      {
        _id: "card-2",
        name: "Craft IPA",
        type: "beer",
        color: "light",
        alcohol: 6,
        winery: "Brewer",
        country: "Ukraine",
        price: 4,
        rating: 0,
        description: "",
        unfiltered: false,
        img: "https://res.cloudinary.com/demo/image/upload/wines/default.jpg",
      },
    );
    assert.deepEqual(beerRecovery, {
      patch: {
        description: "Hoppy unfiltered IPA",
        unfiltered: true,
      },
      needsImageUpload: false,
    });

    const noRecovery = apiMod.getCreateRecoveryPatch(
      {
        name: "Bolla",
        description: "Fresh and fruity",
        frizzante: true,
        unfiltered: false,
      },
      {
        _id: "card-1",
        name: "Bolla",
        type: "wine",
        color: "bianco",
        alcohol: 11,
        winery: "Bolla",
        country: "Italy",
        price: 12,
        rating: 0,
        description: "Fresh and fruity",
        frizzante: true,
        img: "https://res.cloudinary.com/dbmaxi3cc/image/upload/v1/wines/bolla.png",
      },
      mockFile,
    );
    assert.deepEqual(noRecovery, {
      patch: {},
      needsImageUpload: false,
    });
  } finally {
    if (originalNavigator) {
      Object.defineProperty(globalThis, "navigator", originalNavigator);
    } else {
      delete globalThis.navigator;
    }
    delete globalThis.window;
    delete globalThis.localStorage;
  }
});

test("proxy redirects unprefixed routes to default lang and preserves localized & Firebase paths", () => {
  const proxyMod = loadModule("src/proxy.ts");

  const makeReq = (pathname) => ({
    nextUrl: {
      pathname,
      clone() {
        return new URL(`https://degustazione.app${pathname}`);
      },
    },
  });

  const rootRes = proxyMod.proxy(makeReq("/"));
  assert.equal(rootRes.status, 307);
  assert.equal(new URL(rootRes.headers.get("location")).pathname, "/en");

  const cardsRes = proxyMod.proxy(makeReq("/cards/abc"));
  assert.equal(cardsRes.status, 307);
  assert.equal(new URL(cardsRes.headers.get("location")).pathname, "/en/cards/abc");

  const ukRes = proxyMod.proxy(makeReq("/uk/cards"));
  assert.equal(ukRes.headers.get("x-middleware-next"), "1");

  const matcherRegex = new RegExp(`^${proxyMod.config.matcher[0]}$`);
  assert.equal(matcherRegex.test("/cards"), true);
  assert.equal(matcherRegex.test("/api/cards"), false);
  assert.equal(matcherRegex.test("/__/auth/handler"), false);
  assert.equal(matcherRegex.test("/__/firebase/init.json"), false);
  assert.equal(matcherRegex.test("/wine-hero.jpeg"), false);
});
