import type { MetadataRoute } from "next";

// "Add to Home Screen": Brazework opens full screen like an app, straight to your feed.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Brazework",
    short_name: "Brazework",
    description: "Interviews should be about the work. Brazework starts the conversation with something a person really built.",
    start_url: "/feed",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#09090b",
    theme_color: "#09090b",
    // On Android, an installed Brazework is in the Share menu: what's shared lands in the box, and nothing is saved until you press Add.
    share_target: { action: "/projects", method: "GET", params: { title: "title", text: "add", url: "link" } },
    icons: [
      { src: "/app-icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/app-icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/app-icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
