import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const srcDir = join(process.cwd(), "src");

function readDirFiles(subdir: string, extensions: string[]): Record<string, string> {
  const dir = join(srcDir, subdir);
  const out: Record<string, string> = {};
  for (const entry of readdirSync(dir).sort()) {
    if (extensions.some((ext) => entry.endsWith(ext))) {
      out[`${subdir}/${entry}`] = readFileSync(join(dir, entry), "utf8");
    }
  }
  return out;
}

describe("CSS coverage & token integrity", () => {
  const styleSources = readDirFiles("styles", [".css"]);
  const componentSources = readDirFiles("components", [".tsx"]);
  const libSources = readDirFiles("lib", [".ts", ".tsx"]);
  const storySources = readDirFiles("stories", [".tsx"]);

  const definedClasses = new Set<string>();
  const definedVars = new Set<string>();

  for (const css of Object.values(styleSources)) {
    for (const match of css.matchAll(/\.(cf-[a-zA-Z0-9_-]+)/g)) {
      definedClasses.add(match[1]!);
    }
    for (const match of css.matchAll(/(--cf-[a-zA-Z0-9_-]+)\s*:/g)) {
      definedVars.add(match[1]!);
    }
  }

  for (const tsx of [...Object.values(componentSources), ...Object.values(libSources)]) {
    for (const match of tsx.matchAll(/(--cf-[a-zA-Z0-9_-]+)/g)) {
      definedVars.add(match[1]!);
    }
  }

  it("defines a CSS rule for every cf-* class used in src/components, src/lib, and src/stories", () => {
    expect(definedClasses.size).toBeGreaterThan(500);
    const missingByFile: string[] = [];
    const allSources = {
      ...componentSources,
      ...libSources,
      ...storySources,
    };

    for (const [file, source] of Object.entries(allSources)) {
      const missing = new Set<string>();
      for (const match of source.matchAll(/(?<![-\w])cf-[a-zA-Z0-9_-]+/g)) {
        const cls = match[0]!;
        const idx = match.index ?? 0;
        if (source.slice(idx + cls.length, idx + cls.length + 2) === "${") continue;
        if (!definedClasses.has(cls)) {
          missing.add(cls);
        }
      }
      if (missing.size > 0) {
        missingByFile.push(`${file}: ${[...missing].sort().join(", ")}`);
      }
    }

    expect(missingByFile).toEqual([]);
  });

  it("defines every --cf-* custom property referenced without fallback in src/styles/*.css", () => {
    expect(definedVars.size).toBeGreaterThan(30);
    const undefinedByFile: string[] = [];

    for (const [file, css] of Object.entries(styleSources)) {
      const missing = new Set<string>();
      for (const match of css.matchAll(/var\(\s*(--cf-[a-zA-Z0-9_-]+)\s*([,)])/g)) {
        const token = match[1]!;
        const hasFallback = match[2] === ",";
        if (!hasFallback && !definedVars.has(token)) {
          missing.add(token);
        }
      }
      if (missing.size > 0) {
        undefinedByFile.push(`${file}: ${[...missing].sort().join(", ")}`);
      }
    }

    expect(undefinedByFile).toEqual([]);
  });

  it("keeps 99-motion.css alphabetically last so prefers-reduced-motion overrides win", () => {
    const sorted = Object.keys(styleSources).sort();
    expect(sorted[sorted.length - 1]).toBe("styles/99-motion.css");
  });
});
