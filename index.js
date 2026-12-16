// ورودی اصلی Cloudflare Worker نوا
import { ALLOWED_ORIGIN } from "./modules/config.js";
import { json } from "./modules/shared.js";
import { handleNaviRoute } from "./modules/navi.js";
import { handleLyricsRoute } from "./modules/lyrics.js";
import { handleMusicRoute } from "./modules/music.js";
import { handleLogoRoute } from "./modules/logo.js";
import { handleImageStudioRoute } from "./modules/image-studio.js";
import { handleBusinessRoute } from "./modules/business.js";
import { handleSeoRoute } from "./modules/seo.js";
import { handleGscRoute } from "./modules/google-search-console.js";
import { handleWordPressRoute } from "./modules/wordpress.js";
import { handleManagedSitesRoute } from "./modules/managed-sites.js";
import { handleVideoAssetsRoute } from "./modules/video-assets.js";
import { handleSpeechRoute } from "./modules/speech.js";

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const corsOrigin = origin === ALLOWED_ORIGIN ? ALLOWED_ORIGIN : "null";

    if (request.method === "OPTIONS") {
      if (origin !== ALLOWED_ORIGIN) return new Response(null, { status: 403 });
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
          "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, X-Nava-Test-Token, Authorization",
          "Access-Control-Max-Age": "86400",
          "Vary": "Origin"
        }
      });
    }

    const url = new URL(request.url);

    const videoAssetsResponse = await handleVideoAssetsRoute({ request, env, url, corsOrigin });
    if (videoAssetsResponse) return videoAssetsResponse;

    const speechResponse = await handleSpeechRoute({ request, env, url, corsOrigin });
    if (speechResponse) return speechResponse;

    if (url.pathname === "/status" && request.method === "GET") {
      return json({
        success: true,
        message: "Nava Worker is running",
        version: "nava-modular-1.0",
        timestamp: new Date().toISOString()
      }, 200, corsOrigin);
    }

    const imageStudioResponse = await handleImageStudioRoute({ request, env, origin, corsOrigin });
    if (imageStudioResponse) return imageStudioResponse;

    if (url.pathname === "/logo/generate") {
      return await handleLogoRoute({ request, env, origin, corsOrigin });
    }

    const gscResponse = await handleGscRoute({ request, env, origin, corsOrigin });
    if (gscResponse) return gscResponse;

    const seoResponse = await handleSeoRoute({ request, env, origin, corsOrigin });
    if (seoResponse) return seoResponse;

    const wordpressResponse = await handleWordPressRoute({ request, env, origin, corsOrigin });
    if (wordpressResponse) return wordpressResponse;

    const managedSitesResponse = await handleManagedSitesRoute({ request, env, origin, corsOrigin });
    if (managedSitesResponse) return managedSitesResponse;

    const businessContext = { request, env, url, origin, corsOrigin };
    const businessResponse = await handleBusinessRoute(businessContext);
    if (businessResponse) return businessResponse;

    const naviContext = { request, env, url, origin, corsOrigin };
    const naviResponse = await handleNaviRoute(naviContext);
    if (naviResponse) return naviResponse;

    // Keep the original production environment for all non-NAVI routes.
    const context = { request, env, url, origin, corsOrigin };
    const lyricsResponse = await handleLyricsRoute(context);
    if (lyricsResponse) return lyricsResponse;

    const musicResponse = await handleMusicRoute(context);
    if (musicResponse) return musicResponse;

    return json({ error: "Not found" }, 404, corsOrigin);
  }
};
