const ALLOWED_STATUSES = new Set(["new", "contacted", "qualified", "proposal", "on_hold", "converted", "closed"]);
const ALLOWED_PRIORITIES = new Set(["low", "normal", "high"]);

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

function decodePart(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  return JSON.parse(atob(padded));
}

async function verifyAccess(request, env) {
  const token = request.headers.get("cf-access-jwt-assertion");
  const teamDomain = String(env.CF_ACCESS_TEAM_DOMAIN || "").replace(/\/$/, "");
  const audience = env.CF_ACCESS_AUD;
  if (!token || !teamDomain || !audience) return false;

  try {
    const [encodedHeader, encodedPayload, encodedSignature] = token.split(".");
    if (!encodedHeader || !encodedPayload || !encodedSignature) return false;
    const header = decodePart(encodedHeader);
    const payload = decodePart(encodedPayload);
    if (header.alg !== "RS256" || !header.kid) return false;

    const now = Math.floor(Date.now() / 1000);
    const audOk = Array.isArray(payload.aud) ? payload.aud.includes(audience) : payload.aud === audience;
    if (!audOk || payload.iss !== teamDomain || !payload.exp || payload.exp <= now) return false;
    if (payload.nbf && payload.nbf > now) return false;

    const jwksResponse = await fetch(teamDomain + "/cdn-cgi/access/certs", { cf: { cacheTtl: 300 } });
    if (!jwksResponse.ok) return false;
    const jwks = await jwksResponse.json();
    const jwk = (jwks.keys || []).find(key => key.kid === header.kid);
    if (!jwk) return false;

    const publicKey = await crypto.subtle.importKey(
      "jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]
    );
    const signature = Uint8Array.from(atob(encodedSignature.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
    const signed = new TextEncoder().encode(encodedHeader + "." + encodedPayload);
    return await crypto.subtle.verify("RSASSA-PKCS1-v1_5", publicKey, signature, signed);
  } catch {
    return false;
  }
}

function classify(interest = "", message = "") {
  const text = (interest + " " + message).toLowerCase();
  if (/institution|college|universit|hospital|school|campus|corporate|organisation|organization|company/.test(text)) return "institution";
  if (/landowner|land owner|farm|open land|food forest location/.test(text)) return "land-partner";
  if (/home grower|balcony|terrace|backyard|home garden/.test(text)) return "home-grower";
  if (/community|resident|volunteer|practitioner/.test(text)) return "community";
  if (/experience|visit|workshop|nature programme|nature program/.test(text)) return "experience";
  return "general";
}

function suggestPriority(leadType, message = "") {
  if (["institution", "land-partner"].includes(leadType)) return "high";
  if (/urgent|this month|immediately|ready to start/i.test(message)) return "high";
  return "normal";
}

function makeId() {
  return crypto.randomUUID();
}

async function addEvent(db, leadId, eventType, detail = "") {
  await db.prepare(
    "INSERT INTO lead_events (id, lead_id, event_type, detail, created_at) VALUES (?, ?, ?, ?, ?)"
  ).bind(makeId(), leadId, eventType, detail, new Date().toISOString()).run();
}

export async function onRequest(context) {
  const { request, env } = context;
  if (!await verifyAccess(request, env)) return json({ error: "Authentication required." }, 401);
  if (!env.DB) return json({ error: "Database is not configured. Contact the Aharavanam administrator." }, 503);

  const url = new URL(request.url);
  const db = env.DB;

  try {
    if (request.method === "GET") {
      const status = url.searchParams.get("status") || "";
      const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
      const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || 100), 1), 200);
      let sql = "SELECT * FROM leads WHERE 1=1";
      const args = [];
      if (status && ALLOWED_STATUSES.has(status)) { sql += " AND status = ?"; args.push(status); }
      if (q) {
        sql += " AND (name LIKE ? OR phone LIKE ? OR email LIKE ? OR city LIKE ? OR interest LIKE ?)";
        const term = "%" + q + "%";
        args.push(term, term, term, term, term);
      }
      sql += " ORDER BY CASE priority WHEN 'high' THEN 0 WHEN 'normal' THEN 1 ELSE 2 END, created_at DESC LIMIT ?";
      args.push(limit);
      const result = await db.prepare(sql).bind(...args).all();
      return json({ leads: result.results || [] });
    }

    if (request.method === "POST") {
      const body = await request.json();
      const name = String(body.name || "").trim().slice(0, 100);
      const phone = String(body.phone || "").trim().slice(0, 30);
      const interest = String(body.interest || "").trim().slice(0, 160);
      if (!name || !phone || !interest) return json({ error: "Name, phone and interest are required." }, 400);

      const leadType = classify(interest, String(body.message || ""));
      const priority = suggestPriority(leadType, String(body.message || ""));
      const id = makeId();
      const now = new Date().toISOString();
      await db.prepare(`INSERT INTO leads
        (id,name,phone,email,city,state,interest,space,message,lead_type,priority,status,source,consent_recorded,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,'new',?,?,?,?)`)
        .bind(id, name, phone, String(body.email || "").trim().slice(0, 160) || null,
          String(body.city || "").trim().slice(0, 100) || null,
          String(body.state || "").trim().slice(0, 100) || null,
          interest, String(body.space || "").trim().slice(0, 160) || null,
          String(body.message || "").trim().slice(0, 2000) || null,
          leadType, priority, String(body.source || "admin").slice(0, 40),
          body.consent_recorded === true ? 1 : 0, now, now).run();
      await addEvent(db, id, "created", "Lead added through the private dashboard.");
      return json({ id, lead_type: leadType, priority }, 201);
    }

    if (request.method === "PATCH") {
      const id = url.searchParams.get("id");
      if (!id) return json({ error: "Lead ID is required." }, 400);
      const body = await request.json();
      const existing = await db.prepare("SELECT id FROM leads WHERE id = ?").bind(id).first();
      if (!existing) return json({ error: "Lead not found." }, 404);

      const updates = [];
      const values = [];
      const fields = ["status", "priority", "follow_up_at", "owner_notes"];
      for (const field of fields) {
        if (Object.prototype.hasOwnProperty.call(body, field)) {
          let value = body[field];
          if (field === "status" && !ALLOWED_STATUSES.has(value)) return json({ error: "Invalid status." }, 400);
          if (field === "priority" && !ALLOWED_PRIORITIES.has(value)) return json({ error: "Invalid priority." }, 400);
          if (field === "follow_up_at") value = value ? String(value).slice(0, 40) : null;
          if (field === "owner_notes") value = String(value || "").slice(0, 4000);
          updates.push(field + " = ?");
          values.push(value);
        }
      }
      if (!updates.length) return json({ error: "No editable fields supplied." }, 400);
      updates.push("updated_at = ?");
      values.push(new Date().toISOString(), id);
      await db.prepare("UPDATE leads SET " + updates.join(", ") + " WHERE id = ?").bind(...values).run();
      await addEvent(db, id, "updated", "Lead details updated in the private dashboard.");
      return json({ success: true });
    }

    return json({ error: "Method not allowed." }, 405);
  } catch (error) {
    return json({ error: "The request could not be completed." }, 500);
  }
}

export async function isAccessAuthorized(request, env) {
  return verifyAccess(request, env);
}
