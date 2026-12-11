function reply(res, status, payload) {
  res.setHeader("Cache-Control", "no-store");
  return res.status(status).json(payload);
}

function supabaseConfig() {
  return {
    url: process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL,
    key: process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
  };
}

module.exports = async function handler(req, res) {
  if (req.method !== "GET") return reply(res, 405, { code: "METHOD_NOT_ALLOWED" });
  const { url, key } = supabaseConfig();
  if (!url || !key) return reply(res, 503, { code: "PRODUCTS_NOT_CONFIGURED" });

  try {
    const response = await fetch(url.replace(/\/$/, "") + "/rest/v1/pk665_products?select=id,payload&order=updated_at.asc", {
      headers: {
        apikey: key,
        ...(key.startsWith("sb_secret_") ? {} : { Authorization: "Bearer " + key }),
        Accept: "application/json"
      }
    });
    if (!response.ok) {
      console.error("Public product read failed with status", response.status);
      return reply(res, 503, { code: "PRODUCTS_NOT_READY" });
    }
    const rows = await response.json();
    const products = (Array.isArray(rows) ? rows : []).map(row => {
      const payload = row && row.payload && typeof row.payload === "object" ? row.payload : {};
      const { ref, old, price, wholesale, ...publicFields } = payload;
      return { ...publicFields, id: row.id };
    });
    return reply(res, 200, { products });
  } catch (error) {
    const errorName = error && typeof error.name === "string" ? error.name.slice(0, 80) : "Error";
    console.error("Public product read could not be completed", { errorName });
    return reply(res, 503, { code: "PRODUCTS_NOT_READY" });
  }
};
