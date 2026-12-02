import type { Metadata, Viewport } from "next";
import "./globals.css";
import { appUrl } from "@/lib/env";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl()),
  title: { default: "HackID — Your identity. Your community. Your style.", template: "%s · HackID" },
  description: "A community-built digital identity card for Hack Club members. Not an official Hack Club credential.",
  icons: { icon: "/favicon.ico" }
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f9fafc" },
    { media: "(prefers-color-scheme: dark)", color: "#131821" }
  ]
};

const themeScript = `try{var t=localStorage.getItem("hackid-theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
