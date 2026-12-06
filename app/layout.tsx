import type { Metadata } from "next";
import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { THEME_IDS } from "@/lib/config";
import { UIProvider } from "@/lib/store";
import type { Theme } from "@/lib/types";
import "./globals.css";

export const metadata: Metadata = {
  title: "Backboard Ambassador Portal 2.0",
  description: "Open-source redesign of the Backboard Campus Ambassador portal.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  // Theme comes from a cookie (mirrored from the user's saved preference) so the
  // first paint already has the right theme. Default: Why Not You?
  const c = cookies().get("bb-theme")?.value as Theme | undefined;
  const theme: Theme = c && THEME_IDS.includes(c) ? c : "why";
  return (
    <html lang="en" data-theme={theme}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;800;900&family=EB+Garamond:wght@400;500&family=Manrope:wght@400;600&family=Barlow+Condensed:wght@600;800&family=Barlow:wght@400;600&display=swap"
        />
      </head>
      <body>
        <UIProvider>{children}</UIProvider>
      </body>
    </html>
  );
}
