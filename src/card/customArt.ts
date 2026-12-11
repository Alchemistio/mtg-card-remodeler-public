/**
 * Illustration locale personnalisée (MVP-2).
 *
 * Choix de stockage : l'image choisie par l'utilisateur est redécodée,
 * redimensionnée à 1600 px maximum sur le grand côté, puis réencodée en
 * WebP (qualité 0,88) ou JPEG si WebP n'est pas disponible, avant d'être
 * stockée en data URL dans les overrides du projet (SQLite / IndexedDB).
 * Une photo typique pèse alors quelques centaines de Ko au lieu de
 * plusieurs Mo ; si le résultat dépasse ~1,4 Mo de data URL, on réencode
 * plus petit / plus compressé. Le zoom et les décalages sont stockés à
 * côté et appliqués au rendu (CSS pour FeSens, transform SVG pour le
 * moteur local), donc aucun recadrage destructif : l'utilisateur peut
 * toujours revenir à l'illustration d'origine ou réajuster.
 */

export interface CustomArt {
  /** Data URL de l'image redimensionnée/compressée. */
  dataUrl: string;
  /** Nom du fichier d'origine, pour l'affichage uniquement. */
  fileName?: string;
  /** Zoom 1 (cover) à 3. */
  zoom: number;
  /** Décalage horizontal en % de la zone d'illustration, -50 à 50. */
  offsetX: number;
  /** Décalage vertical en % de la zone d'illustration, -50 à 50. */
  offsetY: number;
  /** Dimensions stockées, en pixels. */
  width?: number;
  height?: number;
}

export const CUSTOM_ART_MAX_DIMENSION = 1600;
export const CUSTOM_ART_MAX_DATA_URL_CHARS = 1_400_000;
export const CUSTOM_ART_MAX_INPUT_BYTES = 25 * 1024 * 1024;

export function clampCustomArt(art: CustomArt): CustomArt {
  const clamp = (value: number, min: number, max: number, fallback: number) =>
    Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
  return {
    ...art,
    zoom: clamp(art.zoom, 1, 3, 1),
    offsetX: clamp(art.offsetX, -50, 50, 0),
    offsetY: clamp(art.offsetY, -50, 50, 0)
  };
}

export function resizedDimensions(
  width: number,
  height: number,
  maxDimension = CUSTOM_ART_MAX_DIMENSION
): { width: number; height: number } {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new Error("Dimensions d'image invalides.");
  }
  const scale = Math.min(1, maxDimension / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale))
  };
}

/** Poids approximatif en octets d'une data URL base64. */
export function dataUrlByteSize(dataUrl: string): number {
  const comma = dataUrl.indexOf(",");
  if (comma < 0) return dataUrl.length;
  const payload = dataUrl.slice(comma + 1);
  const padding = payload.endsWith("==") ? 2 : payload.endsWith("=") ? 1 : 0;
  return Math.max(0, Math.floor(payload.length * 3 / 4) - padding);
}

export function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} Mo`;
}

/**
 * Transform CSS appliqué à l'<img> d'illustration FeSens. L'image est en
 * object-fit: cover dans son cadre ; zoomer puis décaler en % du cadre
 * donne le recadrage simple demandé, sans modifier l'image stockée.
 */
export function customArtCssTransform(art: CustomArt): string {
  const { zoom, offsetX, offsetY } = clampCustomArt(art);
  return `translate(${offsetX}%, ${offsetY}%) scale(${zoom})`;
}

/**
 * Applique le recadrage à l'image d'illustration d'un rendu FeSens déjà
 * dans le DOM (aperçu éditeur ou scène de capture hors écran). L'image est
 * identifiée par sa source exacte : c'est la seule <img> dont le src est
 * la data URL personnalisée. Retourne false si elle est introuvable, pour
 * que l'appelant puisse le signaler au lieu d'échouer en silence.
 */
export function applyCustomArtToFeSensDom(root: HTMLElement, art: CustomArt | undefined): boolean {
  if (!art) return true;
  const images = [...root.querySelectorAll("img")];
  const target = images.find(image => image.getAttribute("src") === art.dataUrl);
  if (!target) return false;
  target.style.transform = customArtCssTransform(art);
  target.style.transformOrigin = "center";
  return true;
}

/**
 * Transform SVG équivalent pour le moteur local : l'image occupe le
 * rectangle (x, y, width, height) en preserveAspectRatio slice (cover) ;
 * on zoome/décale autour du centre, le clip du cadre fait le reste.
 */
export function customArtSvgTransform(
  art: CustomArt,
  rect: { x: number; y: number; width: number; height: number }
): string {
  const { zoom, offsetX, offsetY } = clampCustomArt(art);
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  const dx = offsetX / 100 * rect.width;
  const dy = offsetY / 100 * rect.height;
  return `translate(${cx + dx} ${cy + dy}) scale(${zoom}) translate(${-cx} ${-cy})`;
}

async function decodeImage(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; close?: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch { /* repli <img> ci-dessous */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("Image illisible : format non pris en charge par le navigateur."));
    });
    return { source: image, width: image.naturalWidth, height: image.naturalHeight };
  } finally {
    // L'URL reste valide le temps du dessin synchrone qui suit dans l'appelant
    // pour le chemin bitmap ; pour <img>, le décodage est terminé à onload.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function encodeCanvas(canvas: HTMLCanvasElement): string {
  // WebP quand le navigateur sait l'encoder (toDataURL retombe sinon sur PNG,
  // trop lourd : on bascule alors en JPEG).
  const webp = canvas.toDataURL("image/webp", 0.88);
  if (webp.startsWith("data:image/webp")) return webp;
  return canvas.toDataURL("image/jpeg", 0.88);
}

/**
 * Lit un fichier image local et produit l'illustration personnalisée
 * stockable : redimensionnée, compressée, recadrage neutre (cover).
 */
export async function importCustomArtFile(file: File): Promise<CustomArt> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Le fichier choisi n'est pas une image.");
  }
  if (file.size > CUSTOM_ART_MAX_INPUT_BYTES) {
    throw new Error(`Image trop lourde (${formatByteSize(file.size)}) : 25 Mo maximum.`);
  }
  const decoded = await decodeImage(file);
  try {
    let maxDimension = CUSTOM_ART_MAX_DIMENSION;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const { width, height } = resizedDimensions(decoded.width, decoded.height, maxDimension);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas indisponible pour traiter l'image.");
      // Fond neutre : JPEG/WebP sans alpha ne doivent pas virer au noir.
      context.fillStyle = "#51483d";
      context.fillRect(0, 0, width, height);
      context.drawImage(decoded.source, 0, 0, width, height);
      const dataUrl = encodeCanvas(canvas);
      if (dataUrl.length <= CUSTOM_ART_MAX_DATA_URL_CHARS || attempt === 3) {
        return { dataUrl, fileName: file.name, zoom: 1, offsetX: 0, offsetY: 0, width, height };
      }
      maxDimension = Math.round(maxDimension * 0.7);
    }
    throw new Error("Image impossible à compresser à une taille raisonnable.");
  } finally {
    decoded.close?.();
  }
}
