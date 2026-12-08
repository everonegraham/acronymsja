import { CATEGORY_META, type Acronym, type Category } from "./acronyms";
import { siteConfig } from "./site";

export type ShareCardTheme = "light" | "dark";

export const SHARE_CARD_WIDTH = 1200;
export const SHARE_CARD_HEIGHT = 675;

const ELLIPSIS = "\u2026";
const WATERMARK_HOST = "acronymsja.com";
const FALLBACK_MONO =
  '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
const FALLBACK_SANS =
  '"Inter", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

interface BadgePalette {
  bg: string;
  text: string;
  border: string;
  dot: string;
}

interface CardPalette {
  canvasBg: string;
  cardBg: string;
  cardBorder: string;
  cardShadow: string;
  barEmerald: string;
  barGold: string;
  barNavy: string;
  ink: string;
  accent: string;
  secondaryAccent: string;
  body: string;
  muted: string;
  divider: string;
  brandText: string;
  badges: Record<Category, BadgePalette>;
}

const PALETTES: Record<ShareCardTheme, CardPalette> = {
  light: {
    canvasBg: "#f6f7f5",
    cardBg: "#ffffff",
    cardBorder: "rgba(15, 23, 42, 0.08)",
    cardShadow: "rgba(15, 23, 42, 0.08)",
    barEmerald: "#059669",
    barGold: "#eab308",
    barNavy: "#2a4d69",
    ink: "#0f172a",
    accent: "#2a4d69",
    secondaryAccent: "#2a4d69",
    body: "#334155",
    muted: "#475569",
    divider: "rgba(15, 23, 42, 0.08)",
    brandText: "#2a4d69",
    badges: {
      government: {
        bg: "#ecfdf5",
        text: "#047857",
        border: "rgba(5, 150, 105, 0.22)",
        dot: "#059669",
      },
      public: {
        bg: "#f0f9ff",
        text: "#0369a1",
        border: "rgba(2, 132, 199, 0.22)",
        dot: "#0284c7",
      },
      private: {
        bg: "#fffbeb",
        text: "#b45309",
        border: "rgba(217, 119, 6, 0.22)",
        dot: "#d97706",
      },
      civic: {
        bg: "#f5f3ff",
        text: "#6d28d9",
        border: "rgba(124, 58, 237, 0.22)",
        dot: "#7c3aed",
      },
      other: {
        bg: "#f1f5f9",
        text: "#475569",
        border: "rgba(100, 116, 139, 0.22)",
        dot: "#64748b",
      },
    },
  },
  dark: {
    canvasBg: "#0e151d",
    cardBg: "#15202b",
    cardBorder: "rgba(255, 255, 255, 0.1)",
    cardShadow: "rgba(0, 0, 0, 0.45)",
    barEmerald: "#10b981",
    barGold: "#fbbf24",
    barNavy: "#8ab8dc",
    ink: "#f1f5f9",
    accent: "#8ab8dc",
    secondaryAccent: "#81b29a",
    body: "#cbd5e1",
    muted: "#94a3b8",
    divider: "rgba(255, 255, 255, 0.1)",
    brandText: "#81b29a",
    badges: {
      government: {
        bg: "rgba(6, 78, 59, 0.58)",
        text: "#6ee7b7",
        border: "rgba(52, 211, 153, 0.28)",
        dot: "#34d399",
      },
      public: {
        bg: "rgba(8, 47, 73, 0.65)",
        text: "#7dd3fc",
        border: "rgba(56, 189, 248, 0.28)",
        dot: "#38bdf8",
      },
      private: {
        bg: "rgba(69, 26, 3, 0.65)",
        text: "#fcd34d",
        border: "rgba(251, 191, 36, 0.28)",
        dot: "#fbbf24",
      },
      civic: {
        bg: "rgba(46, 16, 101, 0.65)",
        text: "#c4b5fd",
        border: "rgba(167, 139, 250, 0.28)",
        dot: "#a78bfa",
      },
      other: {
        bg: "#1e293b",
        text: "#cbd5e1",
        border: "rgba(100, 116, 139, 0.35)",
        dot: "#94a3b8",
      },
    },
  },
};

