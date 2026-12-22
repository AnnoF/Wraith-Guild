import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import Providers from "./providers";
import GuildBanner from "@/components/GuildBanner";

// Polices auto-hébergées (variables, sous-ensemble latin, licence SIL OFL, voir
// src/app/fonts/LICENSE-*.txt) : le build ne dépend plus de Google Fonts.
const cinzel = localFont({
  src: "./fonts/cinzel-latin-wght-normal.woff2",
  variable: "--font-cinzel",
  weight: "400 900",
  display: "swap"
});
const ebGaramond = localFont({
  src: "./fonts/eb-garamond-latin-wght-normal.woff2",
  variable: "--font-eb-garamond",
  weight: "400 800",
  display: "swap"
});

export const metadata: Metadata = {
  metadataBase: new URL("https://wraith-guild.fr"),
  title: {
    default: "Wraith - Guilde francophone PvE HL | WoW Forever",
    template: "%s | Wraith"
  },
  description:
    "Guilde francophone PvE HL sur WoW Forever : recrutement ouvert, raids organisés, progression et streams. Postulez.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "Wraith",
    locale: "fr_FR",
    title: "Wraith - Guilde francophone PvE HL | WoW Forever",
    description: "Guilde francophone PvE HL sur WoW Forever : recrutement ouvert, raids organisés, progression et streams.",
    images: [{ url: "/logo_net.png" }]
  }
};

const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Wraith",
  alternateName: "Wraith - Guilde francophone PvE HL",
  description: "Guilde francophone PvE HL sur WoW Forever : recrutement, raids, progression et streams.",
  url: "https://wraith-guild.fr",
  logo: "https://wraith-guild.fr/logo_net.png",
  sameAs: [
    "https://guildsforever.com/guilds/wraith",
    "https://wowforeverprogress.com/en/g/wraith",
    "https://forever.warcraftlogs.com/guild/id/833580",
    "https://discord.gg/JhMqNwm"
  ]
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${cinzel.variable} ${ebGaramond.variable}`}>
      <body className="font-ui min-h-screen">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
        />
        <Providers>{children}</Providers>
        <GuildBanner />
      </body>
    </html>
  );
}
