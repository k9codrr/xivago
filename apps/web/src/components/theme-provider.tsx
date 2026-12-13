"use client";

import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";

/** Screens designed dark-only: they stay dark even when the user picks light. */
const ALWAYS_DARK = ["/explore"];

/** Keeps the browser/status-bar colour in step with the theme actually shown. */
function ThemeColorSync() {
  const { resolvedTheme } = useTheme();
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) meta.content = resolvedTheme === "light" ? "#f5f5f7" : "#000000";
  }, [resolvedTheme]);
  return null;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/";
  const forceDark = ALWAYS_DARK.some((p) => pathname === p || pathname.startsWith(p + "/"));

  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem
      disableTransitionOnChange={false}
      forcedTheme={forceDark ? "dark" : undefined}
    >
      <ThemeColorSync />
      {children}
    </NextThemesProvider>
  );
}
