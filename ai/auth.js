const COOKIE_NAME = "aharavanam_ai_session";
const SESSION_SECONDS = 8 * 60 * 60;

function b64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromB64url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  return Uint8Array.from(atob(padded), char => char.charCodeAt(0));
}

function cookieValue(request) {
  const header = request.headers.get("Cookie") || "";
  const item = header.split(";").map(part => part.trim()).find(part => part.startsWith(COOKIE_NAME + "="));
  return item ? item.slice(COOKIE_NAME.length + 1) : "";
}

async function sign(value, secret) {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
}

async function verifySignature(value, signature, secret) {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]
  );
  return crypto.subtle.verify("HMAC", key, signature, new TextEncoder().encode(value));
}

function safeEqual(a, b) {
  const left = new TextEncoder().encode(a);
  const right = new TextEncoder().encode(b);
  let diff = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i++) diff |= (left[i] || 0) ^ (right[i] || 0);
  return diff === 0;
}

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extraHeaders }
  });
}

function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  return !!origin && origin === new URL(request.url).origin;
}

export async function verifyOwnerSession(request, env) {
  if (!env.AI_SESSION_SECRET) return false;
  const token = cookieValue(request);
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  try {
    const payloadText = new TextDecoder().decode(fromB64url(parts[0]));
    const payload = JSON.parse(payloadText);
    if (payload.email !== "elderjoyy@gmail.com" || !Number.isInteger(payload.exp) || payload.exp <= Math.floor(Date.now() / 1000)) return false;
    return await verifySignature(parts[0], fromB64url(parts[1]), env.AI_SESSION_SECRET);
  } catch {
    return false;
  }
}

export async function handleAuth(request, env) {
  const url = new URL(request.url);
  if (request.method === "GET" && url.pathname === "/api/ai/auth/session") {
    return json({ authenticated: await verifyOwnerSession(request, env) });
  }

  if (request.method !== "POST" || !sameOrigin(request)) {
    return json({ error: "Request not allowed." }, 403);
  }

  if (url.pathname === "/api/ai/auth/logout") {
    return json({ success: true }, 200, {
      "set-cookie": COOKIE_NAME + "=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0"
    });
  }

  if (url.pathname === "/api/ai/auth/login") {
    if (!env.AI_OWNER_PASSWORD || !env.AI_SESSION_SECRET) {
      return json({ error: "Owner login is not configured yet." }, 503);
    }
    let body;
    try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
    const password = typeof body.password === "string" ? body.password : "";
    if (password.length < 1 || password.length > 256 || !safeEqual(password, env.AI_OWNER_PASSWORD)) {
      return json({ error: "The password is incorrect." }, 401);
    }
    const payload = b64url(new TextEncoder().encode(JSON.stringify({
      email: "elderjoyy@gmail.com",
      exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS
    })));
    const signature = b64url(await sign(payload, env.AI_SESSION_SECRET));
    return json({ success: true }, 200, {
      "set-cookie": COOKIE_NAME + "=" + payload + "." + signature + "; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=" + SESSION_SECONDS
    });
  }

  return json({ error: "Not found." }, 404);
}