function splitLongToken(
  token: string,
  maxWidth: number,
  measureWidth: (s: string) => number,
): string[] {
  const chars = Array.from(token);
  const chunks: string[] = [];
  let start = 0;

  while (start < chars.length) {
    let end = start + 1;
    let slice = chars[start];
    while (end < chars.length) {
      const nextSlice = slice + chars[end];
      if (measureWidth(nextSlice) > maxWidth) break;
      slice = nextSlice;
      end += 1;
    }
    chunks.push(slice);
    start = end;
  }

  return chunks;
}

function stripTrailingPunctuation(s: string): string {
  const stripped = s.replace(/[\s,.;:\-\u2013\u2014]+$/, "");
  return stripped.length > 0 ? stripped : s.trimEnd();
}

function fitLineWithEllipsis(
  line: string,
  maxWidth: number,
  measureWidth: (s: string) => number,
): string {
  if (measureWidth(ELLIPSIS) > maxWidth) {
    return ELLIPSIS;
  }

  const cleaned = stripTrailingPunctuation(line);
  if (cleaned && measureWidth(`${cleaned}${ELLIPSIS}`) <= maxWidth) {
    return `${cleaned}${ELLIPSIS}`;
  }

  // Prefer dropping whole words so truncation never cuts a word mid-letter.
  const words = cleaned.split(" ").filter(Boolean);
  for (let count = words.length - 1; count >= 1; count--) {
    const candidate = stripTrailingPunctuation(words.slice(0, count).join(" "));
    if (candidate && measureWidth(`${candidate}${ELLIPSIS}`) <= maxWidth) {
      return `${candidate}${ELLIPSIS}`;
    }
  }

  // Fallback for a single unbroken token: trim character-by-character.
  const chars = Array.from(cleaned);
  for (let len = chars.length - 1; len >= 1; len--) {
    const candidate = stripTrailingPunctuation(chars.slice(0, len).join(""));
    if (candidate && measureWidth(`${candidate}${ELLIPSIS}`) <= maxWidth) {
      return `${candidate}${ELLIPSIS}`;
    }
  }

  return ELLIPSIS;
}

// Wrap text into at most `maxLines` lines whose measured width stays within
// `maxWidth`. Splits unbroken tokens that exceed `maxWidth`, and appends an
// ellipsis to the final line when content overflows.
export function wrapTextLines(
  text: string,
  maxWidth: number,
  measureWidth: (s: string) => number,
  maxLines: number,
): string[] {
  if (maxLines <= 0 || maxWidth <= 0) return [];
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return [];

  const words = normalized.split(" ");
  const lines: string[] = [];
  let current = "";

  const pushWord = (word: string) => {
    if (measureWidth(word) <= maxWidth) {
      current = word;
      return;
    }
    const parts = splitLongToken(word, maxWidth, measureWidth);
    for (let i = 0; i < parts.length - 1; i++) {
      lines.push(parts[i]);
    }
    current = parts[parts.length - 1] ?? "";
  };

  for (const word of words) {
    if (!current) {
      pushWord(word);
      continue;
    }
    const candidate = `${current} ${word}`;
    if (measureWidth(candidate) <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      pushWord(word);
    }
  }

  if (current) {
    lines.push(current);
  }

  if (lines.length <= maxLines) {
    return lines;
  }

  const visible = lines.slice(0, maxLines);
  visible[maxLines - 1] = fitLineWithEllipsis(
    visible[maxLines - 1],
    maxWidth,
    measureWidth,
  );
  return visible;
}

