import { afterEach, describe, expect, it, vi } from "vitest";
import type { Acronym } from "./acronyms";
import {
  SHARE_CARD_HEIGHT,
  SHARE_CARD_WIDTH,
  downloadAcronymCard,
  formatWebsiteHost,
  getCardFilename,
  getCardShareText,
  renderAcronymCardBlob,
  shareOrDownloadAcronymCard,
  wrapTextLines,
} from "./share-card";

const jutcEntry: Acronym = {
  id: "jutc",
  acronym: "JUTC",
  category: "public",
  fullName: "Jamaica Urban Transit Company",
  description:
    "State-owned public bus company serving the Kingston Metropolitan Transport Region, including Kingston, St. Andrew, Spanish Town and Portmore.",
  website: "https://www.jutc.gov.jm/routes/",
  established: "1998",
};

const minimalEntry: Acronym = {
  id: "heart_nsta",
  acronym: "HEART/NSTA",
  category: "government",
  fullName:
    "Human Employment and Resource Training / National Service Training Agency Trust",
  description: "National human capital development and technical vocational training body.",
};

// Deterministic 10px-per-character measure function for pure wrapping tests.
const monoMeasure = (s: string): number => Array.from(s).length * 10;

function createMockCanvasEnv() {
  const fillTexts: string[] = [];
  const ctx = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    font: "",
    textAlign: "left",
    textBaseline: "alphabetic",
    shadowColor: "",
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    clip: vi.fn(),
    fillRect: vi.fn(),
    translate: vi.fn(),
    scale: vi.fn(),
    createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    measureText: vi.fn((text: string) => ({ width: text.length * 10 })),
    fillText: vi.fn((text: string) => {
      fillTexts.push(text);
    }),
  };

  const createdCanvas = {
    width: 0,
    height: 0,
    getContext: vi.fn(() => ctx),
    toBlob: vi.fn((cb: BlobCallback) => {
      cb(new Blob(["fake-png"], { type: "image/png" }));
    }),
  };

  const createdAnchor = {
    href: "",
    download: "",
    rel: "",
    style: { display: "" },
    click: vi.fn(),
    remove: vi.fn(),
  };

  const mockDocument = {
    documentElement: {},
    body: {
      appendChild: vi.fn(),
    },
    fonts: {
      ready: Promise.resolve(),
    },
    createElement: vi.fn((tag: string) => {
      if (tag === "canvas") return createdCanvas;
      if (tag === "a") return createdAnchor;
      throw new Error(`Unexpected element tag: ${tag}`);
    }),
  };

  vi.stubGlobal("document", mockDocument);
  vi.stubGlobal("window", {
    getComputedStyle: () => ({ getPropertyValue: () => "" }),
  });

  const createObjectURL = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:mock-card");
  const revokeObjectURL = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});

  return {
    ctx,
    fillTexts,
    createdCanvas,
    createdAnchor,
    mockDocument,
    createObjectURL,
    revokeObjectURL,
  };
}

