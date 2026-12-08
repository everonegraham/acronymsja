import { test, expect, type Page } from "@playwright/test";

function trackPageErrors(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });
  page.on("pageerror", (error) => {
    pageErrors.push(error.message);
  });

  return {
    assertClean: () => {
      expect(consoleErrors, "Unexpected console.error messages").toEqual([]);
      expect(pageErrors, "Unexpected uncaught page errors").toEqual([]);
    },
  };
}

// ThemeToggle renders "Toggle color theme" during SSR and resolves to
// "Switch to dark/light mode" as soon as client hydration runs.
async function waitForHydrated(page: Page) {
  await expect(page.locator("#theme-toggle-btn")).toHaveAttribute(
    "aria-label",
    /^Switch to (dark|light) mode$/,
  );
}

test.describe("Console and hydration health", () => {
  const routes: Array<{ path: string; readySelector: string; heading: RegExp }> = [
    {
      path: "/",
      readySelector: "#acronym-search-input",
      heading: /Jamaican acronyms/i,
    },
    {
      path: "/games",
      readySelector: "#game-card-daily",
      heading: /Play & Learn/i,
    },
    {
      path: "/games/daily",
      readySelector: "#daily-input",
      heading: /Daily Puzzle/i,
    },
    {
      path: "/about",
      readySelector: "#about-us-container",
      heading: /About Acronyms JA/i,
    },
  ];

  for (const route of routes) {
    test(`renders ${route.path} with zero console or page errors`, async ({ page }) => {
      const errors = trackPageErrors(page);

      const response = await page.goto(route.path, { waitUntil: "load" });
      expect(response?.status()).toBe(200);

      await waitForHydrated(page);
      await expect(page.getByRole("heading", { level: 1 })).toContainText(route.heading);
      await expect(page.locator(route.readySelector)).toBeVisible();

      errors.assertClean();
    });
  }
});

test.describe("Directory flows", () => {
  test("searches JUTC, opens modal with ?id= URL sync, and closes on Escape", async ({
    page,
  }) => {
    const errors = trackPageErrors(page);

    await page.goto("/", { waitUntil: "load" });
    await waitForHydrated(page);

    const searchInput = page.locator("#acronym-search-input");
    await searchInput.fill("JUTC");

    const jutcCard = page.locator("#acronym-card-jutc");
    await expect(jutcCard).toBeVisible();
    await expect(jutcCard).toContainText("Jamaica Urban Transit Corporation Limited");
    await expect(page).toHaveURL(/[?&]q=JUTC(?:&|$)/);

    await jutcCard.locator("button[data-card-index]").click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(page.locator("#profile-modal-title")).toHaveText("JUTC");
    await expect(dialog).toContainText("Jamaica Urban Transit Corporation Limited");
    await expect(page).toHaveURL(/[?&]id=jutc(?:&|$)/);

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page).not.toHaveURL(/[?&]id=/);
    await expect(page).toHaveURL(/[?&]q=JUTC(?:&|$)/);

    errors.assertClean();
  });

  test("deep-link /?id=jutc opens the JUTC modal directly", async ({ page }) => {
    const errors = trackPageErrors(page);

    await page.goto("/?id=jutc", { waitUntil: "load" });
    await waitForHydrated(page);

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(page.locator("#profile-modal-title")).toHaveText("JUTC");
    await expect(dialog).toContainText("Jamaica Urban Transit Corporation Limited");

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page).not.toHaveURL(/[?&]id=/);

    errors.assertClean();
  });

  test("typo search shows fuzzy 'Did you mean?' suggestions", async ({ page }) => {
    const errors = trackPageErrors(page);

    await page.goto("/", { waitUntil: "load" });
    await waitForHydrated(page);

    await page.locator("#acronym-search-input").fill("JTUC");

    await expect(page.locator("#empty-state-view")).toBeVisible();
    const suggestions = page.locator("#did-you-mean-suggestions");
    await expect(suggestions).toBeVisible();
    await expect(suggestions).toContainText("Did you mean?");

    const jutcSuggestion = suggestions.getByRole("button", { name: /JUTC/i });
    await expect(jutcSuggestion).toBeVisible();

    await jutcSuggestion.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.locator("#profile-modal-title")).toHaveText("JUTC");
    await expect(page).toHaveURL(/[?&]id=jutc(?:&|$)/);

    errors.assertClean();
  });
});

test.describe("Dark mode persistence", () => {
  test("toggles dark class and persists across reload without FOUC or errors", async ({
    page,
  }) => {
    const errors = trackPageErrors(page);
    await page.emulateMedia({ colorScheme: "light" });

    await page.goto("/", { waitUntil: "load" });
    await waitForHydrated(page);

    const isDark = () =>
      page.evaluate(() => document.documentElement.classList.contains("dark"));

    expect(await isDark()).toBe(false);

    await page.locator("#theme-toggle-btn").click();
    expect(await isDark()).toBe(true);
    expect(
      await page.evaluate(() => window.localStorage.getItem("acronyms-theme")),
    ).toBe("dark");

    // Verify the inline <head> script applies "dark" before DOMContentLoaded and
    // never drops it during hydration (no light-mode FOUC).
    await page.addInitScript(() => {
      const win = window as unknown as {
        __darkAtDomReady?: boolean;
        __darkRemovedBeforeLoad?: boolean;
      };
      win.__darkRemovedBeforeLoad = false;
      document.addEventListener("DOMContentLoaded", () => {
        win.__darkAtDomReady = document.documentElement.classList.contains("dark");
        const observer = new MutationObserver(() => {
          if (!document.documentElement.classList.contains("dark")) {
            win.__darkRemovedBeforeLoad = true;
          }
        });
        observer.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ["class"],
        });
        window.addEventListener("load", () => observer.disconnect(), { once: true });
      });
    });

    await page.reload({ waitUntil: "load" });
    await waitForHydrated(page);

    const reloadCheck = await page.evaluate(() => {
      const win = window as unknown as {
        __darkAtDomReady?: boolean;
        __darkRemovedBeforeLoad?: boolean;
      };
      return {
        isDarkNow: document.documentElement.classList.contains("dark"),
        darkAtDomReady: win.__darkAtDomReady,
        darkRemovedBeforeLoad: win.__darkRemovedBeforeLoad,
      };
    });

    expect(reloadCheck.isDarkNow).toBe(true);
    expect(reloadCheck.darkAtDomReady).toBe(true);
    expect(reloadCheck.darkRemovedBeforeLoad).toBe(false);

    // Toggle back to light mode and confirm persistence.
    await page.locator("#theme-toggle-btn").click();
    expect(await isDark()).toBe(false);
    expect(
      await page.evaluate(() => window.localStorage.getItem("acronyms-theme")),
    ).toBe("light");

    await page.reload({ waitUntil: "load" });
    await waitForHydrated(page);
    expect(await isDark()).toBe(false);

    errors.assertClean();
  });
});

