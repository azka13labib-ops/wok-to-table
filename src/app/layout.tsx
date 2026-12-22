import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
 title: "Royal Oriental Kopitiam — Heritage Kopitiam, Wok & Kopi",
 description: "Royal Oriental Kopitiam — Hainan chicken rice, wok hei mains, bamboo dimsum, hand-pulled teh tarik. Set your own table, reserve a seat, and pre-order via WhatsApp.",
};
export default function RootLayout({children}: Readonly<{children: React.ReactNode}>) {
 return <html lang="id"><head><meta name="theme-color" content="#780F14"/><link rel="preconnect" href="https://fonts.googleapis.com"/><link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous"/><link href="https://fonts.googleapis.com/css2?family=Anton&family=JetBrains+Mono:ital,wght@0,400;0,500;0,600;0,700;1,500&family=Playfair+Display:ital,wght@0,500;0,600;0,700;0,800;1,500;1,600;1,700&family=Plus+Jakarta+Sans:ital,wght@0,400;0,500;0,600;0,700;0,800;1,500&display=swap" rel="stylesheet"/></head><body>{children}</body></html>;
}
