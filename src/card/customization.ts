import { z } from "zod";
import { CardSchema, type Card } from "./model";

export const CustomArtSchema = z.object({
  dataUrl: z.string().startsWith("data:image/"),
  fileName: z.string().optional(),
  zoom: z.number().min(1).max(3).default(1),
  offsetX: z.number().min(-50).max(50).default(0),
  offsetY: z.number().min(-50).max(50).default(0),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional()
});

export const CardOverridesSchema = z.object({
  name: z.string().optional(),
  manaCost: z.string().optional(),
  typeLine: z.string().optional(),
  oracleText: z.string().optional(),
  flavorText: z.string().optional(),
  power: z.string().optional(),
  toughness: z.string().optional(),
  loyalty: z.string().optional(),
  imageUrl: z.string().url().optional(),
  customArt: CustomArtSchema.optional(),
  framePreset: z.string().optional(),
  fontFamily: z.string().optional(),
  fontSize: z.number().min(6).max(48).optional(),
  lineHeight: z.number().min(0.8).max(2).optional()
});

export const CardProjectSchema = z.object({
  id: z.string(),
  sourceCardId: z.string(),
  sourceSnapshot: CardSchema,
  overrides: CardOverridesSchema.default({}),
  createdAt: z.string(),
  updatedAt: z.string()
});

export type CardOverrides = z.infer<typeof CardOverridesSchema>;
export type CardProject = z.infer<typeof CardProjectSchema>;

/**
 * Resolve a display card without modifying the original Scryfall snapshot.
 * Undefined override values are ignored; explicit empty strings remain valid.
 */
export function applyCardOverrides(card: Card, overrides: CardOverrides): Card {
  const resolved = { ...card };
  for (const [key, value] of Object.entries(overrides)) {
    if (value !== undefined && key in resolved && key !== "framePreset" && key !== "fontFamily" && key !== "fontSize" && key !== "lineHeight" && key !== "customArt") {
      Object.assign(resolved, { [key]: value });
    }
  }
  // L'illustration personnalisée remplace l'illustration source partout où
  // imageUrl est lu (miniatures, moteur local) ; le recadrage, lui, reste
  // dans overrides.customArt et est appliqué par chaque moteur de rendu.
  if (overrides.customArt) resolved.imageUrl = overrides.customArt.dataUrl;
  return CardSchema.parse(resolved);
}

export function createCardProject(card: Card, overrides: CardOverrides = {}): CardProject {
  const now = new Date().toISOString();
  return CardProjectSchema.parse({
    id: `project:${card.id}`,
    sourceCardId: card.id,
    sourceSnapshot: card,
    overrides,
    createdAt: now,
    updatedAt: now
  });
}
