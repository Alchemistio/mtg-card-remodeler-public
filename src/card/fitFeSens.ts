/**
 * Shared typographic fitting for FeSens cards.
 *
 * The editor preview shrinks FeSens text zones (via the --mtg-fit-scale CSS
 * variable consumed in styles.css) until they stop overflowing. Print-sheet
 * captures must apply the exact same adjustment, otherwise a long rules
 * text that fits on screen could overflow on paper. Both surfaces call this
 * function on the `.mtg-card-native` root element.
 *
 * Returns true when the text still overflows at the minimum scale.
 */
export function fitFeSensText(root: HTMLElement, requestedScale = 1): boolean {
  const textZones = [...root.querySelectorAll<HTMLElement>(
    '[class*="rulesArea"],[class*="chaptersArea"],[class*="abilitiesArea"],[class*="splitBox"]'
  )];
  const singleLineFields = [...root.querySelectorAll<HTMLElement>(
    '[class*="cardName"],[class*="typeLine"]'
  )];
  const fits = () =>
    textZones.every(zone => zone.clientHeight === 0 || zone.scrollHeight <= zone.clientHeight + 2) &&
    singleLineFields.every(field => field.clientWidth === 0 || field.scrollWidth <= field.clientWidth + 2);

  let scale = requestedScale;
  root.style.setProperty("--mtg-fit-scale", String(scale));
  if (!fits()) {
    let low = 0.4;
    let high = requestedScale;
    for (let i = 0; i < 14; i += 1) {
      const mid = (low + high) / 2;
      root.style.setProperty("--mtg-fit-scale", String(mid));
      if (fits()) high = mid;
      else low = mid;
    }
    scale = high;
    root.style.setProperty("--mtg-fit-scale", String(scale));
  }
  return !fits();
}
