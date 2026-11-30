import { onRequest } from "./functions/api/ai/leads.js";
import { handleAuth, verifyOwnerSession } from "./ai/auth.js";
import { handleWebsiteIntake } from "./functions/api/ai/intake.js";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/api/ai/intake") {
      return handleWebsiteIntake(request, env);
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
