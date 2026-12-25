// Vercel Serverless Function: /api/ogads-postback
// Configure your OGAds Postback URL to:
// https://YOUR-DOMAIN.vercel.app/api/ogads-postback?aff_sub={aff_sub}&tx={transaction_id}&payout={payout}&secret=YOUR_POSTBACK_SECRET

export default async function handler(req, res) {
  const { aff_sub, tx, payout, secret } = req.query;

  const expectedSecret = process.env.OGADS_POSTBACK_SECRET;
  if (expectedSecret && secret !== expectedSecret) {
    return res.status(403).json({ error: "Invalid postback secret" });
  }

  if (!aff_sub || !tx) {
    return res.status(400).json({ error: "Missing aff_sub (user_id) or tx" });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return res.status(500).json({ error: "Supabase env vars not configured" });
  }

  const coinsToAward = parseInt(process.env.COINS_PER_OFFER || "1", 10);

  try {
    const rpcRes = await fetch(`${supabaseUrl}/rest/v1/rpc/credit_user_tokens`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
      },
      body: JSON.stringify({
        p_user_id: aff_sub,
        p_amount: coinsToAward,
        p_tx_id: String(tx),
        p_payout: payout ? parseFloat(payout) : null,
      }),
    });

    if (!rpcRes.ok) {
      const errText = await rpcRes.text();
      return res.status(502).json({ error: "Database update failed", detail: errText });
    }

    const newCoins = await rpcRes.json();
    return res.status(200).json({ ok: true, user_id: aff_sub, coins: newCoins });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
