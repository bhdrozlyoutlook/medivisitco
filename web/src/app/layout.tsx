import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3001"),
  title: {
    default: "Medivisitco — Saha Ziyaret Yönetimi",
    template: "%s | Medivisitco",
  },
  description: "Müşteri ilişkilerini, saha ziyaretlerini ve ekip takibini tek platformda buluşturan yeni nesil CRM.",
  openGraph: {
    title: "Medivisitco — Saha ziyaretleri, tek akışta.",
    description: "Müşteri ilişkilerini, saha ziyaretlerini ve ekip takibini tek platformda buluşturan yeni nesil CRM.",
    locale: "tr_TR",
    type: "website",
    images: [{ url: "/medivisitco-social-preview.png", width: 1200, height: 630, alt: "Medivisitco saha ziyaret yönetimi" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Medivisitco — Saha ziyaretleri, tek akışta.",
    description: "Saha ekipleri için yeni nesil ziyaret takip CRM'i.",
    images: ["/medivisitco-social-preview.png"],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="tr" data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
