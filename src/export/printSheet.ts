import type { Card } from "../card/model";
import { renderCardSvg } from "../card/renderer";
import type { CardOverrides } from "../card/customization";
import { toFeSensProps } from "../card/mtgCardAdapter";
import { selectRenderEngine, summarizeRenderEngines, type RenderEngineSummary } from "../card/renderEngine";
import { captureFeSensCardPng } from "./fesensCapture";

export type PaperPreset = "A4" | "A3" | "Letter" | "Legal" | "Custom";
export interface PrintSheetSettings {
  paper: PaperPreset;
  customWidthMm: number;
  customHeightMm: number;
  orientation: "portrait" | "landscape";
  marginTopMm: number;
  marginRightMm: number;
  marginBottomMm: number;
  marginLeftMm: number;
  gutterMm: number;
  columns: number;
  rows: number;
  cardWidthMm: number;
  cardHeightMm: number;
  bleedMm: number;
  cropMarks: boolean;
  dpi: number;
  centerGrid: boolean;
}
export const DEFAULT_PRINT_SETTINGS: PrintSheetSettings = {
  paper: "A4", customWidthMm: 210, customHeightMm: 297, orientation: "portrait",
  marginTopMm: 2, marginRightMm: 2, marginBottomMm: 2, marginLeftMm: 2,
  gutterMm: 1, columns: 3, rows: 3, cardWidthMm: 63.5, cardHeightMm: 88.9,
  bleedMm: 1, cropMarks: true, dpi: 600, centerGrid: true
};
const PAPER: Record<Exclude<PaperPreset, "Custom">, [number, number]> = {
  A4: [210, 297], A3: [297, 420], Letter: [215.9, 279.4], Legal: [215.9, 355.6]
};
export interface SheetGeometry {
  pageWidthMm: number; pageHeightMm: number; columns: number; rows: number;
  cardWidthMm: number; cardHeightMm: number; startX: number; startY: number;
  stepX: number; stepY: number; cardsPerPage: number;
}
export function getSheetGeometry(settings: PrintSheetSettings): SheetGeometry {
  let [pageWidthMm, pageHeightMm] = settings.paper === "Custom"
    ? [settings.customWidthMm, settings.customHeightMm] : PAPER[settings.paper];
  if (settings.orientation === "landscape") [pageWidthMm, pageHeightMm] = [pageHeightMm, pageWidthMm];
  const columns = Math.max(1, Math.min(12, Math.floor(settings.columns)));
  const rows = Math.max(1, Math.min(12, Math.floor(settings.rows)));
  const cardWidthMm = Math.max(10, settings.cardWidthMm);
  const cardHeightMm = Math.max(10, settings.cardHeightMm);
  const gutter = Math.max(0, settings.gutterMm);
  const bleed = Math.max(0, Math.min(5, settings.bleedMm));
  const gridWidth = columns * (cardWidthMm + bleed * 2) + (columns - 1) * gutter;
  const gridHeight = rows * (cardHeightMm + bleed * 2) + (rows - 1) * gutter;
  const usableWidth = pageWidthMm - settings.marginLeftMm - settings.marginRightMm;
  const usableHeight = pageHeightMm - settings.marginTopMm - settings.marginBottomMm;
  if (gridWidth > usableWidth + 0.01 || gridHeight > usableHeight + 0.01) {
    throw new Error("La grille ne tient pas dans le papier choisi. Réduis les cartes, les marges ou le nombre de colonnes/lignes.");
  }
  const startX = (settings.centerGrid
    ? settings.marginLeftMm + (usableWidth - gridWidth) / 2
    : settings.marginLeftMm) + bleed;
  const startY = (settings.centerGrid
    ? settings.marginTopMm + (usableHeight - gridHeight) / 2
    : settings.marginTopMm) + bleed;
  return { pageWidthMm, pageHeightMm, columns, rows, cardWidthMm, cardHeightMm, startX, startY, stepX: cardWidthMm + bleed * 2 + gutter, stepY: cardHeightMm + bleed * 2 + gutter, cardsPerPage: columns * rows };
}
export interface PrintSheetEntry {
  card: Card;
  quantity?: number;
  overrides?: CardOverrides;
  /** Face to print for transform / modal DFC cards (default: front). */
  faceIndex?: number;
}

export interface PrintSheetReport extends RenderEngineSummary {
  /** Cards whose FeSens capture failed and fell back to the local renderer. */
  captureFallbacks: Array<{ name: string; reason: string }>;
  pages: number;
  totalCopies: number;
}

/** Cache identity of a rendered card: same card, face and overrides only. */
export function printEntryCacheKey(entry: PrintSheetEntry): string {
  const overrides = entry.overrides ?? {};
  // L'illustration personnalisée pèse des centaines de Ko en data URL :
  // la clé n'en garde qu'une empreinte (longueur + hash simple).
  const art = overrides.customArt;
  const artKey = art ? `${art.dataUrl.length}:${[...art.dataUrl].reduce((hash, char) => ((hash * 31) + char.charCodeAt(0)) >>> 0, 7)}:${art.zoom}:${art.offsetX}:${art.offsetY}` : "";
  return JSON.stringify([entry.card.id, entry.faceIndex ?? 0, { ...overrides, customArt: artKey || undefined }]);
}

