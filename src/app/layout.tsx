import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";
import { ThemeProvider } from "@/providers/theme-provider";

export const metadata: Metadata = {
  title: "Developers Hub · Developer platform",
  description: "Project workspaces for repositories, delivery and temporary development resources.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><Script id="theme-bootstrap" strategy="beforeInteractive">{`try{var t=localStorage.getItem('dh-theme');document.documentElement.dataset.theme=t==='light'?'light':'dark'}catch(_){document.documentElement.dataset.theme='dark'}`}</Script><ThemeProvider>{children}</ThemeProvider></body></html>;
}
