import { render } from "@testing-library/react";
import axe from "axe-core";
import type { ComponentType } from "react";
import { describe, expect, it } from "vitest";
import * as library from "./index.js";

type StoryModule = Record<string, unknown> & { default: { title: string } };
const modules = import.meta.glob<StoryModule>("./stories/*.stories.tsx", { eager: true });
const sources = import.meta.glob<string>("./stories/*.stories.tsx", { eager: true, query: "?raw", import: "default" });

describe.each(Object.values(modules).map((module) => [module.default.title, module] as const))("%s stories", (_, module) => {
  const stories = Object.entries(module).filter((entry): entry is [string, ComponentType] => entry[0] !== "default" && typeof entry[1] === "function");

  it.each(stories)("%s renders without accessibility errors", async (_name, Story) => {
    const { baseElement } = render(<library.TooltipProvider><Story /></library.TooltipProvider>);
    // jsdom has no layout, and a story is not a whole page.
    const { violations } = await axe.run(baseElement, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
    expect(violations.map((violation) => `${violation.id}: ${violation.nodes[0]?.html}`)).toEqual([]);
  });
});

it("shows every component in a story", () => {
  const text = Object.values(sources).join("\n");
  const components = Object.keys(library).filter((name) => /^[A-Z][a-z]/.test(name) && name !== "TooltipProvider");
  expect(components.filter((name) => !new RegExp(`<${name}\\b`).test(text))).toEqual([]);
});
