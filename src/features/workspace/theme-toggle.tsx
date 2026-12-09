"use client";
import { useEffect, useState } from "react";
import { Icon } from "./icon";
export function ThemeToggle() {
  const [theme, setTheme] = useState("dark");
  useEffect(() => { const stored = localStorage.getItem("dh-theme") ?? "dark"; setTheme(stored); document.documentElement.dataset.theme = stored; }, []);
  function toggle() { const next = theme === "dark" ? "light" : "dark"; setTheme(next); document.documentElement.dataset.theme = next; localStorage.setItem("dh-theme", next); }
  return <button className="theme-toggle" type="button" onClick={toggle} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`} title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}><Icon name={theme === "dark" ? "sun" : "moon"}/></button>;
}
