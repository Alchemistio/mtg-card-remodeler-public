import { describe, expect, it } from "vitest";
import type { Card } from "./model";
import { cardFamily, fesensCapturePixelRatio, selectRenderEngine, summarizeRenderEngines } from "./renderEngine";

const base: Card = {
  id: "test", name: "Carte test", manaCost: "{1}{G}", cmc: 2, typeLine: "Créature — Elfe",
  oracleText: "Piétinement", colors: ["G"], colorIdentity: ["G"], keywords: [], power: "2",
  toughness: "2", rarity: "rare", set: "tst", collectorNumber: "001", language: "fr",
  layout: "normal", source: "scryfall", releasedAt: "2026-01-01"
};

const saga: Card = { ...base, id: "saga", layout: "saga", typeLine: "Enchantement — saga",
  oracleText: "I — Créez un jeton.\nII — Piochez une carte.\nIII — Détruisez une cible." };
const planeswalker: Card = { ...base, id: "pw", layout: "planeswalker", loyalty: "3",
  oracleText: "+1: Piochez une carte.\n−2: Détruisez une créature." };
const adventure: Card = { ...base, id: "adv", layout: "adventure", name: "Géant // Piétiner", faces: [
  { name: "Géant", manaCost: "{2}{R}", typeLine: "Créature — Géant", oracleText: "Le géant arrive.", power: "4", toughness: "3" },
  { name: "Piétiner", manaCost: "{R}", typeLine: "Éphémère — Aventure", oracleText: "Infligez 2 blessures." }
] };
const transform: Card = { ...base, id: "dfc", layout: "transform", name: "Recto // Verso", faces: [
  { name: "Recto", manaCost: "{U}", typeLine: "Créature — Humain", oracleText: "Vol", power: "1", toughness: "1" },
  { name: "Verso", manaCost: "", typeLine: "Créature — Insecte", oracleText: "Vol, piétinement", power: "3", toughness: "2" }
] };
const modalDfc: Card = { ...transform, id: "mdfc", layout: "modal_dfc" };
const token: Card = { ...base, id: "tok", layout: "token", name: "Soldat", manaCost: "", typeLine: "Créature jeton — Soldat" };

describe("render engine selection (WYSIWYG)", () => {
  it("uses FeSens for the supported families", () => {
    for (const card of [base, saga, planeswalker, adventure]) {
      expect(selectRenderEngine(card).engine).toBe("fesens");
    }
  });

  it("uses FeSens for both faces of transform and modal DFC cards", () => {
    expect(selectRenderEngine(transform, {}, 0).engine).toBe("fesens");
    expect(selectRenderEngine(transform, {}, 1).engine).toBe("fesens");
    expect(selectRenderEngine(modalDfc, {}, 1).engine).toBe("fesens");
    expect(cardFamily(transform)).toBe("transformable");
    expect(cardFamily(modalDfc)).toBe("recto-verso modal");
  });

  it("falls back to the local renderer with an explicit reason", () => {
    for (const layout of ["split", "battle", "class", "meld", "planar", "scheme", "vanguard"]) {
      const selection = selectRenderEngine({ ...base, layout });
      expect(selection.engine).toBe("local");
      expect(selection.reason).toContain(layout);
    }
    const tokenSelection = selectRenderEngine(token);
    expect(tokenSelection.engine).toBe("local");
    expect(tokenSelection.family).toBe("jeton");
    expect(tokenSelection.reason).toContain("jeton");
  });

  it("keeps custom frame presets on the local renderer", () => {
    const selection = selectRenderEngine(base, { framePreset: "blue" });
    expect(selection.engine).toBe("local");
    expect(selection.reason).toContain("preset");
  });

  it("falls back when a supported layout cannot be parsed", () => {
    const brokenSaga = { ...saga, oracleText: "Texte sans chapitres." };
    const selection = selectRenderEngine(brokenSaga);
    expect(selection.engine).toBe("local");
    expect(selection.reason).toContain("non convertibles");
  });

  it("summarizes copies per engine and lists local fallbacks once", () => {
    const summary = summarizeRenderEngines([
      { card: base, quantity: 4 },
      { card: saga, quantity: 1 },
      { card: token, quantity: 3 },
      { card: token, quantity: 2 },
      { card: { ...base, id: "split", layout: "split", name: "Feu // Glace" }, quantity: 1 }
    ]);
    expect(summary.fesensCopies).toBe(5);
    expect(summary.localCopies).toBe(6);
    expect(summary.localCards.map(item => item.name)).toEqual(["Soldat", "Feu // Glace"]);
  });

  it("computes a clamped capture pixel ratio from the print width", () => {
    expect(fesensCapturePixelRatio(672)).toBe(1);
    expect(fesensCapturePixelRatio(1500)).toBeCloseTo(1500 / 672); // 63,5 mm à 600 DPI
    expect(fesensCapturePixelRatio(3000)).toBeCloseTo(3000 / 672); // 1200 DPI
    expect(fesensCapturePixelRatio(100000)).toBe(6);
    expect(fesensCapturePixelRatio(0)).toBe(1);
  });
});
