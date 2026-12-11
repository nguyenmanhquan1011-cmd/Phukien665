function reply(res, status, payload) {
  res.setHeader("Cache-Control", "no-store");
  return res.status(status).json(payload);
}

module.exports = async function handler(req, res) {
  if (req.method !== "GET") return reply(res, 405, { code: "METHOD_NOT_ALLOWED" });
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const adminEmail = String(process.env.SUPABASE_ADMIN_EMAIL || "").trim().toLowerCase();
  if (!url || !publishableKey || !adminEmail) {
    return reply(res, 503, { code: "ADMIN_AUTH_NOT_CONFIGURED" });
  }
  return reply(res, 200, {
    supabaseUrl: url,
    publishableKey,
    adminEmail
  });
};
