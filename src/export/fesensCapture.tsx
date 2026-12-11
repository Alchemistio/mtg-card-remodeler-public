import { createRoot } from "react-dom/client";
import { MtgCard, type MtgCardProps } from "mtg-card";
import { fitFeSensText } from "../card/fitFeSens";
import { applyCustomArtToFeSensDom, type CustomArt } from "../card/customArt";
import { FESENS_BASE_HEIGHT, FESENS_BASE_WIDTH, fesensCapturePixelRatio } from "../card/renderEngine";

/**
 * Off-screen FeSens capture for print sheets (MVP-1 WYSIWYG).
 *
 * mtg-card 0.1.1 only exposes a React component: there is no SVG/string
 * rendering API to reuse. The reliable way to print exactly what the editor
 * preview shows is therefore to render the same component, with the same
 * props and the same typographic fitting, in a hidden 672 × 936 stage and
 * rasterise it at the print resolution with html-to-image — the same
 * capture path already used by the individual PNG/PDF exports.
 *
 * Compromise: the sheet embeds a high-resolution PNG per card instead of
 * vector artwork. At the configured DPI (300–1200) this is print-faithful,
 * but the PDF is heavier and the text is not selectable/editable.
 */

function nextFrame(): Promise<void> {
  return new Promise(resolve => requestAnimationFrame(() => resolve()));
}

async function waitForImages(root: HTMLElement, timeoutMs = 15000): Promise<void> {
  const images = [...root.querySelectorAll("img")];
  await Promise.all(images.map(image => {
    if (image.complete && image.naturalWidth > 0) return Promise.resolve();
    return new Promise<void>(resolve => {
      const timer = window.setTimeout(resolve, timeoutMs);
      const done = () => { window.clearTimeout(timer); resolve(); };
      image.addEventListener("load", done, { once: true });
      image.addEventListener("error", done, { once: true });
    });
  }));
}

/**
 * Render one FeSens card off-screen and return a PNG data URL whose width
 * is `targetWidthPx` (height follows the 672 × 936 card ratio).
 * `fontSize` mirrors the editor override (22 px = scale 1).
 */
export async function captureFeSensCardPng(
  props: MtgCardProps,
  targetWidthPx: number,
  fontSize?: number,
  customArt?: CustomArt
): Promise<string> {
  const stage = document.createElement("div");
  stage.setAttribute("aria-hidden", "true");
  stage.style.cssText =
    "position:fixed;left:-10000px;top:0;width:672px;height:936px;overflow:hidden;pointer-events:none;";
  const native = document.createElement("div");
  native.className = "mtg-card-native";
  // styles.css scales .mtg-card-native down for the editor; the capture
  // stage must render at the authored size.
  native.style.transform = "none";
  stage.appendChild(native);
  document.body.appendChild(stage);
  const root = createRoot(native);
  try {
    root.render(<MtgCard {...props} />);
    await nextFrame();
    await nextFrame();
    await document.fonts?.ready;
    await waitForImages(native);
    fitFeSensText(native, fontSize ? fontSize / 22 : 1);
    // Recadrage de l'illustration personnalisée : même transform CSS que
    // l'aperçu éditeur. Si l'image est introuvable dans le DOM FeSens, on
    // échoue explicitement : l'appelant retombe sur le moteur local et le
    // signale, plutôt que d'imprimer un recadrage différent en silence.
    if (customArt && !applyCustomArtToFeSensDom(native, customArt)) {
      throw new Error("illustration personnalisée introuvable dans le rendu FeSens");
    }
    await nextFrame();

    const element = native.querySelector<HTMLElement>(":scope > *") ?? native;
    const { toPng } = await import("html-to-image");
    return await toPng(element, {
      width: FESENS_BASE_WIDTH,
      height: FESENS_BASE_HEIGHT,
      pixelRatio: fesensCapturePixelRatio(targetWidthPx),
      cacheBust: false,
      backgroundColor: "#17140f"
    });
  } finally {
    root.unmount();
    stage.remove();
  }
}
