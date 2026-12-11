import { describe, expect, it } from "vitest";
import { decodeDeckText, parseCsvDecklist, parseDecklist } from "./deckImport";

describe("decklist parser", () => {
  it("parses quantities, set/collector references and board sections", () => {
    const deck = parseDecklist("4 Lightning Bolt (lea) 161\n1 Sol Ring\n\nSideboard\n2 Negate");
    expect(deck.lines).toHaveLength(3);
    expect(deck.lines[0]).toMatchObject({ quantity: 4, name: "Lightning Bolt", set: "lea", collectorNumber: "161", board: "main", lineNumber: 1 });
    expect(deck.lines[2]).toMatchObject({ quantity: 2, name: "Negate", board: "sideboard", lineNumber: 5 });
    expect(deck.errors).toEqual([]);
  });
  it("supports Arena-style x quantities and language suffixes", () => {
    const deck = parseDecklist("1x Sol Ring\n2 Counterspell lang:fr");
    expect(deck.lines[0].quantity).toBe(1);
    expect(deck.lines[1]).toMatchObject({ name: "Counterspell", language: "fr", quantity: 2 });
  });
  it("accepts x4, 4xNom, bare names, foil markers and tags", () => {
    const deck = parseDecklist("x4 Lightning Bolt\n4xCounterspell\nSol Ring\n1 Arcane Signet (cmm) 366 *F* [Ramp]");
    expect(deck.errors).toEqual([]);
    expect(deck.lines.map(line => [line.quantity, line.name])).toEqual([
      [4, "Lightning Bolt"], [4, "Counterspell"], [1, "Sol Ring"], [1, "Arcane Signet"]
    ]);
    expect(deck.lines[3]).toMatchObject({ set: "cmm", collectorNumber: "366" });
  });
  it("understands French sections, SB: prefixes and comments", () => {
    const deck = parseDecklist([
      "# mon deck",
      "Commandant :",
      "1 Atraxa, Praetors' Voice",
      "Deck principal",
      "1 Sol Ring # rampe",
      "// commentaire",
      "Réserve",
      "2 Negate",
      "SB: 1 Duress",
      "Jetons",
      "1 Treasure"
    ].join("\n"));
    expect(deck.errors).toEqual([]);
    expect(deck.lines.map(line => [line.name, line.board])).toEqual([
      ["Atraxa, Praetors' Voice", "commander"],
      ["Sol Ring", "main"],
      ["Negate", "sideboard"],
      ["Duress", "sideboard"],
      ["Treasure", "tokens"]
    ]);
  });
  it("keeps double-faced names and curly apostrophes readable", () => {
    const deck = parseDecklist("1 Delver of Secrets // Insectile Aberration\n1 Lim-Dûl’s Vault");
    expect(deck.errors).toEqual([]);
    expect(deck.lines[0].name).toBe("Delver of Secrets // Insectile Aberration");
    expect(deck.lines[1].name).toBe("Lim-Dûl's Vault");
  });
  it("reports bad lines with numbers and reasons without dropping the rest", () => {
    const deck = parseDecklist([
      "4 Lightning Bolt",
      "0 Sol Ring",
      "-1 Counterspell",
      "4.5 Negate",
      "2000 Island",
      "4",
      "3 (lea) 161",
      "2 Arcane Signet (cmm",
      "1 Command Tower"
    ].join("\n"));
    expect(deck.lines.map(line => line.name)).toEqual(["Lightning Bolt", "Command Tower"]);
    expect(deck.errors?.map(error => error.lineNumber)).toEqual([2, 3, 4, 5, 6, 7, 8]);
    expect(deck.errors?.[0].reason).toMatch(/Quantité invalide/);
    expect(deck.errors?.[3].reason).toMatch(/irréaliste/);
    expect(deck.errors?.[4].reason).toMatch(/sans nom/);
    expect(deck.errors?.[6].reason).toMatch(/non fermés/);
    expect(deck.errors?.[0].raw).toBe("0 Sol Ring");
  });
  it("handles BOM, CRLF and blank lines", () => {
    const deck = parseDecklist("\ufeff1 Sol Ring\r\n\r\n2 Island\r\n");
    expect(deck.lines).toHaveLength(2);
    expect(deck.errors).toEqual([]);
  });
});

describe("CSV decklist parser", () => {
  it("supports quoted names, set codes and quantities", () => {
    const deck = parseCsvDecklist('Quantity,Name,Set,Collector Number,Board\n2,"Urza, Lord High Artificer",mh1,75,Mainboard\n1,Sol Ring,cmm,392,Commander');
    expect(deck.lines).toHaveLength(2);
    expect(deck.lines[0]).toMatchObject({ quantity: 2, name: "Urza, Lord High Artificer", set: "mh1", collectorNumber: "75", board: "main", lineNumber: 2 });
    expect(deck.lines[1]).toMatchObject({ quantity: 1, name: "Sol Ring", board: "commander" });
  });
  it("supports French Excel semicolons and French headers", () => {
    const deck = parseCsvDecklist("Quantité;Nom;Extension;Numéro;Section\n4;Foudre;lea;161;Réserve\n1;Anneau solaire;cmm;392;Commandant");
    expect(deck.errors).toEqual([]);
    expect(deck.lines[0]).toMatchObject({ quantity: 4, name: "Foudre", set: "lea", collectorNumber: "161", board: "sideboard" });
    expect(deck.lines[1]).toMatchObject({ quantity: 1, board: "commander" });
  });
  it("reports invalid CSV rows per line and keeps valid ones", () => {
    const deck = parseCsvDecklist("Quantity,Name\n2,Sol Ring\nabc,Counterspell\n0,Negate\n3,\n1,Island");
    expect(deck.lines.map(line => line.name)).toEqual(["Sol Ring", "Island"]);
    expect(deck.errors?.map(error => error.lineNumber)).toEqual([3, 4, 5]);
    expect(deck.errors?.[0].reason).toMatch(/Quantité invalide/);
    expect(deck.errors?.[2].reason).toMatch(/Nom de carte absent/);
  });
  it("reports unclosed quoted fields as a line error instead of aborting", () => {
    const deck = parseCsvDecklist('Quantity,Name\n1,Sol Ring\n1,"Unclosed');
    expect(deck.lines.map(line => line.name)).toEqual(["Sol Ring"]);
    expect(deck.errors).toHaveLength(1);
    expect(deck.errors?.[0]).toMatchObject({ lineNumber: 3 });
    expect(deck.errors?.[0].reason).toMatch(/Guillemet non fermé/);
  });
  it("accepts headerless quantity,name rows", () => {
    const deck = parseCsvDecklist("4,Lightning Bolt\n1,Sol Ring");
    expect(deck.lines.map(line => [line.quantity, line.name])).toEqual([[4, "Lightning Bolt"], [1, "Sol Ring"]]);
  });
});

describe("deck file decoding", () => {
  it("decodes UTF-8, UTF-16LE BOM and Windows-1252 fallback", () => {
    expect(decodeDeckText(new TextEncoder().encode("1 Foudre"))).toBe("1 Foudre");
    const utf16 = new Uint8Array([0xff, 0xfe, 0x31, 0x00, 0x20, 0x00, 0xe9, 0x00]);
    expect(decodeDeckText(utf16)).toBe("1 é");
    // 0xe9 seul n'est pas de l'UTF-8 valide : repli Windows-1252.
    expect(decodeDeckText(new Uint8Array([0x31, 0x20, 0xe9]))).toBe("1 é");
  });
});
