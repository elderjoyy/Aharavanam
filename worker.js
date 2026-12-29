import { onRequest } from "./functions/api/ai/leads.js";
import { handleAuth, verifyOwnerSession } from "./ai/auth.js";
import { handleWebsiteIntake } from "./functions/api/ai/intake.js";
import { onRequest as serviceProjects } from "./functions/api/ai/services.js";
import { onRequest as monitoring } from "./functions/api/ai/monitoring.js";
import { onRequest as assessment } from "./functions/api/ai/assessment.js";
import { onRequest as reports } from "./functions/api/ai/reports.js";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // Serve the official Aharavanam favicon on the AI lab origin as well.
    if (url.pathname === "/favicon.svg") {
      const icon = await fetch("https://aharavanam.in/favicon.svg");
      return new Response(icon.body, { status: icon.status, headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=3600" } });
    }

    if (url.pathname === "/api/ai/intake") {
      return handleWebsiteIntake(request, env);
    }

    if (url.pathname === "/api/ai/services") return serviceProjects({ request, env, ctx });
    if (url.pathname === "/api/ai/reports") return reports({ request, env, ctx });
    if (url.pathname === "/api/ai/monitoring") return monitoring({ request, env, ctx });
    if (url.pathname === "/api/ai/assessment") return assessment({ request, env, ctx });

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