function slugifySegment(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// Safe, lowercase PNG filename for a given acronym entry (e.g. "acronymsja-jutc.png").
export function getCardFilename(entry: Acronym): string {
  const slug = slugifySegment(entry.id) || slugifySegment(entry.acronym) || "card";
  return `acronymsja-${slug}.png`;
}

// Caption accompanying a shared PNG definition card, including a direct link to the entry.
export function getCardShareText(entry: Acronym): string {
  const baseUrl = siteConfig.url.replace(/\/+$/, "");
  return `${entry.acronym} \u2014 ${entry.fullName}\n${baseUrl}/?id=${encodeURIComponent(entry.id)}`;
}

// Extract a clean display hostname from an http(s) website URL (e.g. "jutc.gov.jm").
export function formatWebsiteHost(website?: string): string | null {
  const trimmed = website?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    const host = parsed.hostname.toLowerCase().replace(/^www\.(?=.+\..+)/, "");
    return host.length > 0 ? host : null;
  } catch {
    return null;
  }
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawBrandMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
): void {
  ctx.save();
  drawRoundedRectPath(ctx, x, y, size, size, size * 0.22);
  const grad = ctx.createLinearGradient(x, y + size, x + size, y);
  grad.addColorStop(0, "#2a4d69");
  grad.addColorStop(1, "#1a354c");
  ctx.fillStyle = grad;
  ctx.fill();

  // Matches app/icon.svg (Library strokes in #81b29a).
  const scale = (size / 32) * 0.75;
  const offset = (size / 32) * 7;
  ctx.translate(x + offset, y + offset);
  ctx.scale(scale, scale);
  ctx.strokeStyle = "#81b29a";
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const strokes: Array<[number, number, number, number]> = [
    [16, 6, 20, 20],
    [12, 6, 12, 20],
    [8, 8, 8, 20],
    [4, 4, 4, 20],
  ];
  ctx.beginPath();
  for (const [x1, y1, x2, y2] of strokes) {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  }
  ctx.stroke();
  ctx.restore();
}

function resolveFontFamily(cssVar: string, fallback: string): string {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return fallback;
  }
  try {
    const computed = window
      .getComputedStyle(document.documentElement)
      .getPropertyValue(cssVar)
      .trim();
    if (computed) return `${computed}, ${fallback}`;
  } catch {
    // Ignore environments without computed styles.
  }
  return fallback;
}

async function waitForFontsReady(): Promise<void> {
  if (typeof document === "undefined" || !("fonts" in document) || !document.fonts?.ready) {
    return;
  }
  try {
    await Promise.race([
      document.fonts.ready.then(() => undefined),
      new Promise<void>((resolve) => setTimeout(resolve, 400)),
    ]);
  } catch {
    // Proceed with fallback fonts if font loading settles with an error.
  }
}

