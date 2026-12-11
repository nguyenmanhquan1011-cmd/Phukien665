const MAX_BODY_BYTES = 20000;

function reply(res, status, payload) {
  res.setHeader("Cache-Control", "no-store");
  return res.status(status).json(payload);
}

function config() {
  return {
    url: process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    secretKey: process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY,
    adminEmail: String(process.env.SUPABASE_ADMIN_EMAIL || "").trim().toLowerCase()
  };
}

function allowedOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return false;
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim().toLowerCase();
  try {
    return new URL(origin).host.toLowerCase() === host;
  } catch (_) {
    return false;
  }
}

function bearerToken(req) {
  const value = String(req.headers.authorization || "");
  const match = value.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : "";
}

async function requireAdmin(req, cfg) {
  const token = bearerToken(req);
  if (!token || !cfg.url || !cfg.publishableKey || !cfg.adminEmail) return false;
  const response = await fetch(cfg.url.replace(/\/$/, "") + "/auth/v1/user", {
    headers: {
      apikey: cfg.publishableKey,
      Authorization: "Bearer " + token,
      Accept: "application/json"
    }
  });
  if (!response.ok) return false;
  const user = await response.json();
  const email = String(user && user.email || "").trim().toLowerCase();
  const verified = Boolean(user && (user.email_confirmed_at || user.confirmed_at));
  return verified && email === cfg.adminEmail;
}

function cleanString(value, maxLength) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function cleanProduct(value, id) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const name = cleanString(value.name, 180);
  const cat = cleanString(value.cat, 80);
  if (!name || !cat) return null;

  const image = cleanString(value.image, 1500);
  if (image && !image.startsWith("/assets/")) {
    try {
      const parsed = new URL(image);
      if (parsed.protocol !== "https:") return null;
    } catch (_) {
      return null;
    }
  }

  const colors = Array.isArray(value.colors) ? value.colors.slice(0, 16).map(color => {
    const colorName = cleanString(color && color.name, 50);
    let hex = cleanString(color && color.hex, 160);
    const isHex = /^#[0-9a-f]{3,8}$/i.test(hex);
    const isGoldGradient = /^linear-gradient\(135deg,#[0-9a-f]{6} 0 \d{1,3}%,#[0-9a-f]{6} \d{1,3}% 100%\)$/i.test(hex);
    if (!isHex && !isGoldGradient) hex = "#c9b27a";
    return colorName ? { name: colorName, hex } : null;
  }).filter(Boolean) : [];

  return {
    id,
    name,
    sku: cleanString(value.sku, 80),
    cat,
    material: cleanString(value.material, 100),
    spec: cleanString(value.spec, 700),
    details: cleanString(value.details, 6000),
    detailsNote: cleanString(value.detailsNote, 700),
    image,
    icon: cleanString(value.icon, 12) || "📦",
    colors,
    archived: Boolean(value.archived)
  };
}

async function supabaseRequest(cfg, path, options = {}) {
  return fetch(cfg.url.replace(/\/$/, "") + path, {
    ...options,
    headers: {
      apikey: cfg.secretKey,
      ...(cfg.secretKey.startsWith("sb_secret_") ? {} : { Authorization: "Bearer " + cfg.secretKey }),
      Accept: "application/json",
      ...(options.headers || {})
    }
  });
}

module.exports = async function handler(req, res) {
  if (req.method === "OPTIONS") return reply(res, 204, {});
  if (!["GET", "POST"].includes(req.method)) return reply(res, 405, { code: "METHOD_NOT_ALLOWED" });

  const cfg = config();
  if (!cfg.url || !cfg.publishableKey || !cfg.secretKey || !cfg.adminEmail) {
    return reply(res, 503, { code: "ADMIN_DATA_NOT_CONFIGURED" });
  }
  if (req.method === "POST" && !allowedOrigin(req)) {
    return reply(res, 403, { code: "ORIGIN_NOT_ALLOWED" });
  }

  try {
    const authorized = await requireAdmin(req, cfg);
    if (!authorized) return reply(res, 401, { code: "ADMIN_LOGIN_REQUIRED" });

    if (req.method === "GET") {
      const response = await supabaseRequest(cfg, "/rest/v1/pk665_products?select=id,payload&order=updated_at.asc");
      if (!response.ok) {
        console.error("Admin product read failed with status", response.status);
        return reply(res, 503, { code: "PRODUCTS_NOT_READY" });
      }
      return reply(res, 200, { products: await response.json() });
    }

    let body = req.body;
    if (typeof body === "string") {
      try { body = JSON.parse(body); } catch (_) { return reply(res, 400, { code: "INVALID_JSON" }); }
    }
    if (!body || JSON.stringify(body).length > MAX_BODY_BYTES || body.action !== "save") {
      return reply(res, 400, { code: "INVALID_PRODUCT" });
    }

    const id = cleanString(body.id, 140);
    if (!/^[a-z0-9][a-z0-9._:-]{0,139}$/i.test(id)) return reply(res, 400, { code: "INVALID_PRODUCT_ID" });
    const payload = cleanProduct(body.product, id);
    if (!payload) return reply(res, 400, { code: "INVALID_PRODUCT" });

    const response = await supabaseRequest(cfg, "/rest/v1/pk665_products?on_conflict=id", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal"
      },
      body: JSON.stringify([{ id, payload, updated_at: new Date().toISOString() }])
    });
    if (!response.ok) {
      console.error("Admin product save failed with status", response.status);
      return reply(res, 503, { code: "PRODUCT_SAVE_FAILED" });
    }
    return reply(res, 200, { ok: true, product: payload });
  } catch (error) {
    const errorName = error && typeof error.name === "string" ? error.name.slice(0, 80) : "Error";
    console.error("Admin product request failed", { errorName });
    return reply(res, 503, { code: "ADMIN_SERVICE_UNAVAILABLE" });
  }
};