test.describe("Offline Service Worker support", () => {
  test("serves /, /?id=jutc, /games, and /games/daily cleanly offline with offline indicator", async ({
    page,
    context,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    await page.goto("/", { waitUntil: "load" });
    await waitForHydrated(page);

    // Wait until /sw.js finishes installing (precaching routes) and activates.
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });

    // Reload so the active Service Worker controls the page and caches static assets.
    await page.reload({ waitUntil: "networkidle" });
    await waitForHydrated(page);

    const controlled = await page.evaluate(() =>
      Boolean(navigator.serviceWorker.controller),
    );
    expect(controlled).toBe(true);

    // Confirm precached routes are present in Service Worker Cache Storage.
    const cachedRoutes = await page.evaluate(async () => {
      const checks = await Promise.all(
        ["/", "/games", "/games/daily"].map(async (url) => ({
          url,
          cached: Boolean(await caches.match(url)),
        })),
      );
      return checks;
    });
    expect(cachedRoutes).toEqual([
      { url: "/", cached: true },
      { url: "/games", cached: true },
      { url: "/games/daily", cached: true },
    ]);

    // Switch the entire browser context offline.
    await context.setOffline(true);

    try {
      const offlinePill = page.locator("#offline-status-pill");
      await expect(offlinePill).toBeVisible();
      await expect(offlinePill).toContainText("Offline mode");

      // 1. Offline navigation to /
      const homeRes = await page.goto("/", { waitUntil: "load" });
      expect(homeRes?.status()).toBe(200);
      await expect(offlinePill).toBeVisible();
      await expect(offlinePill).toContainText("Offline mode");
      await expect(page.locator("#acronym-search-input")).toBeVisible();
      await expect(page.locator("#acronym-card-jutc")).toBeVisible();

      // 2. Offline deep-link navigation to /?id=jutc
      const deepLinkRes = await page.goto("/?id=jutc", { waitUntil: "load" });
      expect(deepLinkRes?.status()).toBe(200);
      await expect(offlinePill).toBeVisible();
      await expect(offlinePill).toContainText("Offline mode");
      await expect(page.getByRole("dialog")).toBeVisible();
      await expect(page.locator("#profile-modal-title")).toHaveText("JUTC");

      // 3. Offline navigation to /games
      const gamesRes = await page.goto("/games", { waitUntil: "load" });
      expect(gamesRes?.status()).toBe(200);
      await expect(offlinePill).toBeVisible();
      await expect(offlinePill).toContainText("Offline mode");
      await expect(page.getByRole("heading", { level: 1 })).toContainText(/Play & Learn/i);
      await expect(page.locator("#game-card-daily")).toBeVisible();

      // 4. Offline navigation to /games/daily
      const dailyRes = await page.goto("/games/daily", { waitUntil: "load" });
      expect(dailyRes?.status()).toBe(200);
      await expect(offlinePill).toBeVisible();
      await expect(offlinePill).toContainText("Offline mode");
      await expect(page.getByRole("heading", { level: 1 })).toContainText(/Daily Puzzle/i);
      await expect(page.locator("#daily-input")).toBeVisible();

      expect(pageErrors, "Unexpected uncaught page errors while offline").toEqual([]);
    } finally {
      await context.setOffline(false);
    }
  });
});

test.describe("Mobile layout and viewport bounds (390x844)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  const mobileRoutes: Array<{ path: string; readySelector: string }> = [
    { path: "/", readySelector: "#acronym-search-input" },
    { path: "/games", readySelector: "#game-card-daily" },
    { path: "/games/daily", readySelector: "#daily-input" },
  ];

  for (const route of mobileRoutes) {
    test(`${route.path} has zero horizontal overflow and visible header controls`, async ({
      page,
    }) => {
      const errors = trackPageErrors(page);

      await page.goto(route.path, { waitUntil: "load" });
      await waitForHydrated(page);
      await expect(page.locator(route.readySelector)).toBeVisible();

      const { scrollWidth, innerWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(scrollWidth).toBeLessThanOrEqual(innerWidth);

      for (const selector of ["#theme-toggle-btn", "#propose-acronym-google-form-btn"]) {
        const control = page.locator(selector);
        await expect(control).toBeVisible();
        const box = await control.boundingBox();
        expect(box, `Expected bounding box for ${selector}`).not.toBeNull();
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.y).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(390);
        expect(box!.y + box!.height).toBeLessThanOrEqual(844);
        expect(box!.width).toBeGreaterThanOrEqual(36);
        expect(box!.height).toBeGreaterThanOrEqual(36);
      }

      errors.assertClean();
    });
  }
});