function drawCardCanvas(
  ctx: CanvasRenderingContext2D,
  entry: Acronym,
  theme: ShareCardTheme,
  monoFamily: string,
  sansFamily: string,
): void {
  const palette = PALETTES[theme];
  const categoryMeta = CATEGORY_META[entry.category];
  const badge = palette.badges[entry.category];

  // Outer canvas background.
  ctx.fillStyle = palette.canvasBg;
  ctx.fillRect(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);

  const cardX = 44;
  const cardY = 44;
  const cardW = SHARE_CARD_WIDTH - cardX * 2;
  const cardH = SHARE_CARD_HEIGHT - cardY * 2;
  const cardR = 24;

  // Elevated card surface.
  ctx.save();
  ctx.shadowColor = palette.cardShadow;
  ctx.shadowBlur = 28;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 10;
  drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, cardR);
  ctx.fillStyle = palette.cardBg;
  ctx.fill();
  ctx.restore();

  // Top Jamaican + brand accent bar (emerald / gold / navy), clipped to card corners.
  ctx.save();
  drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, cardR);
  ctx.clip();
  const barH = 7;
  const seg1 = Math.round(cardW * 0.34);
  const seg2 = Math.round(cardW * 0.22);
  const seg3 = cardW - seg1 - seg2;
  ctx.fillStyle = palette.barEmerald;
  ctx.fillRect(cardX, cardY, seg1, barH);
  ctx.fillStyle = palette.barGold;
  ctx.fillRect(cardX + seg1, cardY, seg2, barH);
  ctx.fillStyle = palette.barNavy;
  ctx.fillRect(cardX + seg1 + seg2, cardY, seg3, barH);
  ctx.restore();

  // Crisp card outline.
  drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, cardR);
  ctx.strokeStyle = palette.cardBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const padX = 56;
  const contentX = cardX + padX;
  const contentW = cardW - padX * 2;
  const rightEdge = contentX + contentW;

  // Row 1: Category badge pill (left) + Brand stamp (right).
  const headerY = cardY + 44;
  const pillH = 38;
  ctx.font = `700 17px ${sansFamily}`;
  const pillLabel = categoryMeta.label;
  const pillLabelW = ctx.measureText(pillLabel).width;
  const dotRadius = 4;
  const pillPadLeft = 18;
  const pillPadRight = 20;
  const dotGap = 10;
  const pillW = pillPadLeft + dotRadius * 2 + dotGap + pillLabelW + pillPadRight;

  drawRoundedRectPath(ctx, contentX, headerY, pillW, pillH, pillH / 2);
  ctx.fillStyle = badge.bg;
  ctx.fill();
  ctx.strokeStyle = badge.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(contentX + pillPadLeft + dotRadius, headerY + pillH / 2, dotRadius, 0, Math.PI * 2);
  ctx.fillStyle = badge.dot;
  ctx.fill();

  ctx.fillStyle = badge.text;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(pillLabel, contentX + pillPadLeft + dotRadius * 2 + dotGap, headerY + pillH / 2 + 0.5);

  // Brand mark + "ACRONYMS JA" label on right.
  const brandLabel = siteConfig.name.toUpperCase();
  ctx.font = `800 16px ${sansFamily}`;
  const brandLabelW = ctx.measureText(brandLabel).width;
  const markSize = 34;
  const markGap = 12;
  const brandStartX = rightEdge - brandLabelW - markGap - markSize;
  const markY = headerY + (pillH - markSize) / 2;

  drawBrandMark(ctx, brandStartX, markY, markSize);
  ctx.fillStyle = palette.brandText;
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText(brandLabel, rightEdge, headerY + pillH / 2 + 0.5);

  // Row 2: Bold monospace acronym (auto-scaled so long acronyms stay single-line).
  const acronymY = headerY + pillH + 26;
  let acronymSize = 72;
  ctx.font = `800 ${acronymSize}px ${monoFamily}`;
  while (acronymSize > 42 && ctx.measureText(entry.acronym).width > contentW) {
    acronymSize -= 4;
    ctx.font = `800 ${acronymSize}px ${monoFamily}`;
  }
  ctx.fillStyle = palette.ink;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(entry.acronym, contentX, acronymY);

  // Row 3: Full expansion (max 2 wrapped lines).
  const fullNameY = acronymY + acronymSize + 18;
  const fullNameLineH = 38;
  ctx.font = `700 28px ${sansFamily}`;
  const fullNameLines = wrapTextLines(
    entry.fullName,
    contentW,
    (s) => ctx.measureText(s).width,
    2,
  );
  ctx.fillStyle = palette.accent;
  fullNameLines.forEach((line, index) => {
    ctx.fillText(line, contentX, fullNameY + index * fullNameLineH);
  });

  // Subtle divider below heading block.
  const dividerY = fullNameY + Math.max(1, fullNameLines.length) * fullNameLineH + 20;
  ctx.beginPath();
  ctx.moveTo(contentX, dividerY);
  ctx.lineTo(rightEdge, dividerY);
  ctx.strokeStyle = palette.divider;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Row 4: Wrapped description (max 4 lines with ellipsis if needed).
  const descY = dividerY + 24;
  const descLineH = 35;
  ctx.font = `400 22px ${sansFamily}`;
  const descLines = wrapTextLines(
    entry.description,
    contentW,
    (s) => ctx.measureText(s).width,
    4,
  );
  ctx.fillStyle = palette.body;
  descLines.forEach((line, index) => {
    ctx.fillText(line, contentX, descY + index * descLineH);
  });

  // Footer rule & metadata / watermark row.
  const footerLineY = cardY + cardH - 80;
  ctx.beginPath();
  ctx.moveTo(contentX, footerLineY);
  ctx.lineTo(rightEdge, footerLineY);
  ctx.strokeStyle = palette.divider;
  ctx.lineWidth = 1;
  ctx.stroke();

  const footerCenterY = footerLineY + 40;
  const metaParts: string[] = [];
  const established = entry.established?.trim();
  if (established) {
    metaParts.push(`Est. ${established}`);
  }
  const host = formatWebsiteHost(entry.website);
  if (host) {
    metaParts.push(host);
  }
  const metaText = metaParts.length > 0 ? metaParts.join(" \u00b7 ") : siteConfig.tagline;

  ctx.font = `700 18px ${monoFamily}`;
  const watermarkW = ctx.measureText(WATERMARK_HOST).width;
  const maxMetaW = Math.max(120, contentW - watermarkW - 36);

  ctx.font = `600 18px ${sansFamily}`;
  const fittedMeta =
    wrapTextLines(metaText, maxMetaW, (s) => ctx.measureText(s).width, 1)[0] ?? "";
  ctx.fillStyle = palette.muted;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(fittedMeta, contentX, footerCenterY);

  ctx.font = `700 18px ${monoFamily}`;
  ctx.fillStyle = palette.secondaryAccent;
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText(WATERMARK_HOST, rightEdge, footerCenterY);
}

