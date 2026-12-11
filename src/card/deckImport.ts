import { normalizeScryfallCard, type Card, type ScryfallCard } from "./model";

export type DeckBoard = "main" | "commander" | "sideboard" | "companion" | "maybeboard" | "tokens";
export interface DeckLine {
  id: string;
  name: string;
  quantity: number;
  board: DeckBoard;
  set?: string;
  collectorNumber?: string;
  language?: string;
  /** Numéro de ligne (1-based) dans le texte/fichier d'origine, si connu. */
  lineNumber?: number;
  /** Ligne d'origine, pour les messages d'erreur. */
  raw?: string;
}
/** Erreur d'analyse d'une ligne précise : l'import continue sans elle. */
export interface DeckParseError {
  lineNumber: number;
  raw: string;
  reason: string;
}
export interface ImportedDeck {
  name: string;
  source?: string;
  lines: DeckLine[];
  /** Lignes rejetées à l'analyse, avec numéro et raison (MVP-2). */
  errors?: DeckParseError[];
}
export interface ResolvedDeckLine extends DeckLine {
  card?: Card;
  error?: string;
  warning?: string;
}
const makeId = () => `deck-line:${Math.random().toString(36).slice(2, 10)}`;

/** Minuscules sans accents, pour comparer sections et en-têtes FR/EN. */
export function foldText(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

const SECTION_BOARDS: Record<string, DeckBoard> = {
  "sideboard": "sideboard", "side board": "sideboard", "reserve": "sideboard",
  "commander": "commander", "commanders": "commander", "commandant": "commander", "commandants": "commander",
  "companion": "companion", "companions": "companion", "compagnon": "companion",
  "maybeboard": "maybeboard", "maybe board": "maybeboard", "peut-etre": "maybeboard", "a tester": "maybeboard",
  "token": "tokens", "tokens": "tokens", "jeton": "tokens", "jetons": "tokens",
  "mainboard": "main", "main deck": "main", "main": "main", "deck": "main",
  "deck principal": "main", "principal": "main", "bibliotheque": "main"
};

export function boardFromLabel(value: string): DeckBoard | undefined {
  const folded = foldText(value).replace(/[:：]\s*$/, "").replace(/\s+/g, " ");
  if (SECTION_BOARDS[folded]) return SECTION_BOARDS[folded];
  if (/side|reserve/.test(folded)) return "sideboard";
  if (/command/.test(folded)) return "commander";
  if (/companion|compagnon/.test(folded)) return "companion";
  if (/maybe|peut-etre/.test(folded)) return "maybeboard";
  if (/token|jeton/.test(folded)) return "tokens";
  return undefined;
}

/** Nettoie un nom de carte : apostrophes typographiques, espaces, marqueurs foil/tags. */
export function normalizeCardName(raw: string): string {
  return raw
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\s*\*[^*]*\*\s*$/, "") // *F*, *E*, *CMDR*…
    .replace(/\s*[★☆]\s*$/, "")
    .trim();
}

function balanced(value: string): boolean {
  let parens = 0, brackets = 0;
  for (const char of value) {
    if (char === "(") parens += 1;
    else if (char === ")") parens -= 1;
    else if (char === "[") brackets += 1;
    else if (char === "]") brackets -= 1;
    if (parens < 0 || brackets < 0) return false;
  }
  return parens === 0 && brackets === 0;
}

/**
 * Analyse une decklist texte (collage ou fichier TXT).
 * MVP-2 : aucune ligne fautive n'abandonne l'import ; chaque rejet est
 * rapporté dans `errors` avec son numéro de ligne et sa raison.
 */
