import type { MetadataRoute } from "next";

const shortcut = (name: string, url: string) => ({
  name,
  short_name: name,
  url,
  icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
});

export default function manifest(): MetadataRoute.Manifest {
  const play = process.env.NEXT_PUBLIC_PLAY_STORE_URL;
  const store = process.env.NEXT_PUBLIC_APP_STORE_URL;
  return {
    id: "/",
    name: "Carreraa",
    short_name: "Carreraa",
    description: "Africa's career operating system — Learn. Prove. Work. Grow.",
    start_url: "/discover?source=pwa",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "any",
    background_color: "#071327",
    theme_color: "#112D4E",
    lang: "fr",
    dir: "auto",
    categories: ["education", "business", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      shortcut("Jobs", "/jobs?source=shortcut"),
      shortcut("Learn", "/learn?source=shortcut"),
      shortcut("Messages", "/messages?source=shortcut"),
      shortcut("Passport", "/passport?source=shortcut"),
      shortcut("Network", "/network?source=shortcut"),
      shortcut("Assistant", "/assistant?source=shortcut"),
    ],
    prefer_related_applications: false,
    related_applications: [
      ...(play
        ? [{ platform: "play", url: play, id: "site.carreraa.app" }]
        : []),
      ...(store ? [{ platform: "itunes", url: store }] : []),
    ],
  };
}
