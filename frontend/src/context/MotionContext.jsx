import { createContext, useContext, useEffect, useState } from "react";

const MotionContext = createContext(null);

export function MotionProvider({ children }) {
  const [motion, setMotion] = useState(() => {
    try {
      return localStorage.getItem("hommer:motion") === "reduce" ? "reduce" : "system";
    } catch {
      return "system";
    }
  });
  useEffect(() => {
    if (motion === "reduce") document.documentElement.setAttribute("data-motion", "reduce");
    else document.documentElement.removeAttribute("data-motion");
    try {
      localStorage.setItem("hommer:motion", motion);
    } catch {
    }
  }, [motion]);
  return <MotionContext.Provider value={{ motion, setMotion }}>{children}</MotionContext.Provider>;
}

export const useMotion = () => useContext(MotionContext);

export const prefersReducedMotion = () =>
  document.documentElement.getAttribute("data-motion") === "reduce" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
