import type { Card } from "./model";
import type { CardOverrides } from "./customization";
import { toFeSensProps } from "./mtgCardAdapter";

/**
 * Single source of truth for "which renderer draws this card?".
 *
 * The editor preview, the individual exports and the print sheets must all
 * agree, otherwise the user prints something different from what they saw
 * (MVP-1 WYSIWYG). Every surface therefore goes through selectRenderEngine:
 * FeSens (mtg-card) when the adapter can map the card, the local SVG
 * renderer otherwise, always with an explicit reason for the fallback so
 * the interface can signal it instead of silently degrading.
 */

export type RenderEngine = "fesens" | "local";

export type CardFamily =
  | "classique"
  | "jeton"
  | "saga"
  | "planeswalker"
  | "aventure"
  | "transformable"
  | "recto-verso modal"
  | "autre";

export interface RenderSelection {
  engine: RenderEngine;
  family: CardFamily;
  layout: string;
  /** Why the local renderer is used; only set when engine is "local". */
  reason?: string;
}

/** Layouts the FeSens adapter deliberately does not map (mtgCardAdapter). */
export const FESENS_UNSUPPORTED_LAYOUTS = [
  "split", "battle", "class", "meld", "planar", "scheme", "vanguard", "token"
] as const;

export function cardFamily(card: Card): CardFamily {
  switch (card.layout) {
    case "normal": return "classique";
    case "token": return "jeton";
    case "saga": return "saga";
    case "planeswalker": return "planeswalker";
    case "adventure": return "aventure";
    case "transform": return "transformable";
    case "modal_dfc": return "recto-verso modal";
    default: return "autre";
  }
}

export function selectRenderEngine(
  card: Card,
  overrides: CardOverrides = {},
  faceIndex = 0
): RenderSelection {
  const family = cardFamily(card);
  const layout = card.layout;
  if (overrides.framePreset) {
    return { engine: "local", family, layout, reason: "cadre personnalisé (preset) non pris en charge par FeSens" };
  }
  if ((FESENS_UNSUPPORTED_LAYOUTS as readonly string[]).includes(layout)) {
    const reason = layout === "token"
      ? "jeton : mtg-card 0.1.1 n'a pas de cadre jeton et déduit la couleur du coût de mana, absent sur un jeton"
      : `layout « ${layout} » non couvert par FeSens`;
    return { engine: "local", family, layout, reason };
  }
  if (toFeSensProps(card, faceIndex, overrides)) {
    return { engine: "fesens", family, layout };
  }
  // Adapter returned null for a nominally supported layout: the card data
  // could not be parsed into the FeSens shape (e.g. Saga without chapters,
  // planeswalker without loyalty abilities, Adventure faces missing).
  return {
    engine: "local", family, layout,
    reason: `données « ${layout} » non convertibles au format FeSens (texte ou faces illisibles)`
  };
}

export interface RenderEngineSummary {
  /** Card copies (quantities included) rendered by each engine. */
  fesensCopies: number;
  localCopies: number;
  /** Distinct cards falling back to the local renderer, with their reason. */
  localCards: Array<{ name: string; layout: string; reason: string }>;
}

export function summarizeRenderEngines(
  entries: Array<{ card: Card; quantity?: number; overrides?: CardOverrides; faceIndex?: number }>
): RenderEngineSummary {
  let fesensCopies = 0;
  let localCopies = 0;
  const localByKey = new Map<string, { name: string; layout: string; reason: string }>();
  for (const entry of entries) {
    const quantity = Math.max(1, Math.min(999, entry.quantity ?? 1));
    const selection = selectRenderEngine(entry.card, entry.overrides ?? {}, entry.faceIndex ?? 0);
    if (selection.engine === "fesens") {
      fesensCopies += quantity;
    } else {
      localCopies += quantity;
      const key = `${entry.card.id}:${entry.faceIndex ?? 0}`;
      if (!localByKey.has(key)) {
        localByKey.set(key, {
          name: entry.card.faces?.[entry.faceIndex ?? 0]?.name ?? entry.card.name,
          layout: selection.layout,
          reason: selection.reason ?? "moteur local"
        });
      }
    }
  }
  return { fesensCopies, localCopies, localCards: [...localByKey.values()] };
}

/** FeSens components are authored at 672 × 936 CSS pixels. */
export const FESENS_BASE_WIDTH = 672;
export const FESENS_BASE_HEIGHT = 936;

/**
 * Pixel ratio needed to capture a FeSens card at the print resolution.
 * Clamped so a pathological DPI/card-size combination cannot allocate an
 * unbounded canvas; 1200 DPI on a standard card needs a ratio of ~4.46.
 */
export function fesensCapturePixelRatio(targetWidthPx: number): number {
  if (!Number.isFinite(targetWidthPx) || targetWidthPx <= 0) return 1;
  return Math.min(6, Math.max(1, targetWidthPx / FESENS_BASE_WIDTH));
}