export function parseDecklist(input: string): ImportedDeck {
  const lines: DeckLine[] = [];
  const errors: DeckParseError[] = [];
  let board: DeckBoard = "main";
  const text = input.replace(/^\ufeff/, "");
  text.split(/\r\n|\r|\n/).forEach((rawLine, index) => {
    const lineNumber = index + 1;
    const fail = (reason: string) => errors.push({ lineNumber, raw: rawLine.trim(), reason });
    let value = rawLine.replace(/\u00a0/g, " ").trim();
    if (!value) return;
    if (value.startsWith("#") || value.startsWith("//")) return; // commentaire
    // Commentaire en fin de ligne : "4 Sol Ring # rampe"
    const hash = value.indexOf(" #");
    if (hash > 0) value = value.slice(0, hash).trim();

    const section = boardFromLabel(value.replace(/\s*\(\d+\)\s*$/, ""));
    if (section && !/^\d/.test(value)) { board = section; return; }

    // Préfixe de section en ligne, style Arena : "SB: 2 Negate"
    let lineBoard = board;
    const prefix = value.match(/^(SB|sideboard|reserve|commander|commandant|companion|compagnon)\s*:\s*(.+)$/i);
    if (prefix) {
      lineBoard = boardFromLabel(prefix[1]) ?? board;
      value = prefix[2].trim();
    }

    if (!balanced(value)) { fail("Parenthèses ou crochets non fermés : ligne illisible."); return; }

    // Quantité : "4 Nom", "4x Nom", "x4 Nom", "4xNom", ou nom seul (= 1).
    let quantity = 1;
    let rest = value;
    const qtyMatch = value.match(/^(?:(\d+)\s*x|x\s*(\d+)|(\d+))\s+(.+)$/i)
      ?? value.match(/^(\d+)x(.+)$/i);
    if (qtyMatch) {
      quantity = Number(qtyMatch[1] ?? qtyMatch[2] ?? qtyMatch[3]);
      rest = (qtyMatch[4] ?? qtyMatch[2] ?? "").trim();
      // Cas "4xNom" : le second motif met le nom en groupe 2.
      if (!qtyMatch[4] && qtyMatch[2] && !/^\d+$/.test(qtyMatch[2])) rest = qtyMatch[2].trim();
    } else if (/^[-+]?[\d.,]+\s*x?\s*$/.test(value) || /^\d+\s*x?\s*$/.test(value)) {
      fail("Quantité sans nom de carte."); return;
    } else if (/^[-+]?(\d*[.,]\d+|\d+)\b/.test(value) && /^[-+]?[\d.,]/.test(value)) {
      fail(`Quantité invalide « ${value.split(/\s+/)[0]} » : un entier positif est attendu.`); return;
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      fail(`Quantité invalide « ${quantity} » : un entier positif est attendu.`); return;
    }
    if (quantity > 999) {
      fail(`Quantité ${quantity} irréaliste (999 maximum) : ligne rejetée plutôt que tronquée.`); return;
    }

    // Tags "[Ramp]", marqueur foil "*F*" (dans n'importe quel ordre), puis
    // référence d'édition "(lea) 161".
    rest = rest.replace(/(\s*\[[^\]]*\])+\s*$/, "").replace(/\s*\*[^*]*\*\s*$/, "")
      .replace(/(\s*\[[^\]]*\])+\s*$/, "").trim();
    let set: string | undefined;
    let collectorNumber: string | undefined;
    const setMatch = rest.match(/\s+\(([a-z0-9]{2,6})\)\s*([a-z0-9]+[a-z★]?)?\s*$/i);
    if (setMatch) {
      set = setMatch[1].toLowerCase();
      collectorNumber = setMatch[2]?.replace("★", "");
      rest = rest.slice(0, setMatch.index).trim();
    }
    const suffix = rest.match(/\s+(?:lang|language|l):([a-z]{2,3})$/i);
    const language = suffix?.[1]?.toLowerCase();
    if (suffix) rest = rest.slice(0, suffix.index).trim();

    const name = normalizeCardName(rest);
    if (!name || !/[a-zà-ÿ]/i.test(name) || name.startsWith("(")) {
      fail("Nom de carte illisible ou absent."); return;
    }
    lines.push({
      id: makeId(), name, quantity, board: lineBoard, set, collectorNumber, language,
      lineNumber, raw: rawLine.trim()
    });
  });
  return { name: "Deck importé", lines, errors };
}

/**
 * Décode un fichier decklist : BOM UTF-8/UTF-16 honorés, UTF-8 strict
 * tenté d'abord, repli Windows-1252 (exports français anciens).
 */
