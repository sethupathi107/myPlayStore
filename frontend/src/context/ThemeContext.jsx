import { createContext, useContext, useEffect, useState } from "react";
import { useMediaQuery } from "../lib/hooks";

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem("hommer:theme");
      return saved === "light" || saved === "dark" ? saved : "system";
    } catch {
      return "system";
    }
  });
  const systemLight = useMediaQuery("(prefers-color-scheme: light)");
  const resolved = theme === "system" ? (systemLight ? "light" : "dark") : theme;
  useEffect(() => {
    // index.html sets the same attribute before first paint; this keeps it in sync with the toggle and the OS.
    document.documentElement.dataset.theme = resolved;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", resolved === "light" ? "#f4f5f7" : "#121315");
    try {
      localStorage.setItem("hommer:theme", theme);
    } catch {
    }
  }, [theme, resolved]);
  return <ThemeContext.Provider value={{ theme, setTheme, resolved }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
