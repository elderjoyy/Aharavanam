const ALLOWED_INTEREST_LENGTH = 160;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

function safeEqual(a, b) {
  const left = new TextEncoder().encode(a);
  const right = new TextEncoder().encode(b);
  let diff = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i++) diff |= (left[i] || 0) ^ (right[i] || 0);
  return diff === 0;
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

function clean(value, max) {
  return String(value ?? "").trim().slice(0, max);
}

export async function handleWebsiteIntake(request, env) {
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  if (!env.AI_INTAKE_TOKEN || !env.DB) return json({ error: "Intake service is not configured." }, 503);

  const authorization = request.headers.get("Authorization") || "";
  const supplied = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!safeEqual(supplied, env.AI_INTAKE_TOKEN)) return json({ error: "Not authorised." }, 401);

  const contentLength = Number(request.headers.get("Content-Length") || 0);
  if (contentLength > 16000) return json({ error: "Request is too large." }, 413);

  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid JSON." }, 400); }

  const externalId = clean(body.external_id, 80);
  const name = clean(body.name, 100);
  const phone = clean(body.phone, 30);
  const email = clean(body.email, 160);
  const city = clean(body.city, 100);
  const state = clean(body.state, 100);
  const interest = clean(body.interest, ALLOWED_INTEREST_LENGTH);
  const space = clean(body.space, 160);
  const message = clean(body.message, 2000);

  if (!externalId || !name || !phone || !interest) {
    return json({ error: "A submission ID, name, phone and interest are required." }, 400);
  }

  const leadType = classify(interest, message);
  const priority = suggestPriority(leadType, message);
  const leadId = crypto.randomUUID();
  const now = new Date().toISOString();

  try {
    // D1 batch is transactional. The unique submission ID makes retries idempotent.
    await env.DB.batch([
      env.DB.prepare(
        "INSERT OR IGNORE INTO website_intake_keys (external_id, lead_id, created_at) VALUES (?, ?, ?)"
      ).bind(externalId, leadId, now),
      env.DB.prepare(`INSERT INTO leads
        (id,name,phone,email,city,state,interest,space,message,lead_type,priority,status,source,consent_recorded,created_at,updated_at)
        SELECT ?,?,?,?,?,?,?,?,?,?,?,'new','website',0,?,? WHERE changes() = 1`)
        .bind(leadId, name, phone, email || null, city || null, state || null,
          interest, space || null, message || null, leadType, priority, now, now),
      env.DB.prepare(`INSERT INTO lead_events (id,lead_id,event_type,detail,created_at)
        SELECT ?,?,'created','Received from the existing Aharavanam website form.',? WHERE changes() = 1`)
        .bind(crypto.randomUUID(), leadId, now)
    ]);

    const saved = await env.DB.prepare(
      "SELECT lead_id FROM website_intake_keys WHERE external_id = ?"
    ).bind(externalId).first();

    return json({ received: true, duplicate: saved?.lead_id !== leadId }, 200);
  } catch {
    // The existing Google Sheet and email flow must not depend on this endpoint.
    return json({ error: "The AI lead copy could not be saved." }, 503);
  }
}