export interface SheetPlacement {
  index: number; page: number; column: number; row: number; x: number; y: number;
}

/** Pure placement plan for `count` card copies on the sheet geometry. */
export function getSheetPlacements(count: number, geometry: SheetGeometry): SheetPlacement[] {
  return Array.from({ length: Math.max(0, count) }, (_, index) => {
    const slot = index % geometry.cardsPerPage;
    const column = slot % geometry.columns;
    const row = Math.floor(slot / geometry.columns);
    return {
      index,
      page: Math.floor(index / geometry.cardsPerPage),
      column,
      row,
      x: geometry.startX + column * geometry.stepX,
      y: geometry.startY + row * geometry.stepY
    };
  });
}

async function dataUrlToCanvas(dataUrl: string, width: number, height: number): Promise<HTMLCanvasElement> {
  const image = new Image();
  image.src = dataUrl;
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("Image de carte illisible."));
  });
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas indisponible.");
  context.drawImage(image, 0, 0, width, height);
  return canvas;
}

async function localImageForCard(card: Card, faceIndex: number, dpi: number, bleedMm: number, cardWidthMm: number, cardHeightMm: number, overrides: CardOverrides = {}): Promise<string> {
  const svg = renderCardSvg(card, faceIndex, overrides);
  const matches = [...svg.matchAll(/<image\b[^>]*href="([^"]+)"/g)];
  let output = svg;
  for (const match of matches) {
    const href = match[1].replace(/&amp;/g, "&");
    if (href.startsWith("data:")) continue;
    const response = await fetch(href, { mode: "cors" });
    if (!response.ok) throw new Error(`Impossible de charger l'illustration de ${card.name}.`);
    const blobData = await response.blob();
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Image illisible."));
      reader.onerror = () => reject(new Error("Image illisible."));
      reader.readAsDataURL(blobData);
    });
    output = output.replace(match[1], data);
  }
  const blob = new Blob([output], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const image = new Image();
  try {
    image.src = url;
    await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error(`Le rendu de ${card.name} a échoué.`)); });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(settingsDpiWidth(cardWidthMm, dpi));
    canvas.height = Math.round(settingsDpiWidth(cardHeightMm, dpi));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas indisponible.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return createBleed(canvas, Math.round(bleedMm / 25.4 * dpi)).toDataURL("image/png");
  } finally { URL.revokeObjectURL(url); }
}
function settingsDpiWidth(mm: number, dpi: number) { return mm / 25.4 * dpi; }
function createBleed(source: HTMLCanvasElement, pixels: number): HTMLCanvasElement {
  if (pixels <= 0) return source;
  const canvas = document.createElement("canvas");
  canvas.width = source.width + pixels * 2; canvas.height = source.height + pixels * 2;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas indisponible pour le fond perdu.");
  context.drawImage(source, pixels, pixels);
  const inset = Math.min(12, Math.floor(Math.min(source.width, source.height) / 20));
  context.drawImage(source, 0, inset, source.width, 1, pixels, 0, source.width, pixels);
  context.drawImage(source, 0, source.height - inset - 1, source.width, 1, pixels, pixels + source.height, source.width, pixels);
  context.drawImage(source, inset, 0, 1, source.height, 0, pixels, pixels, source.height);
  context.drawImage(source, source.width - inset - 1, 0, 1, source.height, pixels + source.width, pixels, pixels, source.height);
  context.drawImage(source, inset, inset, 1, 1, 0, 0, pixels, pixels);
  context.drawImage(source, source.width - inset - 1, inset, 1, 1, pixels + source.width, 0, pixels, pixels);
  context.drawImage(source, inset, source.height - inset - 1, 1, 1, 0, pixels + source.height, pixels, pixels);
  context.drawImage(source, source.width - inset - 1, source.height - inset - 1, 1, 1, pixels + source.width, pixels + source.height, pixels, pixels);
  return canvas;
}
/**
 * Render one deck entry at print resolution with the same engine as the
 * editor preview (MVP-1 WYSIWYG): FeSens capture when the adapter maps the
 * card, local SVG otherwise. A failed FeSens capture falls back to the
 * local renderer and is reported, never silently swallowed.
 */
