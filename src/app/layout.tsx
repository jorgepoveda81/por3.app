import type { Metadata, Viewport } from "next";
import { Archivo, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"], axes: ["wdth"] });
const mono = JetBrains_Mono({ variable: "--font-mono", subsets: ["latin"], weight: ["500", "700"] });

export const metadata: Metadata = {
  title: { default: "POR3", template: "%s · POR3" },
  description: "Torneos, comunidades y rankings de pádel.",
  applicationName: "POR3",
  appleWebApp: { capable: true, title: "POR3", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { themeColor: "#071b35" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${archivo.variable} ${mono.variable} h-full`}>
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
