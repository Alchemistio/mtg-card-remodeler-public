import { describe, expect, it } from "vitest";
import { DEFAULT_PRINT_SETTINGS, getSheetGeometry, getSheetPlacements, printEntryCacheKey } from "./printSheet";
import type { Card } from "../card/model";

describe("print sheet geometry", () => {
  it("fits a standard 3x3 card sheet on A4 with bleed", () => {
    const geometry = getSheetGeometry(DEFAULT_PRINT_SETTINGS);
    expect(geometry.pageWidthMm).toBe(210);
    expect(geometry.pageHeightMm).toBe(297);
    expect(geometry.cardsPerPage).toBe(9);
  });
  it("supports landscape Letter and custom paper sizes", () => {
    const letter = getSheetGeometry({ ...DEFAULT_PRINT_SETTINGS, paper: "Letter", orientation: "landscape", rows: 2 });
    expect(letter.pageWidthMm).toBe(279.4);
    expect(letter.pageHeightMm).toBe(215.9);
    const custom = getSheetGeometry({ ...DEFAULT_PRINT_SETTINGS, paper: "Custom", customWidthMm: 250, customHeightMm: 330 });
    expect(custom.pageWidthMm).toBe(250);
    expect(custom.pageHeightMm).toBe(330);
  });
  it("rejects a grid that does not fit inside the paper margins", () => {
    expect(() => getSheetGeometry({ ...DEFAULT_PRINT_SETTINGS, columns: 5 })).toThrow(/ne tient pas/);
  });
});

describe("print sheet composition (WYSIWYG)", () => {
  it("places copies page by page, left to right, top to bottom", () => {
    const geometry = getSheetGeometry(DEFAULT_PRINT_SETTINGS); // A4, 3 × 3
    const placements = getSheetPlacements(11, geometry);
    expect(placements).toHaveLength(11);
    expect(placements[0]).toMatchObject({ page: 0, column: 0, row: 0 });
    expect(placements[1].x).toBeCloseTo(placements[0].x + geometry.stepX);
    expect(placements[3]).toMatchObject({ page: 0, column: 0, row: 1 });
    expect(placements[9]).toMatchObject({ page: 1, column: 0, row: 0 });
    expect(placements[10]).toMatchObject({ page: 1, column: 1, row: 0 });
    expect(getSheetPlacements(0, geometry)).toEqual([]);
  });

  it("keys the render cache by card, face and overrides", () => {
    const card = { id: "abc" } as Card;
    expect(printEntryCacheKey({ card })).toBe(printEntryCacheKey({ card, quantity: 4 }));
    expect(printEntryCacheKey({ card })).not.toBe(printEntryCacheKey({ card, faceIndex: 1 }));
    expect(printEntryCacheKey({ card })).not.toBe(printEntryCacheKey({ card, overrides: { name: "Autre" } }));
  });
  it("keys custom art by fingerprint and crop, not the whole data URL", () => {
    const card = { id: "abc" } as Card;
    const art = { dataUrl: "data:image/webp;base64," + "A".repeat(5000), zoom: 1.5, offsetX: 0, offsetY: 0 };
    const key = printEntryCacheKey({ card, overrides: { customArt: art } });
    expect(key.length).toBeLessThan(300);
    expect(key).not.toBe(printEntryCacheKey({ card, overrides: { customArt: { ...art, zoom: 2 } } }));
    expect(key).toBe(printEntryCacheKey({ card, overrides: { customArt: { ...art } } }));
  });
});
