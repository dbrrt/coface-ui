import "@fontsource-variable/inter";
import type { GlobalProvider } from "@ladle/react";
import { TooltipProvider } from "../src/index.js";

import.meta.glob("../src/styles/*.css", { eager: true });

export const Provider: GlobalProvider = ({ children }) => (
  <TooltipProvider>
    <div className="cf-root" style={{ minHeight: "100vh", boxSizing: "border-box", padding: 24 }}>{children}</div>
  </TooltipProvider>
);
