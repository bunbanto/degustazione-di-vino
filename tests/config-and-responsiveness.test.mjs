import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { loadModule } from "./helpers/load-ts.mjs";

const require = createRequire(import.meta.url);

test("next.config.js uses Firebase hosts and excludes OnRender", async () => {
  const nextConfig = require(path.resolve("next.config.js"));
  const hostnames = nextConfig.images.remotePatterns.map((p) => p.hostname);

  assert.ok(!hostnames.includes("wine-server-b5gr.onrender.com"));
  assert.ok(hostnames.includes("vine-cc3e9-api.web.app"));
  assert.ok(hostnames.includes("res.cloudinary.com"));
  assert.ok(hostnames.includes("firebasestorage.googleapis.com"));

  const rewrites = await nextConfig.rewrites();
  const sources = rewrites.map((r) => r.source);
  assert.deepEqual(sources, ["/api/:path*", "/__/auth/:path*", "/__/firebase/:path*"]);
});

test("seo.ts defaults SITE_URL to Firebase custom domain", () => {
  const prev = process.env.NEXT_PUBLIC_SITE_URL;
  delete process.env.NEXT_PUBLIC_SITE_URL;
  try {
    const seo = loadModule("src/lib/seo.ts");
    assert.equal(seo.SITE_URL, "https://degustazione.app");
  } finally {
    if (prev !== undefined) process.env.NEXT_PUBLIC_SITE_URL = prev;
  }
});

test("firebase.json and .gitignore contain no Vercel or OnRender leftovers", () => {
  const firebaseJson = JSON.parse(fs.readFileSync(path.resolve("firebase.json"), "utf8"));
  assert.ok(!firebaseJson.apphosting.ignore.includes(".vercel"));

  const gitignore = fs.readFileSync(path.resolve(".gitignore"), "utf8");
  assert.ok(!gitignore.split(/\r?\n/).includes(".vercel"));
});

test("client components place 'use client' on the very first line", () => {
  const clientFiles = [
    "src/components/WineCardModal.tsx",
    "src/components/DrinkImageUploader.tsx",
    "src/components/EditCardModal.tsx",
    "src/components/FilterPanel.tsx",
    "src/components/Pagination.tsx",
    "src/components/Navbar.tsx",
    "src/components/Footer.tsx",
    "src/components/CommentsSection.tsx",
    "src/components/WineCard.tsx",
    "src/components/wine-card/ImagePreviewModal.tsx",
    "src/components/wine-card/WineCardImage.tsx",
    "src/components/CardsContent.tsx",
    "src/components/withAuth.tsx",
    "src/app/add-card/ClientAddCardPage.tsx",
    "src/app/cards/[id]/ClientCardViewPage.tsx",
    "src/app/favorites/ClientFavoritesPage.tsx",
    "src/app/login/ClientLoginPage.tsx",
    "src/app/forgot-password/ClientForgotPasswordPage.tsx",
    "src/app/reset-password/ClientResetPasswordPage.tsx",
    "src/app/profile/ClientProfilePage.tsx",
    "src/components/profile/ProfileEditForm.tsx",
    "src/components/profile/ProfilePasswordForm.tsx",
    "src/components/profile/ProfileActivityTabs.tsx",
    "src/utils/removeImageBackground.ts",
  ];

  for (const file of clientFiles) {
    const firstLine = fs.readFileSync(path.resolve(file), "utf8").split(/\r?\n/)[0].trim();
    assert.ok(
      firstLine === '"use client";' || firstLine === "'use client';",
      `${file} must start with "use client"; on line 1`,
    );
  }
});

test("layout themeScript compiles as valid browser JS and detects home routes", () => {
  const layoutSource = fs.readFileSync(path.resolve("src/app/layout.tsx"), "utf8");
  const match = layoutSource.match(/const themeScript\s*=\s*(`[\s\S]*?`);/);
  assert.ok(match, "themeScript template literal should exist in layout.tsx");

  const renderedScript = new Function(`return ${match[1]};`)();
  assert.doesNotThrow(() => new Function(renderedScript));

  const homePaths = ["/", "/en", "/en/", "/uk", "/uk/", "/it", "/it/"];
  const appPaths = ["/en/cards", "/uk/login", "/en/favorites", "/uk/cards/123"];

  const fakeWin = (pathname) => {
    const classList = new Set(["dark"]);
    return {
      classList,
      window: { location: { pathname } },
      document: {
        documentElement: {
          lang: "en",
          classList: {
            add: (c) => classList.add(c),
            remove: (c) => classList.delete(c),
          },
        },
      },
      localStorage: {
        getItem: () => "dark",
      },
    };
  };

  for (const pathname of homePaths) {
    const ctx = fakeWin(pathname);
    new Function("window", "document", "localStorage", renderedScript)(
      ctx.window,
      ctx.document,
      ctx.localStorage,
    );
    assert.equal(ctx.classList.has("dark"), false, `${pathname} must stay light even when saved theme is dark`);
  }

  for (const pathname of appPaths) {
    const ctx = fakeWin(pathname);
    new Function("window", "document", "localStorage", renderedScript)(
      ctx.window,
      ctx.document,
      ctx.localStorage,
    );
    assert.equal(ctx.classList.has("dark"), true, `${pathname} must apply saved dark theme`);
  }
});
