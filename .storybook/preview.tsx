import "@fontsource-variable/inter";
import { withThemeByDataAttribute } from "@storybook/addon-themes";
import type { Preview } from "@storybook/react-vite";
import { TooltipProvider } from "../src/index.js";

import.meta.glob("../src/styles/*.css", { eager: true });

export default {
  decorators: [
    (Story) => (
      <TooltipProvider>
        <div className="cf-root" style={{ minHeight: "100vh", boxSizing: "border-box", padding: "32px 28px 56px" }}><Story /></div>
      </TooltipProvider>
    ),
    withThemeByDataAttribute({ themes: { light: "light", dark: "dark" }, defaultTheme: "light" }),
  ],
  parameters: {
    layout: "fullscreen",
    // The page background comes from cf-root.
    backgrounds: { disable: true },
  },
} satisfies Preview;
