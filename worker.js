import { onRequest, isAccessAuthorized } from "./functions/api/ai/leads.js";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/api/ai/")) {
      return onRequest({ request, env, ctx });
    }

    if (url.pathname.startsWith("/ai/admin/")) {
      if (!await isAccessAuthorized(request, env)) {
        return new Response("Authentication required.", {
          status: 401,
          headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" }
        });
      }
    }

    return env.ASSETS.fetch(request);
  }
};
