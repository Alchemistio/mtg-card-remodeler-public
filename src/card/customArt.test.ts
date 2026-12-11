import { describe, expect, it } from "vitest";
import {
  clampCustomArt, customArtCssTransform, customArtSvgTransform,
  dataUrlByteSize, formatByteSize, resizedDimensions, type CustomArt
} from "./customArt";
import { applyCardOverrides, createCardProject } from "./customization";
import { renderCardSvg } from "./renderer";
import { toFeSensProps } from "./mtgCardAdapter";
import type { Card } from "./model";

const art: CustomArt = {
  dataUrl: "data:image/webp;base64,AAAA", fileName: "ours.png",
  zoom: 1.5, offsetX: 10, offsetY: -20, width: 1200, height: 900
};
const card: Card = {
  id: "base", name: "Ours", manaCost: "{1}{G}", cmc: 2, typeLine: "Créature : ours",
  oracleText: "Piétinement", colors: ["G"], colorIdentity: ["G"], keywords: [],
  power: "2", toughness: "2", rarity: "common", set: "tst", collectorNumber: "1",
  language: "fr", layout: "normal", source: "scryfall",
  imageUrl: "https://cards.scryfall.io/art_crop/front/x.jpg"
};

describe("custom art logic", () => {
  it("clamps zoom and offsets to the slider ranges", () => {
    expect(clampCustomArt({ ...art, zoom: 9, offsetX: -80, offsetY: Number.NaN }))
      .toMatchObject({ zoom: 3, offsetX: -50, offsetY: 0 });
    expect(clampCustomArt({ ...art, zoom: 0.2 }).zoom).toBe(1);
  });
  it("resizes to 1600 px max without upscaling", () => {
    expect(resizedDimensions(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(resizedDimensions(800, 600)).toEqual({ width: 800, height: 600 });
    expect(() => resizedDimensions(0, 600)).toThrow(/invalides/);
  });
  it("estimates stored size from the data URL", () => {
    expect(dataUrlByteSize("data:image/webp;base64,AAAA")).toBe(3);
    expect(formatByteSize(1536)).toBe("2 Ko");
    expect(formatByteSize(2 * 1024 * 1024)).toBe("2,0 Mo");
  });
  it("builds equivalent CSS and SVG crop transforms", () => {
    expect(customArtCssTransform(art)).toBe("translate(10%, -20%) scale(1.5)");
    const svg = customArtSvgTransform(art, { x: 55, y: 125, width: 640, height: 488 });
    // Centre (375, 369), décalage (+64, -97.6), zoom 1.5.
    expect(svg).toBe("translate(439 271.4) scale(1.5) translate(-375 -369)");
  });
});

describe("custom art in every render path", () => {
  it("replaces imageUrl in the resolved card without mutating the source", () => {
    const resolved = applyCardOverrides(card, { customArt: art });
    expect(resolved.imageUrl).toBe(art.dataUrl);
    expect(card.imageUrl).toContain("scryfall");
  });
  it("persists inside the project overrides (schema round-trip)", () => {
    const project = createCardProject(card, { customArt: art });
    expect(project.overrides.customArt).toMatchObject({ fileName: "ours.png", zoom: 1.5, offsetX: 10 });
    const reloaded = createCardProject(card, JSON.parse(JSON.stringify(project.overrides)));
    expect(reloaded.overrides.customArt?.dataUrl).toBe(art.dataUrl);
  });
  it("feeds FeSens cardArt and the local SVG with crop transform", () => {
    expect(toFeSensProps(card, 0, { customArt: art })?.cardArt).toBe(art.dataUrl);
    const svg = renderCardSvg(card, 0, { customArt: art });
    expect(svg).toContain(`href="${art.dataUrl}"`);
    expect(svg).toContain("clip-path=\"url(#artClip)\"");
    expect(svg).toContain("scale(1.5)");
    expect(svg).not.toContain("scryfall.io");
  });
  it("wins over the face illustration on double-faced cards", () => {
    const dfc: Card = {
      ...card, layout: "transform",
      faces: [
        { name: "Face A", manaCost: "{1}{G}", typeLine: "Créature", oracleText: "", imageUrl: "https://cards.scryfall.io/a.jpg" },
        { name: "Face B", manaCost: "", typeLine: "Créature", oracleText: "", imageUrl: "https://cards.scryfall.io/b.jpg" }
      ]
    };
    expect(toFeSensProps(dfc, 1, { customArt: art })?.cardArt).toBe(art.dataUrl);
    expect(renderCardSvg(dfc, 1, { customArt: art })).toContain(`href="${art.dataUrl}"`);
  });
});