export function decodeDeckText(bytes: Uint8Array): string {
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(bytes);
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder("utf-16be").decode(bytes);
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

function extractDeckId(value: string, host: "moxfield" | "archidekt"): string {
  const url = new URL(value);
  const match = host === "moxfield"
    ? url.pathname.match(/\/decks\/([A-Za-z0-9_-]+)/i)
    : url.pathname.match(/\/decks\/(\d+)/i);
  if (!match) throw new Error("Impossible de lire l'identifiant de ce deck.");
  return match[1];
}

function normalizeMoxfield(payload: any): ImportedDeck {
  const lines: DeckLine[] = [];
  const addBoard = (board: any, type: DeckBoard) => {
    if (!board || typeof board !== "object") return;
    for (const [key, entry] of Object.entries(board) as Array<[string, any]>) {
      const card = entry?.card ?? entry;
      const name = card?.name ?? entry?.name ?? key;
      const quantity = Number(entry?.quantity ?? entry?.count ?? 1);
      if (name && Number.isFinite(quantity) && quantity > 0) lines.push({
        id: makeId(), name, quantity, board: type,
        set: card?.set ?? card?.setCode,
        collectorNumber: card?.cn ?? card?.collector_number,
        language: card?.language
      });
    }
  };
  addBoard(payload.commanders, "commander");
  addBoard(payload.companions, "companion");
  addBoard(payload.mainboard, "main");
  addBoard(payload.sideboard, "sideboard");
  addBoard(payload.maybeboard, "maybeboard");
  return { name: payload.name || "Deck Moxfield", source: "Moxfield", lines, errors: [] };
}

function normalizeArchidekt(payload: any): ImportedDeck {
  const lines: DeckLine[] = [];
  const included = new Map<string, boolean>((payload.categories ?? []).map((c: any) => [c.name, c.includedInDeck !== false]));
  for (const entry of payload.cards ?? []) {
    const categories: string[] = entry.categories ?? [];
    if (categories.length && included.size && !categories.some(c => included.get(c) !== false)) continue;
    const name = entry.card?.oracleCard?.name ?? entry.card?.name ?? entry.name;
    const quantity = Number(entry.quantity ?? entry.qty ?? 1);
    if (!name || !Number.isFinite(quantity) || quantity <= 0) continue;
    const category = categories.join(" ").toLowerCase();
    const board: DeckBoard = /commander/.test(category) ? "commander" : /sideboard/.test(category) ? "sideboard" : /maybeboard/.test(category) ? "maybeboard" : /companion/.test(category) ? "companion" : "main";
    const printing = entry.card?.edition ?? entry.card?.set;
    lines.push({ id: makeId(), name, quantity, board, set: printing?.editioncode ?? printing?.code, collectorNumber: entry.card?.collectorNumber });
  }
  return { name: payload.name || "Deck Archidekt", source: "Archidekt", lines, errors: [] };
}

interface CsvRow { cells: string[]; lineNumber: number; raw: string; }

function detectCsvDelimiter(input: string): string {
  const firstLine = input.replace(/^\ufeff/, "").split(/\r\n|\r|\n/)[0] ?? "";
  const counts = [",", ";", "\t"].map(delimiter => ({
    delimiter, count: firstLine.split(delimiter).length - 1
  }));
  counts.sort((a, b) => b.count - a.count);
  return counts[0].count > 0 ? counts[0].delimiter : ",";
}

function parseCsvRows(input: string): { rows: CsvRow[]; errors: DeckParseError[] } {
  const delimiter = detectCsvDelimiter(input);
  const rows: CsvRow[] = [];
  const errors: DeckParseError[] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let lineNumber = 1;
  let rowStartLine = 1;
  let raw = "";
  const pushRow = () => {
    row.push(cell.trim()); cell = "";
    if (row.some(value => value.length)) rows.push({ cells: row, lineNumber: rowStartLine, raw: raw.trim() });
    row = []; raw = "";
  };
  const text = input.replace(/^\ufeff/, "");
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === '"') {
      raw += char;
      if (quoted && text[i + 1] === '"') { cell += '"'; raw += '"'; i += 1; }
      else quoted = !quoted;
    } else if (char === delimiter && !quoted) {
      raw += char;
      row.push(cell.trim()); cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      pushRow();
      lineNumber += 1;
      rowStartLine = lineNumber;
    } else {
      if (char === "\n") lineNumber += 1;
      raw += char;
      cell += char;
    }
  }
  if (quoted) {
    errors.push({
      lineNumber: rowStartLine, raw: raw.trim(),
      reason: "Guillemet non fermé dans le CSV : ligne rejetée, le reste du fichier est importé."
    });
  } else {
    pushRow();
  }
  return { rows, errors };
}

/**
 * CSV decklist : virgule, point-virgule (Excel français) ou tabulation ;
 * en-têtes anglais ou français ; erreurs ligne par ligne (MVP-2).
 */
