import type { ReactNode } from "react";

/** Gallery layout only, not part of the library. */
export function Stack({ children, width = 420 }: { children: ReactNode; width?: number }) {
  return <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 16, maxWidth: width }}>{children}</div>;
}

export function Row({ children }: { children: ReactNode }) {
  return <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12, minWidth: 0 }}>{children}</div>;
}
