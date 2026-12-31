import type { Metadata } from "next";

export const SITE_URL = "https://screw-sort.pardev.net";
export const SITE_NAME = "Screw Sort";
export const BRAND_COLOR = "#0b1525";
export const GAME_DESCRIPTION =
  "Remove screws from stacked shapes, match them to colored trays and watch the pieces fall. Play this free physics puzzle in your browser with touch, mouse or keyboard.";
export const EDITOR_DESCRIPTION =
  "Draw custom shapes, place screws and test how pieces swing and fall in the free Screw Sort editor. Save your designs as JSON or open a file to edit.";

const author = { name: "Paul Robello", url: "https://github.com/paulrobello" };

export const gameMetadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Screw Sort | A Physics Puzzle Game",
    template: `%s | ${SITE_NAME}`,
  },
  description: GAME_DESCRIPTION,
  applicationName: SITE_NAME,
  authors: [author],
  creator: "Paul Robello",
  publisher: "Paul Robello",
  category: "games",
  keywords: ["physics puzzle", "screw puzzle", "2D game", "shape puzzle"],
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48" },
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-96x96.png", sizes: "96x96", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  manifest: "/manifest.webmanifest",
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: SITE_NAME,
    description: GAME_DESCRIPTION,
    url: SITE_URL,
    locale: "en_US",
    images: [
      {
        url: `${SITE_URL}/og-image.png`,
        width: 1200,
        type: "image/png",
        height: 630,
        alt: "Screw Sort with overlapping pastel shapes, colored screws and matching trays",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_NAME,
    description: GAME_DESCRIPTION,
    images: [{ url: `${SITE_URL}/og-image.png`, alt: "Screw Sort with overlapping pastel shapes, colored screws and matching trays" }],
  },
  other: {
    "mobile-web-app-capable": "yes",
    "apple-mobile-web-app-capable": "yes",
    "apple-mobile-web-app-title": SITE_NAME,
    "apple-mobile-web-app-status-bar-style": "black-translucent",
  },
};

export const editorMetadata: Metadata = {
  ...gameMetadata,
  title: "Shape Editor",
  description: EDITOR_DESCRIPTION,
  alternates: { canonical: "/editor/" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: "Shape Editor | Screw Sort",
    description: EDITOR_DESCRIPTION,
    url: `${SITE_URL}/editor/`,
    locale: "en_US",
    images: [
      {
        url: `${SITE_URL}/og-editor.png`,
        width: 1200,
        type: "image/png",
        height: 630,
        alt: "The Screw Sort editor with a custom polygon and screw positions",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Shape Editor | Screw Sort",
    description: EDITOR_DESCRIPTION,
    images: [{ url: `${SITE_URL}/og-editor.png`, alt: "The Screw Sort editor with a custom polygon and screw positions" }],
  },
};

export const gameStructuredData = {
  "@context": "https://schema.org",
  "@type": "VideoGame",
  name: SITE_NAME,
  description: GAME_DESCRIPTION,
  url: SITE_URL,
  image: `${SITE_URL}/og-image.png`,
  genre: "Puzzle",
  gamePlatform: "Web browser",
  applicationCategory: "Game",
  operatingSystem: "Any",
  author: { "@type": "Person", name: author.name, url: author.url },
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

export const editorStructuredData = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Shape Editor | Screw Sort",
  description: EDITOR_DESCRIPTION,
  url: `${SITE_URL}/editor/`,
  image: `${SITE_URL}/og-editor.png`,
  applicationCategory: "DesignApplication",
  operatingSystem: "Any",
  author: { "@type": "Person", name: author.name, url: author.url },
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};