export function parseCsvDecklist(input: string): ImportedDeck {
  const { rows, errors } = parseCsvRows(input);
  if (!rows.length) return { name: "Deck CSV", lines: [], errors };
  const header = rows[0].cells.map(value => foldText(value).replace(/[^a-z0-9]/g, ""));
  const findColumn = (patterns: RegExp[]) => header.findIndex(value => patterns.some(pattern => pattern.test(value)));
  const nameColumn = findColumn([/^name$/, /^cardname$/, /^card$/, /^nom$/, /^nomcarte$/, /^carte$/]);
  const quantityColumn = findColumn([/^qty$/, /^quantity$/, /^count$/, /^amount$/, /^quantite$/, /^nombre$/, /^qte$/]);
  const setColumn = findColumn([/^set$/, /^setcode$/, /^edition$/, /^expansion$/, /^extension$/, /^codeextension$/]);
  const collectorColumn = findColumn([/^collectornumber$/, /^collector$/, /^number$/, /^cn$/, /^numero$/, /^numerocollection$/]);
  const boardColumn = findColumn([/^board$/, /^section$/, /^category$/, /^categorie$/, /^zone$/]);
  const languageColumn = findColumn([/^language$/, /^lang$/, /^langue$/]);
  const hasHeader = nameColumn >= 0;
  const dataRows = hasHeader ? rows.slice(1) : rows;
  const lines: DeckLine[] = [];
  for (const { cells: row, lineNumber, raw } of dataRows) {
    const fail = (reason: string) => errors.push({ lineNumber, raw, reason });
    // Sans en-tête : "quantité,nom" ou nom seul en première colonne.
    const name = normalizeCardName((hasHeader ? row[nameColumn] : row[1] ?? row[0]) ?? "");
    const quantityValue = hasHeader
      ? (quantityColumn >= 0 ? row[quantityColumn] : "1")
      : (row[1] !== undefined ? row[0] : "1");
    if (!name || !/[a-zà-ÿ]/i.test(name) || name.startsWith("(")) { fail("Nom de carte absent ou illisible dans le CSV."); continue; }
    const quantity = Number(String(quantityValue ?? "1").replace(/\s*x\s*$/i, "").replace(/^x\s*/i, ""));
    if (!Number.isInteger(quantity) || quantity <= 0) {
      fail(`Quantité invalide « ${quantityValue} » : un entier positif est attendu.`); continue;
    }
    if (quantity > 999) { fail(`Quantité ${quantity} irréaliste (999 maximum).`); continue; }
    const boardValue = hasHeader && boardColumn >= 0 ? row[boardColumn] ?? "" : "";
    lines.push({
      id: makeId(), name, quantity,
      board: boardFromLabel(boardValue) ?? "main",
      set: hasHeader && setColumn >= 0 ? row[setColumn]?.toLowerCase() || undefined : undefined,
      collectorNumber: hasHeader && collectorColumn >= 0 ? row[collectorColumn] || undefined : undefined,
      language: hasHeader && languageColumn >= 0 ? row[languageColumn]?.toLowerCase() || undefined : undefined,
      lineNumber, raw
    });
  }
  errors.sort((a, b) => a.lineNumber - b.lineNumber);
  return { name: "Deck CSV", lines, errors };
}

