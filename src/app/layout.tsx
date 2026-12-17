import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { getStoreSettingsForLayout } from "@/lib/catalog";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "ShriRam Digital E-Book Store | Business Growth, AI & Digital Tools",
    template: "%s | ShriRam Digital E-Book Store",
  },
  description:
    "ShriRam Digital E-Book Store — India's curated multilingual eBook marketplace in English, Hindi, and Marathi for Business Growth, AI, and Digital Tools.",
  keywords: [
    "ShriRam Digital",
    "eBooks India",
    "Business Growth eBooks",
    "AI eBooks Hindi Marathi English",
    "Digital Tools eBooks",
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const settings = await getStoreSettingsForLayout();

  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-[#faf9f5] text-[#14231d] selection:bg-[#0d7a5f] selection:text-white">
        <Navbar brandName={settings.brand_name} tagline={settings.tagline} whatsappUrl={settings.whatsapp_url} />
        <main className="flex-1">{children}</main>
        <Footer settings={settings} />
      </body>
    </html>
  );
}
