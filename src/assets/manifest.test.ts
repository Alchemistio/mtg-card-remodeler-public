import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ASSET_MANIFEST, findAssets, validateAssetPath } from "./manifest";
import { getFramePreset } from "./framePresets";

describe("asset registry", () => {
  it("lists frame assets", () => {
    expect(findAssets("frame").length).toBeGreaterThan(0);
  });
  it("rejects unsafe relative paths", () => {
    expect(validateAssetPath("assets/frames/white.svg")).toBe(true);
    expect(validateAssetPath("../secret.txt")).toBe(false);
    expect(validateAssetPath("/absolute/file")).toBe(false);
  });
  it("points every manifest entry at a file present in public/", () => {
    for (const asset of ASSET_MANIFEST) {
      expect(existsSync(join(process.cwd(), "public", asset.path)), asset.path).toBe(true);
    }
  });
  it("selects a multicolor frame for multicolor cards", () => {
    expect(getFramePreset(["W", "U"]).id).toBe("multicolor");
  });
});