describe("share-card pure helpers", () => {
  describe("wrapTextLines", () => {
    it("returns a single line without ellipsis when text fits", () => {
      expect(wrapTextLines("Jamaica Urban Transit", 250, monoMeasure, 4)).toEqual([
        "Jamaica Urban Transit",
      ]);
    });

    it("wraps words across multiple lines without ellipsis when within maxLines", () => {
      const lines = wrapTextLines(
        "Public bus service across Kingston and Portmore",
        200,
        monoMeasure,
        4,
      );
      expect(lines).toEqual(["Public bus service", "across Kingston and", "Portmore"]);
      for (const line of lines) {
        expect(monoMeasure(line)).toBeLessThanOrEqual(200);
      }
    });

    it("normalizes newlines and extra spaces", () => {
      expect(wrapTextLines("  Hello   world\n\tfrom   JA  ", 250, monoMeasure, 2)).toEqual([
        "Hello world from JA",
      ]);
    });

    it("truncates to maxLines with an ellipsis and respects maxWidth", () => {
      const text =
        "State-owned public bus company serving Kingston, St. Andrew, Spanish Town and Portmore every single day.";
      const lines = wrapTextLines(text, 220, monoMeasure, 2);

      expect(lines).toHaveLength(2);
      expect(lines[1].endsWith("\u2026")).toBe(true);
      for (const line of lines) {
        expect(monoMeasure(line)).toBeLessThanOrEqual(220);
      }
    });

    it("strips trailing punctuation before adding an ellipsis", () => {
      const lines = wrapTextLines("Serving Kingston, Spanish Town and Portmore", 180, monoMeasure, 1);
      expect(lines).toEqual(["Serving Kingston\u2026"]);
      expect(monoMeasure(lines[0])).toBeLessThanOrEqual(180);
    });

    it("drops a whole word rather than cutting mid-word when adding ellipsis overflows", () => {
      // "alpha beta" = 100px, "cat doggie" = 100px (exact fit), "extra" forces overflow.
      // "cat doggie…" = 110px > 100px, so "doggie" is dropped cleanly -> "cat…".
      const lines = wrapTextLines("alpha beta cat doggie extra", 100, monoMeasure, 2);
      expect(lines).toEqual(["alpha beta", "cat\u2026"]);
      expect(monoMeasure(lines[1])).toBeLessThanOrEqual(100);
    });

    it("splits unbroken long tokens wider than maxWidth cleanly", () => {
      const lines = wrapTextLines("abcdefghijklmnop", 60, monoMeasure, 4);
      expect(lines).toEqual(["abcdef", "ghijkl", "mnop"]);
      for (const line of lines) {
        expect(monoMeasure(line)).toBeLessThanOrEqual(60);
      }
    });

    it("truncates an overflowing unbroken long token with ellipsis inside maxWidth", () => {
      const lines = wrapTextLines("abcdefghijklmnop", 60, monoMeasure, 2);
      expect(lines).toEqual(["abcdef", "ghijk\u2026"]);
      expect(monoMeasure(lines[1])).toBeLessThanOrEqual(60);
    });

    it("handles empty inputs and non-positive constraints gracefully", () => {
      expect(wrapTextLines("", 200, monoMeasure, 4)).toEqual([]);
      expect(wrapTextLines("   \n\t ", 200, monoMeasure, 4)).toEqual([]);
      expect(wrapTextLines("Hello", 200, monoMeasure, 0)).toEqual([]);
      expect(wrapTextLines("Hello", 0, monoMeasure, 4)).toEqual([]);
      expect(wrapTextLines("Hello", -10, monoMeasure, 4)).toEqual([]);
    });
  });

  describe("getCardFilename", () => {
    it("produces a clean lowercase PNG filename from entry id", () => {
      expect(getCardFilename(jutcEntry)).toBe("acronymsja-jutc.png");
      expect(getCardFilename(minimalEntry)).toBe("acronymsja-heart-nsta.png");
      expect(getCardFilename({ ...jutcEntry, id: "JCC_Private" })).toBe(
        "acronymsja-jcc-private.png",
      );
    });

    it("falls back safely when id contains no alphanumeric characters", () => {
      expect(getCardFilename({ ...jutcEntry, id: "---" })).toBe("acronymsja-jutc.png");
      expect(getCardFilename({ ...jutcEntry, id: "---", acronym: "!!!" })).toBe(
        "acronymsja-card.png",
      );
    });
  });

  describe("getCardShareText", () => {
    it("includes acronym, full name, and deep-link URL", () => {
      const text = getCardShareText(jutcEntry);
      expect(text).toBe(
        "JUTC \u2014 Jamaica Urban Transit Company\nhttps://acronymsja.com/?id=jutc",
      );
    });

    it("URL-encodes special characters in entry IDs", () => {
      const text = getCardShareText({ ...jutcEntry, id: "a&b" });
      expect(text).toContain("https://acronymsja.com/?id=a%26b");
    });
  });

  describe("formatWebsiteHost", () => {
    it("extracts lowercase hostname without www prefix, path, or query", () => {
      expect(formatWebsiteHost("https://www.jutc.gov.jm/routes/?a=1")).toBe("jutc.gov.jm");
      expect(formatWebsiteHost("http://WWW.NHT.GOV.JM/loans#top")).toBe("nht.gov.jm");
      expect(formatWebsiteHost("https://boj.org.jm:443/about")).toBe("boj.org.jm");
      expect(formatWebsiteHost("https://www.jm")).toBe("www.jm");
    });

    it("returns null for missing, invalid, or non-http(s) URLs", () => {
      expect(formatWebsiteHost(undefined)).toBeNull();
      expect(formatWebsiteHost("")).toBeNull();
      expect(formatWebsiteHost("   ")).toBeNull();
      expect(formatWebsiteHost("not a url")).toBeNull();
      expect(formatWebsiteHost("javascript:alert(1)")).toBeNull();
      expect(formatWebsiteHost("mailto:info@example.com")).toBeNull();
      expect(formatWebsiteHost("ftp://files.example.com")).toBeNull();
    });
  });
});

