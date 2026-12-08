import { readFile } from "node:fs/promises";
import { test, expect, type Page } from "@playwright/test";

const PNG_MAGIC_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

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

  test("colloquial alias search finds TAJ for 'tax office'", async ({ page }) => {
    const errors = trackPageErrors(page);

    await page.goto("/", { waitUntil: "load" });
    await waitForHydrated(page);

    await page.locator("#acronym-search-input").fill("tax office");

    const tajCard = page.locator("#acronym-card-taj");
    await expect(tajCard).toBeVisible();
    await expect(tajCard).toContainText("TAJ");
    await expect(tajCard).toContainText("Tax Administration Jamaica");
    await expect(tajCard).toContainText(/Also known as:\s*tax office/i);

    errors.assertClean();
  });
});

test.describe("Bookmarks, Saved list, and Shareable PNG card", () => {
  test("bookmarks JUTC without opening modal, filters Saved (?saved=1), and persists across reload", async ({
    page,
  }) => {
    const errors = trackPageErrors(page);

    await page.goto("/", { waitUntil: "load" });
    await waitForHydrated(page);

    const saveBtn = page.locator("#save-btn-jutc");
    await expect(saveBtn).toHaveAttribute("aria-pressed", "false");

    await saveBtn.click();

    // Stop-propagation guard: bookmarking must not open the detail modal.
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(saveBtn).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("status")).toContainText("Saved JUTC");

    const savedChip = page.locator("#category-chip-saved");
    await expect(savedChip).toContainText("1");
    await savedChip.click();

    await expect(savedChip).toHaveAttribute("aria-pressed", "true");
    await expect(page).toHaveURL(/[?&]saved=1(?:&|$)/);
    await expect(page.locator("#acronym-card-jutc")).toBeVisible();
    await expect(page.locator("#acronyms-items-container > *")).toHaveCount(1);

    const practiceQuizLink = page.locator("#practice-saved-quiz-link");
    await expect(practiceQuizLink).toBeVisible();
    await expect(practiceQuizLink).toHaveAttribute("href", "/games/quiz?saved=1");

    // Reload and confirm saved state + ?saved=1 filter persist cleanly.
    await page.reload({ waitUntil: "load" });
    await waitForHydrated(page);

    await expect(savedChip).toHaveAttribute("aria-pressed", "true");
    await expect(savedChip).toContainText("1");
    await expect(page.locator("#acronym-card-jutc")).toBeVisible();
    await expect(page.locator("#save-btn-jutc")).toHaveAttribute("aria-pressed", "true");
    await expect(practiceQuizLink).toBeVisible();

    errors.assertClean();
  });

  test("downloads a valid PNG definition card from the JUTC modal", async ({ page }) => {
    const errors = trackPageErrors(page);

    await page.goto("/?id=jutc", { waitUntil: "load" });
    await waitForHydrated(page);

    await expect(page.getByRole("dialog")).toBeVisible();
    const shareCardBtn = page.locator("#modal-share-card-btn");
    await expect(shareCardBtn).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await shareCardBtn.click();
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toBe("acronymsja-jutc.png");
    const downloadPath = await download.path();
    expect(downloadPath).not.toBeNull();

    const bytes = await readFile(downloadPath!);
    expect(bytes.byteLength).toBeGreaterThan(1000);
    expect(bytes.subarray(0, 8).equals(PNG_MAGIC_BYTES)).toBe(true);

    await expect(page.getByRole("status")).toContainText("Card saved as PNG");

    errors.assertClean();
  });
});

test.describe("Practice Saved in Games", () => {
  test("launches saved Quiz and Guess rounds cleanly when JUTC is saved", async ({
    page,
  }) => {
    const errors = trackPageErrors(page);

    await page.addInitScript(() => {
      window.localStorage.setItem("acronyms-saved-v1", JSON.stringify(["jutc"]));
    });

    await page.goto("/games", { waitUntil: "load" });
    await waitForHydrated(page);

    const savedCard = page.locator("#games-saved-card");
    await expect(savedCard).toBeVisible();
    await expect(savedCard).toContainText("Practice your 1 saved acronym");

    // Follow saved Quiz link (/games/quiz?saved=1)
    await page.locator("#games-saved-quiz-link").click();
    await expect(page).toHaveURL(/\/games\/quiz\?saved=1$/);

    const quizSavedPill = page.locator("#quiz-category-saved");
    await expect(quizSavedPill).toHaveAttribute("aria-pressed", "true");
    await expect(quizSavedPill).toContainText("1");

    await page.locator("#quiz-start-btn").click();
    await expect(page.locator("#quiz-options")).toBeVisible();
    await expect(page.locator("#quiz-options button")).toHaveCount(4);
    await expect(page.locator("#main-content")).toContainText("Question 1 / 1");
    await expect(page.locator("#main-content")).toContainText("JUTC");

    // Visit saved Guess mode (/games/guess?saved=1)
    await page.goto("/games/guess?saved=1", { waitUntil: "load" });
    await waitForHydrated(page);

    const guessSavedPill = page.locator("#guess-category-saved");
    await expect(guessSavedPill).toHaveAttribute("aria-pressed", "true");
    await expect(guessSavedPill).toContainText("1");

    await page.locator("#guess-start-btn").click();
    await expect(page.locator("#main-content")).toContainText("Question 1 / 1");
    await expect(page.locator("#guess-check-btn")).toBeVisible();
    await expect(page.locator("#guess-skip-btn")).toBeVisible();
    await expect(
      page.locator('input[aria-label^="Missing letter"]').first(),
    ).toBeVisible();

    errors.assertClean();
  });

  test("shows friendly empty state with directory link on /games/quiz?saved=1 when nothing is saved", async ({
    page,
  }) => {
    const errors = trackPageErrors(page);

    await page.goto("/games/quiz?saved=1", { waitUntil: "load" });
    await waitForHydrated(page);

    await expect(page.locator("#quiz-category-saved")).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    const emptyState = page.locator("#quiz-saved-empty");
    await expect(emptyState).toBeVisible();
    await expect(emptyState).toContainText("No saved acronyms yet");
    await expect(page.locator("#quiz-start-btn")).toHaveCount(0);

    const browseLink = page.locator("#quiz-saved-browse-link");
    await expect(browseLink).toBeVisible();
    await expect(browseLink).toHaveAttribute("href", "/");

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

  const mobileRoutes: Array<{
    path: string;
    readySelector: string;
    controls: string[];
  }> = [
    {
      path: "/",
      readySelector: "#acronym-search-input",
      controls: [
        "#theme-toggle-btn",
        "#propose-acronym-google-form-btn",
        "#category-chip-saved",
      ],
    },
    {
      path: "/games",
      readySelector: "#game-card-daily",
      controls: ["#theme-toggle-btn", "#propose-acronym-google-form-btn"],
    },
    {
      path: "/games/daily",
      readySelector: "#daily-input",
      controls: ["#theme-toggle-btn", "#propose-acronym-google-form-btn"],
    },
  ];

  for (const route of mobileRoutes) {
    test(`${route.path} has zero horizontal overflow and >=44px mobile touch targets`, async ({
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

      for (const selector of route.controls) {
        const control = page.locator(selector);
        await expect(control).toBeVisible();
        const box = await control.boundingBox();
        expect(box, `Expected bounding box for ${selector}`).not.toBeNull();
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.y).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(390);
        expect(box!.y + box!.height).toBeLessThanOrEqual(844);
        expect(box!.width).toBeGreaterThanOrEqual(44);
        expect(box!.height).toBeGreaterThanOrEqual(44);
      }

      errors.assertClean();
    });
  }
});
