import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const sourceDir = dirname(fileURLToPath(import.meta.url));
const pagesDir = join(sourceDir, "pages");
const fixedInsetOverlayClassPattern = /class="([^"]*\bfixed inset-0\b[^"]*)"/g;

function collectPageVueFiles(dirPath: string): string[] {
  return readdirSync(dirPath)
    .filter((entry) => entry.endsWith(".vue"))
    .sort();
}

function toLineNumber(content: string, index: number): number {
  return content.slice(0, index).split("\n").length;
}

describe("dialog overlays", () => {
  it("use ios-dialog-safe-bottom for every fixed inset overlay", () => {
    const files = collectPageVueFiles(pagesDir);
    const violations: string[] = [];
    let overlayCount = 0;

    for (const fileName of files) {
      const absolutePath = join(pagesDir, fileName);
      const content = readFileSync(absolutePath, "utf8");

      for (const match of content.matchAll(fixedInsetOverlayClassPattern)) {
        overlayCount += 1;

        const classList = match[1] ?? "";
        if (!classList.includes("ios-dialog-safe-bottom")) {
          const line = toLineNumber(content, match.index ?? 0);
          violations.push(`${fileName}:${line}`);
        }
      }
    }

    expect(overlayCount).toBeGreaterThan(0);
    expect(violations).toEqual([]);
  });
});