async function imageForEntry(
  entry: PrintSheetEntry,
  dpi: number,
  bleedMm: number,
  cardWidthMm: number,
  cardHeightMm: number,
  captureFallbacks: Array<{ name: string; reason: string }>
): Promise<string> {
  const faceIndex = entry.faceIndex ?? 0;
  const overrides = entry.overrides ?? {};
  const selection = selectRenderEngine(entry.card, overrides, faceIndex);
  if (selection.engine === "fesens") {
    const props = toFeSensProps(entry.card, faceIndex, overrides);
    if (props) {
      try {
        const targetWidthPx = Math.round(settingsDpiWidth(cardWidthMm, dpi));
        const targetHeightPx = Math.round(settingsDpiWidth(cardHeightMm, dpi));
        const captured = await captureFeSensCardPng(props, targetWidthPx, overrides.fontSize, overrides.customArt);
        const canvas = await dataUrlToCanvas(captured, targetWidthPx, targetHeightPx);
        return createBleed(canvas, Math.round(bleedMm / 25.4 * dpi)).toDataURL("image/png");
      } catch (err) {
        captureFallbacks.push({
          name: entry.card.faces?.[faceIndex]?.name ?? entry.card.name,
          reason: err instanceof Error ? err.message : "capture FeSens impossible"
        });
      }
    }
  }
  return localImageForCard(entry.card, faceIndex, dpi, bleedMm, cardWidthMm, cardHeightMm, overrides);
}

function addMarks(pdf: any, x: number, y: number, width: number, height: number, bleed: number) {
  const gap = Math.max(1, bleed + 1.2);
  const len = 3;
  const left = x, right = x + width, top = y, bottom = y + height;
  pdf.setDrawColor(15, 15, 15); pdf.setLineWidth(0.12);
  for (const xx of [left, right]) {
    pdf.line(xx, top - bleed - gap, xx, top - bleed - gap - len);
    pdf.line(xx, bottom + bleed + gap, xx, bottom + bleed + gap + len);
  }
  for (const yy of [top, bottom]) {
    pdf.line(left - bleed - gap, yy, left - bleed - gap - len, yy);
    pdf.line(right + bleed + gap, yy, right + bleed + gap + len, yy);
  }
}
export async function exportPrintSheetPdf(
  cards: PrintSheetEntry[],
  settings: PrintSheetSettings,
  onProgress?: (done: number, total: number) => void,
  /** Progression de la capture, par carte distincte (MVP-2) : la phase lente. */
  onCaptureProgress?: (done: number, total: number, name: string) => void
): Promise<PrintSheetReport> {
  const geometry = getSheetGeometry(settings);
  const expanded = cards.flatMap(entry => Array.from({ length: Math.max(1, Math.min(999, entry.quantity ?? 1)) }, () => entry));
  if (!expanded.length) throw new Error("Ajoute au moins une carte avant l'export.");
  const summary = summarizeRenderEngines(cards);
  const captureFallbacks: Array<{ name: string; reason: string }> = [];

  // Render each distinct card once (same id + face + overrides), sequentially
  // to bound memory: a 1200 DPI capture is a ~3000 × 4200 canvas.
  const unique = new Map<string, PrintSheetEntry>();
  for (const entry of cards) unique.set(printEntryCacheKey(entry), entry);
  const images = new Map<string, string>();
  onProgress?.(0, expanded.length);
  let captured = 0;
  onCaptureProgress?.(0, unique.size, "");
  for (const [key, entry] of unique) {
    const name = entry.card.faces?.[entry.faceIndex ?? 0]?.name ?? entry.card.name;
    onCaptureProgress?.(captured, unique.size, name);
    images.set(key, await imageForEntry(entry, settings.dpi, Math.max(0, Math.min(5, settings.bleedMm)), geometry.cardWidthMm, geometry.cardHeightMm, captureFallbacks));
    captured += 1;
    onCaptureProgress?.(captured, unique.size, name);
    // Laisser l'interface peindre la progression entre deux captures.
    await new Promise(resolve => setTimeout(resolve, 0));
  }

  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ orientation: settings.orientation, unit: "mm", format: [geometry.pageWidthMm, geometry.pageHeightMm], compress: true });
  const bleed = Math.max(0, Math.min(5, settings.bleedMm));
  const placements = getSheetPlacements(expanded.length, geometry);
  let currentPage = 0;
  for (const placement of placements) {
    const entry = expanded[placement.index];
    const image = images.get(printEntryCacheKey(entry))!;
    while (currentPage < placement.page) {
      pdf.addPage([geometry.pageWidthMm, geometry.pageHeightMm], settings.orientation);
      currentPage += 1;
    }
    pdf.addImage(image, "PNG", placement.x - bleed, placement.y - bleed, geometry.cardWidthMm + bleed * 2, geometry.cardHeightMm + bleed * 2, undefined, "FAST");
    if (settings.cropMarks) addMarks(pdf, placement.x, placement.y, geometry.cardWidthMm, geometry.cardHeightMm, bleed);
    onProgress?.(placement.index + 1, expanded.length);
  }
  pdf.save("mtg-card-remodeller-planche-impression.pdf");
  return {
    ...summary,
    captureFallbacks,
    pages: placements.length ? placements[placements.length - 1].page + 1 : 0,
    totalCopies: expanded.length
  };
}
