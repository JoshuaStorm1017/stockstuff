import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "stockstuff",
  description:
    "Self-hosted inventory management — unlimited products & locations, no per-seat or per-SKU inventory tax.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