describe("share-card browser canvas & share APIs", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("throws a clear error when rendering without a browser document", async () => {
    await expect(renderAcronymCardBlob(jutcEntry, "light")).rejects.toThrow(/browser document/i);
  });

  it("renders a 1200x675 PNG blob in both light and dark themes", async () => {
    const { createdCanvas, fillTexts } = createMockCanvasEnv();

    const lightBlob = await renderAcronymCardBlob(jutcEntry, "light");
    expect(lightBlob).toBeInstanceOf(Blob);
    expect(lightBlob.type).toBe("image/png");
    expect(createdCanvas.width).toBe(SHARE_CARD_WIDTH);
    expect(createdCanvas.height).toBe(SHARE_CARD_HEIGHT);
    expect(fillTexts).toContain("Public");
    expect(fillTexts).toContain("JUTC");
    expect(fillTexts).toContain("Est. 1998 \u00b7 jutc.gov.jm");
    expect(fillTexts).toContain("acronymsja.com");

    fillTexts.length = 0;
    const darkBlob = await renderAcronymCardBlob(minimalEntry, "dark");
    expect(darkBlob).toBeInstanceOf(Blob);
    expect(fillTexts).toContain("Government");
    expect(fillTexts).toContain("HEART/NSTA");
    expect(fillTexts).toContain("acronymsja.com");
  });

  it("downloads the rendered PNG directly via downloadAcronymCard", async () => {
    vi.useFakeTimers();
    try {
      const { createdAnchor, createObjectURL, revokeObjectURL } = createMockCanvasEnv();

      await downloadAcronymCard(jutcEntry, "light");

      expect(createObjectURL).toHaveBeenCalledTimes(1);
      expect(createdAnchor.download).toBe("acronymsja-jutc.png");
      expect(createdAnchor.click).toHaveBeenCalledTimes(1);
      expect(createdAnchor.remove).toHaveBeenCalledTimes(1);

      vi.advanceTimersByTime(1000);
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:mock-card");
    } finally {
      vi.useRealTimers();
    }
  });

  it("uses Web Share API with PNG File when navigator.canShare supports files", async () => {
    const { createdAnchor } = createMockCanvasEnv();
    const share = vi.fn().mockResolvedValue(undefined);
    const canShare = vi.fn().mockReturnValue(true);
    vi.stubGlobal("navigator", { share, canShare });

    const outcome = await shareOrDownloadAcronymCard(jutcEntry, "dark");
    expect(outcome).toBe("shared");
    expect(canShare).toHaveBeenCalled();
    expect(share).toHaveBeenCalledTimes(1);
    const sharedPayload = share.mock.calls[0][0] as ShareData;
    expect(sharedPayload.files).toHaveLength(1);
    expect(sharedPayload.files?.[0]?.name).toBe("acronymsja-jutc.png");
    expect(sharedPayload.files?.[0]?.type).toBe("image/png");
    expect(createdAnchor.click).not.toHaveBeenCalled();
  });

  it("returns 'cancelled' on AbortError without triggering a download", async () => {
    const { createdAnchor } = createMockCanvasEnv();
    const abortError = new DOMException("User cancelled share", "AbortError");
    vi.stubGlobal("navigator", {
      canShare: vi.fn().mockReturnValue(true),
      share: vi.fn().mockRejectedValue(abortError),
    });

    const outcome = await shareOrDownloadAcronymCard(jutcEntry, "light");
    expect(outcome).toBe("cancelled");
    expect(createdAnchor.click).not.toHaveBeenCalled();
  });

  it("falls back to PNG download when Web Share is unavailable or fails", async () => {
    const { createdAnchor } = createMockCanvasEnv();

    // No canShare support.
    vi.stubGlobal("navigator", {});
    expect(await shareOrDownloadAcronymCard(jutcEntry, "light")).toBe("downloaded");
    expect(createdAnchor.click).toHaveBeenCalledTimes(1);

    // Non-AbortError from navigator.share falls back to download.
    vi.stubGlobal("navigator", {
      canShare: vi.fn().mockReturnValue(true),
      share: vi.fn().mockRejectedValue(new Error("Share target unavailable")),
    });
    expect(await shareOrDownloadAcronymCard(jutcEntry, "dark")).toBe("downloaded");
    expect(createdAnchor.click).toHaveBeenCalledTimes(2);
  });
});
