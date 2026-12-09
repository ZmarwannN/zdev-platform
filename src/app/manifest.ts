import type { MetadataRoute } from "next";

// Installable web app. Opening the installed app goes to the portal (sign-in if needed).
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/portal",
    name: "Z.Dev",
    short_name: "Z.Dev",
    description: "Z.Dev portal: projects, tasks, files and invoices for the Z.Dev team and clients.",
    start_url: "/portal",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#F5F5F2",
    theme_color: "#111111",
    categories: ["business", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Dashboard", url: "/portal", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "My tasks", url: "/portal/tasks", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Projects", url: "/portal/projects", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
