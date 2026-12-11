import { describe, expect, it } from "vitest";
import type { Card } from "./model";
import { createCardProject } from "./customization";
import {
  createLibraryExport, createProjectExport, parseProjectTransfer,
  planProjectImport, serializeProjectTransfer
} from "./projectTransfer";

const card: Card = {
  id: "abc-123", name: "Ours runegriffe", manaCost: "{1}{G}", cmc: 2,
  typeLine: "Créature : ours", oracleText: "Piétinement",
  colors: ["G"], colorIdentity: ["G"], keywords: [], power: "2", toughness: "2",
  rarity: "common", set: "demo", collectorNumber: "001", language: "fr",
  layout: "normal", source: "scryfall",
  imageUrl: "https://cards.scryfall.io/art_crop/front/a/b/abc.jpg"
};

const project = createCardProject(card, {
  name: "Ours de la forêt",
  customArt: {
    dataUrl: "data:image/webp;base64,UklGRg==", fileName: "ours.webp",
    zoom: 1.5, offsetX: 10, offsetY: -5, width: 1200, height: 900
  }
});

describe("export / import JSON de projet (MVP-3)", () => {
  it("aller-retour d'un projet seul, illustration personnalisée incluse", () => {
    const text = serializeProjectTransfer(createProjectExport(project, new Date("2026-12-11T16:00:00Z")));
    const parsed = parseProjectTransfer(text);
    expect(parsed.kind).toBe("project");
    expect(parsed.version).toBe(1);
    expect(parsed.exportedAt).toBe("2026-12-11T16:00:00.000Z");
    expect(parsed.projects).toEqual([project]);
    expect(parsed.projects[0].overrides.customArt?.dataUrl).toBe("data:image/webp;base64,UklGRg==");
    expect(parsed.cards).toEqual([card]);
  });

  it("aller-retour bibliothèque + projets", () => {
    const other = createCardProject({ ...card, id: "def-456", name: "Loup" });
    const parsed = parseProjectTransfer(serializeProjectTransfer(createLibraryExport([card], [project, other])));
    expect(parsed.kind).toBe("library");
    expect(parsed.projects).toHaveLength(2);
    expect(parsed.cards).toHaveLength(1);
  });

  it("rejette un fichier qui n'est pas du JSON", () => {
    expect(() => parseProjectTransfer("pas du json {")).toThrow(/pas du JSON valide/);
  });

  it("rejette un format inconnu", () => {
    expect(() => parseProjectTransfer(JSON.stringify({ format: "autre/chose", version: 1 })))
      .toThrow(/Format inconnu/);
  });

  it("rejette une version future avec un message explicite", () => {
    const future = { ...createProjectExport(project), version: 99 };
    expect(() => parseProjectTransfer(JSON.stringify(future))).toThrow(/Version de sauvegarde non prise en charge \(99\)/);
  });

  it("rejette un contenu structurellement invalide", () => {
    const broken = { ...createProjectExport(project), projects: [{ id: "x" }] };
    expect(() => parseProjectTransfer(JSON.stringify(broken))).toThrow(/Sauvegarde invalide/);
  });

  it("rejette les projets en double dans le fichier", () => {
    const dup = createLibraryExport([card], [project, project]);
    expect(() => parseProjectTransfer(serializeProjectTransfer(dup))).toThrow(/projet en double/);
  });

  it("rejette une illustration personnalisée démesurée", () => {
    const huge = createCardProject(card, {
      customArt: { dataUrl: `data:image/webp;base64,${"A".repeat(2_100_000)}`, zoom: 1, offsetX: 0, offsetY: 0 }
    });
    expect(() => parseProjectTransfer(serializeProjectTransfer(createProjectExport(huge))))
      .toThrow(/illustration personnalisée/);
  });

  it("import sans conflit : tout est ajouté", () => {
    const transfer = parseProjectTransfer(serializeProjectTransfer(createLibraryExport([card], [project])));
    const plan = planProjectImport(transfer, [], [], "duplicate");
    expect(plan.projectsToSave).toEqual([project]);
    expect(plan.replacedProjects).toBe(0);
    expect(plan.duplicatedProjects).toEqual([]);
  });

  it("conflit d'id en mode duplicate : nouvel id, existant préservé", () => {
    const transfer = parseProjectTransfer(serializeProjectTransfer(createProjectExport(project)));
    const plan = planProjectImport(transfer, [card], [project], "duplicate");
    expect(plan.projectsToSave[0].id).toBe(`${project.id}:import`);
    expect(plan.duplicatedProjects).toEqual([{ from: project.id, to: `${project.id}:import` }]);
    expect(plan.refreshedCards).toBe(1);
  });

  it("conflit d'id en mode duplicate répété : suffixes uniques", () => {
    const transfer = parseProjectTransfer(serializeProjectTransfer(createProjectExport(project)));
    const already = { ...project, id: `${project.id}:import` };
    const plan = planProjectImport(transfer, [], [project, already], "duplicate");
    expect(plan.projectsToSave[0].id).toBe(`${project.id}:import-2`);
  });

  it("conflit d'id en mode replace : même id, remplacement compté", () => {
    const transfer = parseProjectTransfer(serializeProjectTransfer(createProjectExport(project)));
    const plan = planProjectImport(transfer, [card], [project], "replace");
    expect(plan.projectsToSave[0].id).toBe(project.id);
    expect(plan.replacedProjects).toBe(1);
    expect(plan.duplicatedProjects).toEqual([]);
  });
});