// Render a 1200x675 branded PNG definition card as a Blob in the browser.
export async function renderAcronymCardBlob(
  entry: Acronym,
  theme: ShareCardTheme,
): Promise<Blob> {
  if (typeof document === "undefined") {
    throw new Error("Acronym card rendering requires a browser document");
  }

  await waitForFontsReady();

  const canvas = document.createElement("canvas");
  canvas.width = SHARE_CARD_WIDTH;
  canvas.height = SHARE_CARD_HEIGHT;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Unable to initialize 2D canvas context");
  }

  const monoFamily = resolveFontFamily("--font-jetbrains-mono", FALLBACK_MONO);
  const sansFamily = resolveFontFamily("--font-inter", FALLBACK_SANS);

  drawCardCanvas(ctx, entry, theme, monoFamily, sansFamily);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error("Failed to encode acronym card PNG"));
      }
    }, "image/png");
  });
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename;
    link.rel = "noopener";
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error as { name?: unknown }).name === "AbortError"
  );
}

// Render and directly download the acronym's PNG definition card.
export async function downloadAcronymCard(
  entry: Acronym,
  theme: ShareCardTheme,
): Promise<void> {
  const blob = await renderAcronymCardBlob(entry, theme);
  triggerBlobDownload(blob, getCardFilename(entry));
}

// Share the PNG definition card via Web Share API when file sharing is
// supported, returning "cancelled" on user abort, or falling back cleanly to a
// direct PNG download.
export async function shareOrDownloadAcronymCard(
  entry: Acronym,
  theme: ShareCardTheme,
): Promise<"shared" | "downloaded" | "cancelled"> {
  const blob = await renderAcronymCardBlob(entry, theme);
  const filename = getCardFilename(entry);

  if (
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function" &&
    typeof File === "function"
  ) {
    const file = new File([blob], filename, { type: "image/png" });
    let canShareFiles = false;
    try {
      canShareFiles = navigator.canShare({ files: [file] });
    } catch {
      canShareFiles = false;
    }

    if (canShareFiles) {
      const fullPayload: ShareData = {
        title: `${entry.acronym} \u2014 ${entry.fullName}`,
        text: getCardShareText(entry),
        files: [file],
      };

      let payload: ShareData = fullPayload;
      try {
        if (!navigator.canShare(fullPayload)) {
          payload = { files: [file] };
        }
      } catch {
        payload = { files: [file] };
      }

      try {
        await navigator.share(payload);
        return "shared";
      } catch (error) {
        if (isAbortError(error)) {
          return "cancelled";
        }
        // Fall through to PNG download when Web Share fails unexpectedly.
      }
    }
  }

  triggerBlobDownload(blob, filename);
  return "downloaded";
}
