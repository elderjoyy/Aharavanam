import { onRequest } from "./functions/api/ai/leads.js";
import { handleAuth, verifyOwnerSession } from "./ai/auth.js";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/api/ai/auth/config-check" && request.method === "GET") {
      return new Response(JSON.stringify({
        ownerPasswordConfigured: typeof env.AI_OWNER_PASSWORD === "string" && env.AI_OWNER_PASSWORD.length > 0,
        sessionSecretConfigured: typeof env.AI_SESSION_SECRET === "string" && env.AI_SESSION_SECRET.length > 0
      }), {
        headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
      });
    }

    if (url.pathname.startsWith("/api/ai/auth/")) {
      return handleAuth(request, env);
    }

    if (url.pathname.startsWith("/api/ai/")) {
      return onRequest({ request, env, ctx });
    }

    if (url.pathname.startsWith("/ai/admin/")) {
      if (!await verifyOwnerSession(request, env)) {
        return Response.redirect(new URL("/ai/login.html", url.origin).toString(), 302);
      }
    }

    return env.ASSETS.fetch(request);
  }
};