export async function importDeckUrl(value: string, signal?: AbortSignal): Promise<ImportedDeck> {
  const url = new URL(value.trim());
  if (url.protocol !== "https:") throw new Error("Les liens de deck doivent utiliser HTTPS.");
  if (url.hostname === "moxfield.com" || url.hostname.endsWith(".moxfield.com")) {
    const id = extractDeckId(value, "moxfield");
    const response = await fetch(`https://api2.moxfield.com/v3/decks/all/${encodeURIComponent(id)}`, {
      signal, headers: { Accept: "application/json", "User-Agent": "MTGCardRemodeller/0.3 (personal deck importer)" }
    });
    if (!response.ok) throw new Error(response.status === 403 ? "Moxfield bloque cette requête depuis l'application. Exporte la liste en texte depuis Moxfield puis colle-la ici." : `Import Moxfield impossible (${response.status}).`);
    const deck = normalizeMoxfield(await response.json());
    if (!deck.lines.length) throw new Error("Aucune carte trouvée dans ce deck Moxfield.");
    return deck;
  }
  if (url.hostname === "archidekt.com" || url.hostname.endsWith(".archidekt.com")) {
    const id = extractDeckId(value, "archidekt");
    const response = await fetch(`https://archidekt.com/api/decks/${id}/`, { signal, headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`Import Archidekt impossible (${response.status}). Tu peux aussi coller la decklist exportée en texte.`);
    const deck = normalizeArchidekt(await response.json());
    if (!deck.lines.length) throw new Error("Aucune carte trouvée dans ce deck Archidekt.");
    return deck;
  }
  throw new Error("Lien non pris en charge. Utilise un lien public Moxfield/Archidekt ou colle une decklist.");
}

function nameMatches(card: Card, requested: string): boolean {
  const wanted = foldText(requested);
  if (foldText(card.name) === wanted) return true;
  return (card.faces ?? []).some(face => foldText(face.name) === wanted);
}

async function resolveChunk(lines: DeckLine[], defaultLanguage: string, signal?: AbortSignal): Promise<ResolvedDeckLine[]> {
  const identifiers = lines.map(line => line.set && line.collectorNumber
    ? { set: line.set, collector_number: line.collectorNumber }
    : { name: line.name });
  const response = await fetch("https://api.scryfall.com/cards/collection", {
    method: "POST", signal,
    headers: { Accept: "application/json", "Content-Type": "application/json", "User-Agent": "MTGCardRemodeller/0.3 (personal deck importer)" },
    body: JSON.stringify({ identifiers })
  });
  if (!response.ok) throw new Error(`Scryfall n'a pas pu résoudre le lot de cartes (${response.status}).`);
  const payload = await response.json() as { data: ScryfallCard[]; not_found: Array<Record<string, string>> };
  const cards = payload.data.map(normalizeScryfallCard);
  return lines.map((line) => {
    const matches = cards.filter(card => nameMatches(card, line.name));
    const preferredLanguage = line.language ?? defaultLanguage;
    if (line.set && line.collectorNumber) {
      const found = cards.find(card => card.set === line.set && card.collectorNumber === line.collectorNumber);
      if (found) {
        return nameMatches(found, line.name)
          ? { ...line, card: found }
          : { ...line, card: found, warning: `L'édition ${line.set.toUpperCase()} n° ${line.collectorNumber} correspond à « ${found.name} », pas à « ${line.name} » : vérifie la ligne.` };
      }
      return { ...line, error: `Édition introuvable dans Scryfall : ${line.set.toUpperCase()} n° ${line.collectorNumber}. Vérifie le code d'extension et le numéro.` };
    }
    if (!matches.length) {
      return { ...line, error: "Carte introuvable dans Scryfall. Vérifie l'orthographe du nom (anglais ou français) ou précise l'édition." };
    }
    // Ambiguïté réelle : plusieurs cartes différentes (oracle distinct)
    // portent ce nom. Plusieurs impressions de la même carte, non.
    const oracleIds = new Set(matches.map(card => card.oracleId ?? card.name));
    if (oracleIds.size > 1) {
      const names = [...new Set(matches.map(card => card.name))].join(" », « ");
      return { ...line, error: `Nom ambigu : « ${names} » correspondent. Précise l'édition, par exemple « ${line.name} (lea) 161 ».` };
    }
    const found = matches.find(card => card.language === preferredLanguage) ?? matches[0];
    return { ...line, card: found };
  });
}

export async function resolveDeckLines(lines: DeckLine[], defaultLanguage = "fr", signal?: AbortSignal, onProgress?: (done: number, total: number) => void): Promise<ResolvedDeckLine[]> {
  const result: ResolvedDeckLine[] = [];
  for (let i = 0; i < lines.length; i += 75) {
    if (signal?.aborted) throw new DOMException("Import annulé.", "AbortError");
    const chunk = lines.slice(i, i + 75);
    try {
      result.push(...await resolveChunk(chunk, defaultLanguage, signal));
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") throw err;
      // Un lot en échec (réseau, 429…) ne perd pas les autres lots :
      // ses lignes sont marquées en erreur, le reste continue (MVP-2).
      const reason = err instanceof Error ? err.message : "Résolution Scryfall impossible.";
      result.push(...chunk.map(line => ({ ...line, error: `${reason} Réessaie l'import pour ces lignes.` })));
    }
    onProgress?.(Math.min(i + chunk.length, lines.length), lines.length);
    if (i + 75 < lines.length) await new Promise(resolve => setTimeout(resolve, 120));
  }
  return result;
}
