import { describe, expect, it } from "vitest";
import { getCachedSearch, listProjects, listSavedCards, saveCachedSearch } from "./library";

// En environnement de test, ni SQLite (Tauri) ni IndexedDB ne sont disponibles.
// Q776 : aucun repli localStorage pour les cartes et les projets.
describe("library storage without SQLite or IndexedDB", () => {
  it("rejects listing saved cards with an explicit French error", async () => {
    await expect(listSavedCards()).rejects.toThrow(/Stockage local indisponible/);
  });

  it("rejects listing projects with an explicit French error", async () => {
    await expect(listProjects()).rejects.toThrow(/Stockage local indisponible/);
  });

  it("treats the Scryfall cache as simply absent", async () => {
    await expect(getCachedSearch("clé-absente")).resolves.toBeNull();
    await expect(saveCachedSearch("clé-absente", [])).resolves.toBeUndefined();
  });
});
