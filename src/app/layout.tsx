import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Developers Hub · Developer platform",
  description: "Project workspaces for repositories, delivery and temporary development resources.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
