// Vercel Serverless Function: /api/spend-token
// Verifies the user's Supabase JWT and atomically deducts 1 token.

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const authHeader = req.headers.authorization || "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token) {
    return res.status(401).json({ error: "Missing authorization token" });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return res.status(500).json({ error: "Supabase env vars not configured" });
  }

  try {
    // 1. Verify JWT with Supabase Auth
    const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${token}`,
      },
    });
    if (!userRes.ok) {
      return res.status(401).json({ error: "Invalid session" });
    }
    const user = await userRes.json();

    // 2. Atomically spend 1 token in Postgres
    const rpcRes = await fetch(`${supabaseUrl}/rest/v1/rpc/spend_user_token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
      },
      body: JSON.stringify({ p_user_id: user.id }),
    });

    if (!rpcRes.ok) {
      return res.status(502).json({ error: "Failed to spend token" });
    }

    const remaining = await rpcRes.json();
    if (remaining < 0) {
      return res.status(402).json({ error: "Insufficient tokens", coins: 0 });
    }

    return res.status(200).json({ ok: true, coins: remaining });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
